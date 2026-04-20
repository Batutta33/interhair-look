<?php

declare(strict_types=1);

namespace Interhair\Auth\Application\DTO;

final class AuthTokenOutput
{
    public function __construct(
        public readonly string $token,
        public readonly string $userId,
        public readonly string $email,
        public readonly string $fullName,
        public readonly string $role,
        public readonly string $roleLabel,
        public readonly array  $permissions
    ) {}
}
