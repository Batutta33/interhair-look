<?php

declare(strict_types=1);

require_once dirname(__DIR__) . '/vendor/autoload.php';

$dotenv = Dotenv\Dotenv::createImmutable(dirname(__DIR__));
$dotenv->safeLoad();

$dsn = $_ENV['DATABASE_URL'] ?? getenv('DATABASE_URL');
if (!is_string($dsn) || trim($dsn) === '') {
    fwrite(STDERR, "ERROR: DATABASE_URL não configurado.\n");
    exit(1);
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

$parsed   = parse_url($dsn);
$host     = $parsed['host'] ?? 'localhost';
$port     = $parsed['port'] ?? 5432;
$dbname   = ltrim($parsed['path'] ?? '/interhair', '/');
$user     = $parsed['user'] ?? '';
$password = $parsed['pass'] ?? '';

$pdoDsn = "pgsql:host={$host};port={$port};dbname={$dbname}";

try {
    $pdo = new PDO($pdoDsn, $user, $password, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);

    $pdo->exec(<<<SQL
CREATE TABLE IF NOT EXISTS schema_migrations (
    patch_name VARCHAR(255) PRIMARY KEY,
    applied_at TIMESTAMP NOT NULL DEFAULT NOW()
)
SQL);

    $alreadyApplied = $pdo->query('SELECT patch_name FROM schema_migrations')
        ->fetchAll(PDO::FETCH_COLUMN);
    $appliedSet = array_fill_keys(array_map('strval', $alreadyApplied), true);

    $patchDir = __DIR__ . '/patches';
    if (!is_dir($patchDir)) {
        fwrite(STDERR, "ERROR: Pasta de patches não encontrada: {$patchDir}\n");
        exit(1);
    }

    $files = glob($patchDir . '/*.psql') ?: [];
    sort($files, SORT_STRING);

    if ($files === []) {
        echo "Nenhum patch encontrado em {$patchDir}.\n";
        exit(0);
    }

    $appliedCount = 0;

    foreach ($files as $filePath) {
        $patchName = basename($filePath);
        if (isset($appliedSet[$patchName])) {
            echo "[skip] {$patchName}\n";
            continue;
        }

        $sql = file_get_contents($filePath);
        if ($sql === false) {
            throw new RuntimeException("Falha ao ler patch {$patchName}");
        }

        $statements = ih_split_sql_statements($sql);
        if ($statements === []) {
            echo "[skip] {$patchName} (sem statements)\n";
            $stmt = $pdo->prepare('INSERT INTO schema_migrations (patch_name) VALUES (:patch)');
            $stmt->execute(['patch' => $patchName]);
            continue;
        }

        echo "[run ] {$patchName} (" . count($statements) . " statements)\n";
        $pdo->beginTransaction();
        try {
            foreach ($statements as $statement) {
                $pdo->exec($statement);
            }

            $stmt = $pdo->prepare('INSERT INTO schema_migrations (patch_name) VALUES (:patch)');
            $stmt->execute(['patch' => $patchName]);

            $pdo->commit();
            $appliedCount++;
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    echo "Concluído. Patches aplicados nesta execução: {$appliedCount}.\n";
} catch (Throwable $e) {
    fwrite(STDERR, "ERROR: " . $e->getMessage() . "\n");
    exit(1);
}
