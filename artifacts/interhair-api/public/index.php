<?php

declare(strict_types=1);

use Interhair\Shared\Infra\Http\Kernel;

require_once dirname(__DIR__) . '/vendor/autoload.php';

$dotenv = Dotenv\Dotenv::createImmutable(dirname(__DIR__));
$dotenv->safeLoad();

/* ─── Static file serving for /uploads/* ─────────────────────────────────── */

$requestUri = $_SERVER['REQUEST_URI'] ?? '/';
$urlPath    = parse_url($requestUri, PHP_URL_PATH) ?? '/';

if ($urlPath === '/migrate') {
    require __DIR__ . '/migrate.php';
    exit;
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
        header('Cache-Control: public, max-age=3600');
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