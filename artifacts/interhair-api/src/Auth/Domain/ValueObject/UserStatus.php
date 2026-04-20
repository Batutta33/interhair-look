<?php

declare(strict_types=1);

namespace Interhair\Auth\Domain\ValueObject;

use InvalidArgumentException;

final class UserStatus
{
    public const ACTIVE   = 'active';
    public const INACTIVE = 'inactive';

    private function __construct(
        private readonly string $value
    ) {}

    public static function from(string $value): self
    {
        if (!in_array($value, [self::ACTIVE, self::INACTIVE], true)) {
            throw new InvalidArgumentException("Status inválido: {$value}");
        }

        return new self($value);
    }

    public static function active(): self   { return new self(self::ACTIVE); }
    public static function inactive(): self { return new self(self::INACTIVE); }

    public function isActive(): bool   { return $this->value === self::ACTIVE; }
    public function isInactive(): bool { return $this->value === self::INACTIVE; }

    public function value(): string { return $this->value; }

    public function equals(self $other): bool
    {
        return $this->value === $other->value;
    }
}
