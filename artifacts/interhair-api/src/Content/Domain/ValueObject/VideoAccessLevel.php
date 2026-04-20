<?php

declare(strict_types=1);

namespace Interhair\Content\Domain\ValueObject;

use InvalidArgumentException;

enum VideoAccessLevel: string
{
    case Free      = 'free';
    case Exclusive = 'exclusive';

    public function label(): string
    {
        return match ($this) {
            self::Free      => 'Acesso Livre',
            self::Exclusive => 'Exclusivo',
        };
    }

    public function isFree(): bool      { return $this === self::Free; }
    public function isExclusive(): bool { return $this === self::Exclusive; }
}
