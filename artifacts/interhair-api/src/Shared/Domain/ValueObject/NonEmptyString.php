<?php

declare(strict_types=1);

namespace Interhair\Shared\Domain\ValueObject;

use InvalidArgumentException;

final class NonEmptyString
{
    private function __construct(
        private readonly string $value
    ) {}

    public static function from(string $value): self
    {
        $trimmed = trim($value);

        if ($trimmed === '') {
            throw new InvalidArgumentException('Valor não pode ser vazio.');
        }

        return new self($trimmed);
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
