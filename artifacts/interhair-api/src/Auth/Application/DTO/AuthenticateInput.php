<?php

declare(strict_types=1);

namespace Interhair\Auth\Application\DTO;

final class AuthenticateInput
{
    public function __construct(
        public readonly string $email,
        public readonly string $password
    ) {}
}
