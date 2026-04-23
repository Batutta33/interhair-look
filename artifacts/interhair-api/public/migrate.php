<?php

require_once dirname(__DIR__) . '/vendor/autoload.php';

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

function ih_create_pdo(string $databaseUrl): PDO
{
    $parsed = parse_url($databaseUrl);
    if ($parsed === false) {
        throw new RuntimeException('DATABASE_URL inválida.');
    }

    $host = $parsed['host'] ?? 'localhost';
    $port = (int)($parsed['port'] ?? 5432);
    $dbName = ltrim((string)($parsed['path'] ?? '/postgres'), '/');
    $user = (string)($parsed['user'] ?? '');
    $pass = (string)($parsed['pass'] ?? '');

    if ($dbName === '') {
        throw new RuntimeException('DATABASE_URL sem nome de banco.');
    }

    $dsn = "pgsql:host={$host};port={$port};dbname={$dbName}";

    return new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
}

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if (!in_array($method, ['GET', 'POST'], true)) {
    ih_json_exit(405, ['message' => 'Método não permitido. Use GET ou POST.']);
}

$expectedToken = ih_env_string('MAINTENANCE_TOKEN');
if ($expectedToken === '') {
    ih_json_exit(503, ['message' => 'MAINTENANCE_TOKEN não configurado no servidor.']);
}

$providedToken = (string)(
    $_SERVER['HTTP_X_MAINTENANCE_TOKEN']
    ?? $_GET['token']
    ?? ''
);

if ($providedToken === '' || !hash_equals($expectedToken, $providedToken)) {
    ih_json_exit(403, ['message' => 'Token de manutenção inválido.']);
}

$databaseUrl = ih_env_string('DATABASE_URL');
if ($databaseUrl === '') {
    ih_json_exit(500, ['message' => 'DATABASE_URL não configurada.']);
}

$patchFile = dirname(__DIR__) . '/database/patches/2026-04-22-performance-indexes.psql';
if (!is_file($patchFile) || !is_readable($patchFile)) {
    ih_json_exit(404, ['message' => 'Arquivo de patch não encontrado no servidor.']);
}

$sql = file_get_contents($patchFile);
if ($sql === false) {
    ih_json_exit(500, ['message' => 'Falha ao ler o arquivo de patch.']);
}

$statements = ih_split_sql_statements($sql);
if ($statements === []) {
    ih_json_exit(200, ['message' => 'Nenhum statement para executar.', 'executedStatements' => 0]);
}

$dryRun = filter_var($_GET['dry_run'] ?? '0', FILTER_VALIDATE_BOOLEAN);

try {
    if (!$dryRun) {
        $pdo = ih_create_pdo($databaseUrl);
        foreach ($statements as $statement) {
            $pdo->exec($statement);
        }
    }

    ih_json_exit(200, [
        'message' => $dryRun ? 'Dry-run concluído.' : 'Patch executado com sucesso.',
        'dryRun' => $dryRun,
        'patch' => basename($patchFile),
        'executedStatements' => count($statements),
    ]);
} catch (Throwable $e) {
    ih_json_exit(500, [
        'message' => 'Falha ao executar patch de migração.',
        'error' => $e->getMessage(),
    ]);
}