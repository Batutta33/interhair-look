<?php

declare(strict_types=1);

namespace Interhair\Shared\Infra\Http\Middleware;

use Interhair\Auth\Domain\Contract\TokenServiceInterface;
use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Infra\Http\Request;

/**
 * Tries to parse an Authorization: Bearer token.
 * If present and valid → sets auth user on the request.
 * If absent or invalid → silently continues (no 401).
 */
final class OptionalAuthMiddleware
{
    public function __construct(
        private readonly TokenServiceInterface $tokenService
    ) {}

    public function handle(Request $request, callable $next): JsonResponse
    {
        $token = $request->bearerToken();

        if ($token !== null) {
            try {
                $claims = $this->tokenService->parse($token);
                $request->setAuthUser($claims);
            } catch (\InvalidArgumentException) {
                // Invalid / expired token — treated as anonymous
            }
        }

        return $next($request);
    }
}
