<?php

declare(strict_types=1);

namespace Interhair\Shared\Infra\Http\Middleware;

use Interhair\Auth\Domain\Contract\TokenServiceInterface;
use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Infra\Http\Request;

final class AuthMiddleware
{
    public function __construct(
        private readonly TokenServiceInterface $tokenService
    ) {}

    public function handle(Request $request, callable $next): JsonResponse
    {
        $token = $request->bearerToken();

        if ($token === null) {
            return JsonResponse::unauthorized(['message' => 'Token não informado.']);
        }

        try {
            $claims = $this->tokenService->parse($token);
            $request->setAuthUser($claims);
        } catch (\InvalidArgumentException $e) {
            return JsonResponse::unauthorized(['message' => 'Token inválido ou expirado.']);
        }

        return $next($request);
    }
}
