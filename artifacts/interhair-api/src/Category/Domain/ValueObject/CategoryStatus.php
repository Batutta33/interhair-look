<?php

declare(strict_types=1);

namespace Interhair\Category\Domain\ValueObject;

use InvalidArgumentException;

final class CategoryStatus
{
    public const ACTIVE   = 'active';
    public const INACTIVE = 'inactive';

    private const VALID = [self::ACTIVE, self::INACTIVE];

    private function __construct(
        private readonly string $value
    ) {}

    public static function active(): self   { return new self(self::ACTIVE); }
    public static function inactive(): self { return new self(self::INACTIVE); }

    public static function from(string $value): self
    {
        if (!in_array($value, self::VALID, true)) {
            throw new InvalidArgumentException("Status inválido: '{$value}'.");
        }

        return new self($value);
    }

    public function isActive(): bool    { return $this->value === self::ACTIVE; }
    public function value(): string     { return $this->value; }
    public function label(): string     { return $this->value === self::ACTIVE ? 'Ativo' : 'Inativo'; }
    public function equals(self $other): bool { return $this->value === $other->value; }
}
