<?php

declare(strict_types=1);

namespace Interhair\Shared\Infra\Http\Middleware;

use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Infra\Http\Request;

/**
 * Emits defensive HTTP security headers on every response.
 *
 * Headers applied:
 *  - X-Frame-Options          → prevent clickjacking
 *  - X-Content-Type-Options   → prevent MIME-type sniffing
 *  - X-XSS-Protection         → legacy browser XSS filter (belt-and-suspenders)
 *  - Referrer-Policy          → limit referrer leakage
 *  - Permissions-Policy       → disable camera, mic, geolocation, payment
 *  - Strict-Transport-Security→ enforce HTTPS (only in production)
 *  - Content-Security-Policy  → restricts resource origins (tight API-only policy)
 *  - X-Powered-By removed     → don't advertise PHP version
 */
final class SecurityHeadersMiddleware
{
    public function __construct(
        private readonly bool $isProduction = false
    ) {}

    public function handle(Request $request, callable $next): JsonResponse
    {
        header_remove('X-Powered-By');
        header('X-Frame-Options: DENY');
        header('X-Content-Type-Options: nosniff');
        header('X-XSS-Protection: 1; mode=block');
        header('Referrer-Policy: strict-origin-when-cross-origin');
        header('Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()');

        // HSTS: only meaningful over HTTPS
        if ($this->isProduction) {
            header('Strict-Transport-Security: max-age=31536000; includeSubDomains; preload');
        }

        // Tight CSP for a pure JSON API — no HTML/JS/CSS served here
        header(
            "Content-Security-Policy: default-src 'none'; " .
            "frame-ancestors 'none'; " .
            "base-uri 'none'; " .
            "form-action 'none'"
        );

        return $next($request);
    }
}
