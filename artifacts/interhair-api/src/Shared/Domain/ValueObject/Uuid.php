<?php

declare(strict_types=1);

namespace Interhair\Shared\Domain\ValueObject;

use Ramsey\Uuid\Uuid as RamseyUuid;
use InvalidArgumentException;

final class Uuid
{
    private function __construct(
        private readonly string $value
    ) {}

    public static function from(string $value): self
    {
        if (!RamseyUuid::isValid($value)) {
            throw new InvalidArgumentException("Invalid UUID: {$value}");
        }

        return new self($value);
    }

    public static function generate(): self
    {
        return new self(RamseyUuid::uuid4()->toString());
    }

    public function equals(self $other): bool
    {
        return $this->value === $other->value;
    }

    public function value(): string
    {
        return $this->value;
    }

    public function __toString(): string
    {
        return $this->value;
    }
}
