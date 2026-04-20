<?php

declare(strict_types=1);

namespace Interhair\Shared\Domain\Exception;

final class NotFoundException extends DomainException
{
    public static function for(string $resource, string $identifier): self
    {
        return new self("{$resource} '{$identifier}' não encontrado.");
    }
}
