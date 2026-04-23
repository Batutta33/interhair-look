<?php

declare(strict_types=1);

require_once dirname(__DIR__) . '/vendor/autoload.php';

use Interhair\Shared\Infra\Database\PdoConnectionFactory;

$dotenv = Dotenv\Dotenv::createImmutable(dirname(__DIR__));
$dotenv->safeLoad();

function ih_json_exit(int $status, array $payload): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function ih_env_string(string $key): string
{
    $value = $_ENV[$key] ?? getenv($key);
    return is_string($value) ? trim($value) : '';
}

function ih_split_sql_statements(string $sql): array
{
    $statements = [];
    $buffer = '';
    $lines = preg_split('/\R/u', $sql) ?: [];

    foreach ($lines as $line) {
        $trimmed = ltrim($line);
        if (str_starts_with($trimmed, '--')) {
            continue;
        }

        $buffer .= $line . "\n";

        while (str_contains($buffer, ';')) {
            $parts = explode(';', $buffer, 2);
            $statement = trim($parts[0]);
            $buffer = $parts[1] ?? '';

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

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if ($method !== 'POST') {
    ih_json_exit(405, ['message' => 'Método não permitido. Use POST.']);
}

$expectedToken = ih_env_string('MAINTENANCE_TOKEN');
if ($expectedToken === '') {
    ih_json_exit(503, ['message' => 'MAINTENANCE_TOKEN não configurado no servidor.']);
}

$providedToken = trim((string) ($_SERVER['HTTP_X_MAINTENANCE_TOKEN'] ?? ''));
if ($providedToken === '' || !hash_equals($expectedToken, $providedToken)) {
    ih_json_exit(403, ['message' => 'Token de manutenção inválido.']);
}

$databaseUrl = ih_env_string('DATABASE_URL');
if ($databaseUrl === '') {
    ih_json_exit(500, ['message' => 'DATABASE_URL não configurada.']);
}

$patchDir = dirname(__DIR__) . '/database/patches';
$patchFiles = glob($patchDir . '/*.psql') ?: [];
sort($patchFiles, SORT_STRING);

if ($patchFiles === []) {
    ih_json_exit(200, [
        'message' => 'Nenhum patch encontrado.',
        'executedPatches' => [],
        'skippedPatches' => [],
        'executedStatements' => 0,
    ]);
}

$dryRun = filter_var($_GET['dry_run'] ?? '0', FILTER_VALIDATE_BOOLEAN);

try {
    $pdo = PdoConnectionFactory::create($databaseUrl);

    $pdo->exec(<<<SQL
CREATE TABLE IF NOT EXISTS schema_migrations (
    patch_name VARCHAR(255) PRIMARY KEY,
    applied_at TIMESTAMP NOT NULL DEFAULT NOW()
)
SQL);

    $alreadyApplied = $pdo->query('SELECT patch_name FROM schema_migrations')->fetchAll(PDO::FETCH_COLUMN);
    $appliedSet = array_fill_keys(array_map('strval', $alreadyApplied), true);

    $executedPatches = [];
    $skippedPatches = [];
    $executedStatements = 0;

    foreach ($patchFiles as $filePath) {
        $patchName = basename($filePath);
        if (isset($appliedSet[$patchName])) {
            $skippedPatches[] = $patchName;
            continue;
        }

        $sql = file_get_contents($filePath);
        if ($sql === false) {
            throw new RuntimeException("Falha ao ler patch {$patchName}.");
        }

        $statements = ih_split_sql_statements($sql);
        if ($statements === []) {
            $skippedPatches[] = $patchName;
            continue;
        }

        if (!$dryRun) {
            $pdo->beginTransaction();
            try {
                foreach ($statements as $statement) {
                    $pdo->exec($statement);
                }

                $stmt = $pdo->prepare('INSERT INTO schema_migrations (patch_name) VALUES (:patch)');
                $stmt->execute(['patch' => $patchName]);
                $pdo->commit();
            } catch (Throwable $e) {
                $pdo->rollBack();
                throw $e;
            }
        }

        $executedPatches[] = $patchName;
        $executedStatements += count($statements);
    }

    ih_json_exit(200, [
        'message' => $dryRun ? 'Dry-run concluído.' : 'Migrations executadas com sucesso.',
        'dryRun' => $dryRun,
        'executedPatches' => $executedPatches,
        'skippedPatches' => $skippedPatches,
        'executedStatements' => $executedStatements,
    ]);
} catch (Throwable $e) {
    ih_json_exit(500, [
        'message' => 'Falha ao executar patch de migração.',
        'error' => $e->getMessage(),
    ]);
}
