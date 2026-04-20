<?php

declare(strict_types=1);

namespace Interhair\Shared\Infra\Http\Middleware;

use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Infra\Http\Request;

final class CorsMiddleware
{
    public function __construct(
        private readonly string $allowedOrigin = '*'
    ) {}

    public function handle(Request $request, callable $next): JsonResponse
    {
        $origin = $request->header('origin') ?? '';

        // Determine allowed origin: if configured as '*' emit wildcard (dev only),
        // otherwise only echo the origin header when it matches our allowed origin.
        if ($this->allowedOrigin === '*') {
            header('Access-Control-Allow-Origin: *');
        } elseif ($origin === $this->allowedOrigin) {
            header("Access-Control-Allow-Origin: {$origin}");
            header('Vary: Origin');
            header('Access-Control-Allow-Credentials: true');
        } else {
            // Unknown origin — still need headers for OPTIONS but restrict
            header('Access-Control-Allow-Origin: null');
        }

        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Authorization, Content-Type, Accept, X-Requested-With');
        header('Access-Control-Max-Age: 86400'); // 24 h preflight cache

        if ($request->method() === 'OPTIONS') {
            http_response_code(204);
            exit;
        }

        return $next($request);
    }
}
