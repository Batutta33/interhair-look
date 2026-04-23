<?php

declare(strict_types=1);

use Interhair\Shared\Infra\Http\Kernel;

require_once dirname(__DIR__) . '/vendor/autoload.php';

$dotenv = Dotenv\Dotenv::createImmutable(dirname(__DIR__));
$dotenv->safeLoad();

function jsonExit(int $status, array $payload): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function envString(string $key): string
{
    $value = $_ENV[$key] ?? getenv($key);

    return is_string($value) ? trim($value) : '';
}

function createPdoFromDatabaseUrl(string $databaseUrl): PDO
{
    $parsed = parse_url($databaseUrl);
    if ($parsed === false) {
        throw new RuntimeException('DATABASE_URL inválida.');
    }

    $host     = $parsed['host'] ?? 'localhost';
    $port     = (int) ($parsed['port'] ?? 5432);
    $dbName   = ltrim((string) ($parsed['path'] ?? '/postgres'), '/');
    $user     = (string) ($parsed['user'] ?? '');
    $password = (string) ($parsed['pass'] ?? '');

    if ($dbName === '') {
        throw new RuntimeException('DATABASE_URL sem nome de banco.');
    }

    $pdoDsn = "pgsql:host={$host};port={$port};dbname={$dbName}";

    return new PDO($pdoDsn, $user, $password, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
}

function splitSqlStatements(string $sql): array
{
    $statements = [];
    $buffer     = '';
    $lines      = preg_split('/\R/u', $sql) ?: [];

    foreach ($lines as $line) {
        $trimmed = ltrim($line);
        if (str_starts_with($trimmed, '--')) {
            continue;
        }

        $buffer .= $line . "\n";

        while (str_contains($buffer, ';')) {
            $parts     = explode(';', $buffer, 2);
            $statement = trim($parts[0]);
            $buffer    = $parts[1] ?? '';

            if ($statement !== '') {
                $statements[] = $statement;
            }
        }
    }

    $tail = trim($buffer);
    if ($tail !== '') {
        $statements[] = $tail;
    }

    return $statements;
}

function runMigrationPatches(): void
{
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    if (!in_array($method, ['GET', 'POST'], true)) {
        jsonExit(405, ['message' => 'Método não permitido. Use GET ou POST.']);
    }

    $maintenanceToken = envString('MAINTENANCE_TOKEN');
    if ($maintenanceToken === '') {
        jsonExit(503, ['message' => 'MAINTENANCE_TOKEN não configurado no servidor.']);
    }

    $providedToken = (string) (
        $_SERVER['HTTP_X_MAINTENANCE_TOKEN']
        ?? $_GET['token']
        ?? ''
    );

    if ($providedToken === '' || !hash_equals($maintenanceToken, $providedToken)) {
        jsonExit(403, ['message' => 'Token de manutenção inválido.']);
    }

    $databaseUrl = envString('DATABASE_URL');
    if ($databaseUrl === '') {
        jsonExit(500, ['message' => 'DATABASE_URL não configurada.']);
    }

    $dryRun = filter_var($_GET['dry_run'] ?? '0', FILTER_VALIDATE_BOOLEAN);
    $patchDirectory = dirname(__DIR__) . '/database/patches';
    $patchFiles = glob($patchDirectory . '/*.psql') ?: [];
    sort($patchFiles, SORT_STRING);

    try {
        $pdo = createPdoFromDatabaseUrl($databaseUrl);
        $pdo->exec(
            'CREATE TABLE IF NOT EXISTS schema_patches (
                patch_name VARCHAR(255) PRIMARY KEY,
                checksum   VARCHAR(64)  NOT NULL,
                applied_at TIMESTAMP    NOT NULL DEFAULT NOW()
            )'
        );

        $alreadyAppliedRows = $pdo
            ->query('SELECT patch_name, checksum FROM schema_patches')
            ->fetchAll();

        $alreadyApplied = [];
        foreach ($alreadyAppliedRows as $row) {
            $alreadyApplied[$row['patch_name']] = $row['checksum'];
        }

        $appliedNow = [];
        $skipped    = [];
        $insertStmt = $pdo->prepare(
            'INSERT INTO schema_patches (patch_name, checksum, applied_at)
             VALUES (:patch_name, :checksum, NOW())'
        );

        foreach ($patchFiles as $patchFile) {
            $patchName = basename($patchFile);
            $sql       = file_get_contents($patchFile);
            if ($sql === false) {
                throw new RuntimeException("Não foi possível ler o patch {$patchName}.");
            }

            $checksum = hash('sha256', $sql);
            if (isset($alreadyApplied[$patchName])) {
                if ($alreadyApplied[$patchName] !== $checksum) {
                    jsonExit(409, [
                        'message' => "Patch {$patchName} já aplicado com conteúdo diferente.",
                    ]);
                }

                $skipped[] = $patchName;
                continue;
            }

            $statements = splitSqlStatements($sql);

            if (!$dryRun) {
                foreach ($statements as $statement) {
                    $pdo->exec($statement);
                }

                $insertStmt->execute([
                    'patch_name' => $patchName,
                    'checksum'   => $checksum,
                ]);
            }

            $appliedNow[] = [
                'patch'       => $patchName,
                'statements'  => count($statements),
                'applied'     => !$dryRun,
            ];
        }

        jsonExit(200, [
            'message'         => $dryRun ? 'Dry-run concluído.' : 'Patches executados com sucesso.',
            'dryRun'          => $dryRun,
            'patchesFound'    => count($patchFiles),
            'appliedCount'    => count($appliedNow),
            'skippedCount'    => count($skipped),
            'appliedPatches'  => $appliedNow,
            'skippedPatches'  => $skipped,
        ]);
    } catch (Throwable $e) {
        jsonExit(500, [
            'message' => 'Falha ao executar patches de migração.',
            'error'   => $e->getMessage(),
        ]);
    }
}

/* ─── Static file serving for /uploads/* ─────────────────────────────────── */

$requestUri = $_SERVER['REQUEST_URI'] ?? '/';
$urlPath    = parse_url($requestUri, PHP_URL_PATH) ?? '/';

if ($urlPath === '/migrate') {
    runMigrationPatches();
}

if (str_starts_with($urlPath, '/uploads/')) {
    $file = __DIR__ . $urlPath;

    if (is_file($file) && is_readable($file)) {
        $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
        $mime = match ($ext) {
            'jpg', 'jpeg' => 'image/jpeg',
            'png'         => 'image/png',
            'webp'        => 'image/webp',
            'gif'         => 'image/gif',
            'svg'         => 'image/svg+xml',
            'ico'         => 'image/x-icon',
            default       => 'application/octet-stream',
        };
        header('Content-Type: ' . $mime);
        header('Cache-Control: public, max-age=31536000, immutable');
        header('Access-Control-Allow-Origin: *');
        readfile($file);
        exit;
    }

    http_response_code(404);
    echo json_encode(['message' => 'Arquivo não encontrado.']);
    exit;
}

/* ─── API Kernel ──────────────────────────────────────────────────────────── */

$kernel = new Kernel();
$kernel->handle();
