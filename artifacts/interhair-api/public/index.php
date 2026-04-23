<?php

declare(strict_types=1);

use Interhair\Shared\Infra\Http\Kernel;

require_once dirname(__DIR__) . '/vendor/autoload.php';

$dotenv = Dotenv\Dotenv::createImmutable(dirname(__DIR__));
$dotenv->safeLoad();

// Static file serving for /uploads/*
$requestUri = $_SERVER['REQUEST_URI'] ?? '/';
$urlPath    = parse_url($requestUri, PHP_URL_PATH) ?? '/';

if ($urlPath === '/migrate') {
    require __DIR__ . '/migrate.php';
    exit;
}

if (str_starts_with($urlPath, '/uploads/')) {
    $uploadsRoot = realpath(__DIR__ . '/uploads');
    if ($uploadsRoot === false) {
        http_response_code(404);
        echo json_encode(['message' => 'Arquivo nao encontrado.']);
        exit;
    }

    $relativePath = ltrim((string) substr($urlPath, strlen('/uploads/')), '/\\');
    if ($relativePath === '' || str_contains($relativePath, "\0")) {
        http_response_code(400);
        echo json_encode(['message' => 'Caminho de arquivo invalido.']);
        exit;
    }

    $requestedPath = $uploadsRoot . DIRECTORY_SEPARATOR . str_replace(['/', '\\'], DIRECTORY_SEPARATOR, $relativePath);
    $resolvedPath  = realpath($requestedPath);
    $isInsideUploads = $resolvedPath !== false
        && ($resolvedPath === $uploadsRoot || str_starts_with($resolvedPath, $uploadsRoot . DIRECTORY_SEPARATOR));

    if (!$isInsideUploads || !is_file($resolvedPath) || !is_readable($resolvedPath)) {
        http_response_code(404);
        echo json_encode(['message' => 'Arquivo nao encontrado.']);
        exit;
    }

    $ext = strtolower(pathinfo($resolvedPath, PATHINFO_EXTENSION));
    $mime = match ($ext) {
        'jpg', 'jpeg' => 'image/jpeg',
        'png'         => 'image/png',
        'webp'        => 'image/webp',
        'gif'         => 'image/gif',
        'svg'         => 'image/svg+xml',
        'ico'         => 'image/x-icon',
        default       => null,
    };

    if ($mime === null) {
        http_response_code(403);
        echo json_encode(['message' => 'Tipo de arquivo nao permitido.']);
        exit;
    }

    header('Content-Type: ' . $mime);
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: public, max-age=3600');
    header('Access-Control-Allow-Origin: *');
    readfile($resolvedPath);
    exit;
}

$kernel = new Kernel();
$kernel->handle();