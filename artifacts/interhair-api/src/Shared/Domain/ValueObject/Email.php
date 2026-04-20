<?php

declare(strict_types=1);

namespace Interhair\Shared\Domain\ValueObject;

use InvalidArgumentException;

final class Email
{
    private function __construct(
        private readonly string $value
    ) {}

    public static function from(string $value): self
    {
        $trimmed = trim($value);

        if ($trimmed === '') {
            throw new InvalidArgumentException('E-mail não pode ser vazio.');
        }

        if (!filter_var($trimmed, FILTER_VALIDATE_EMAIL)) {
            throw new InvalidArgumentException("E-mail inválido: {$trimmed}");
        }

        return new self(strtolower($trimmed));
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
