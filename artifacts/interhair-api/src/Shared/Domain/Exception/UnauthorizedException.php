<?php

declare(strict_types=1);

namespace Interhair\Shared\Domain\Exception;

final class UnauthorizedException extends DomainException
{
    public static function becauseInvalidCredentials(): self
    {
        return new self('Credenciais inválidas.');
    }

    public static function becauseNotAuthenticated(): self
    {
        return new self('Autenticação necessária.');
    }

    public static function becauseInsufficientPermission(string $permission): self
    {
        return new self("Permissão insuficiente: {$permission}");
    }
}
