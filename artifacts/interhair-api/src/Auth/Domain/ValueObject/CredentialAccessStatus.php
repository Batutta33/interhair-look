<?php

declare(strict_types=1);

namespace Interhair\Auth\Domain\ValueObject;

enum CredentialAccessStatus: string
{
    case Enabled  = 'ENABLED';
    case Disabled = 'DISABLED';

    public static function enabled(): self
    {
        return self::Enabled;
    }

    public static function disabled(): self
    {
        return self::Disabled;
    }

    public function isEnabled(): bool
    {
        return $this === self::Enabled;
    }

    public function label(): string
    {
        return match ($this) {
            self::Enabled  => 'Habilitado',
            self::Disabled => 'Desabilitado',
        };
    }
}
