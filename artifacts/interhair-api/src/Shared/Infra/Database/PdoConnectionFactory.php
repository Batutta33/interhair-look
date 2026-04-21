<?php

declare(strict_types=1);

namespace Interhair\Shared\Infra\Database;

use PDO;
use PDOException;
use RuntimeException;

final class PdoConnectionFactory
{
    public static function create(string|false|null $dsn): PDO
    {
        if (!$dsn) {
            throw new RuntimeException('DATABASE_URL não configurado.');
        }

        $parsed = parse_url((string) $dsn);

        if ($parsed === false) {
            throw new RuntimeException("DATABASE_URL inválido.");
        }

        $host     = $parsed['host'] ?? 'localhost';
        $port     = $parsed['port'] ?? 5432;
        $dbname   = ltrim($parsed['path'] ?? '/interhair', '/');
        $user     = $parsed['user'] ?? '';
        $password = $parsed['pass'] ?? '';

        // Parse query string for SSL and other options
        $query = [];
        if (!empty($parsed['query'])) {
            parse_str($parsed['query'], $query);
        }
        $sslmode = $query['sslmode'] ?? null;

        // Neon SNI workaround: libpq antigo não suporta SNI, então
        // passamos o endpoint ID explicitamente nas options da conexão.
        // Extrai "ep-red-sunset-amk2tdir" de "ep-red-sunset-amk2tdir-pooler.c-5.us-east-1.aws.neon.tech"
        $endpointId = null;
        if (str_contains($host, 'neon.tech')) {
            $firstLabel = explode('.', $host)[0];
            $endpointId = preg_replace('/-pooler$/', '', $firstLabel);
        }

        $pdoDsn = "pgsql:host={$host};port={$port};dbname={$dbname}";
        if ($sslmode) {
            $pdoDsn .= ";sslmode={$sslmode}";
        }
        if ($endpointId) {
            $pdoDsn .= ";options=endpoint={$endpointId}";
        }

        try {
            $pdo = new PDO($pdoDsn, $user, $password, [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]);

            return $pdo;
        } catch (PDOException $e) {
            throw new RuntimeException("Falha ao conectar ao banco: " . $e->getMessage(), 0, $e);
        }
    }
}
