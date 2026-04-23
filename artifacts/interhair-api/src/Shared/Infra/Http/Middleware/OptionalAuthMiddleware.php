<?php

declare(strict_types=1);

namespace Interhair\Shared\Infra\Http\Middleware;

use Interhair\Auth\Domain\Contract\TokenServiceInterface;
use Interhair\Auth\Domain\Contract\UserRepositoryInterface;
use Interhair\Shared\Domain\ValueObject\Uuid;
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
        private readonly TokenServiceInterface $tokenService,
        private readonly UserRepositoryInterface $userRepository
    ) {}

    public function handle(Request $request, callable $next): JsonResponse
    {
        $token = $request->bearerToken();

        if ($token !== null) {
            try {
                $claims = $this->tokenService->parse($token);
                $request->setAuthUser($this->freshClaims($claims));
            } catch (\InvalidArgumentException) {
                // Invalid / expired token — treated as anonymous
            }
        }

        return $next($request);
    }

    private function freshClaims(array $claims): array
    {
        $subject = (string) ($claims['sub'] ?? '');
        $user = $this->userRepository->findById(Uuid::from($subject));

        if ($user === null || !$user->isActive() || !$user->hasCredentialsEnabled()) {
            throw new \InvalidArgumentException('Token invalido ou expirado.');
        }

        return [
            'sub'         => $user->id()->value(),
            'email'       => $user->email()->value(),
            'fullName'    => $user->fullName()->value(),
            'role'        => $user->role()->value(),
            'roleLabel'   => $user->role()->label(),
            'permissions' => array_map(fn ($p) => $p->value(), $user->permissions()),
        ];
    }
}
