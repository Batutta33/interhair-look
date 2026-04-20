<?php

declare(strict_types=1);

namespace Interhair\Auth\Domain\ValueObject;

use InvalidArgumentException;

final class FullName
{
    private function __construct(
        private readonly string $value
    ) {}

    public static function from(string $value): self
    {
        $trimmed = trim($value);

        if ($trimmed === '') {
            throw new InvalidArgumentException('Nome completo não pode ser vazio.');
        }

        if (mb_strlen($trimmed) < 3) {
            throw new InvalidArgumentException('Nome completo deve ter pelo menos 3 caracteres.');
        }

        return new self($trimmed);
    }

    public function value(): string
    {
        return $this->value;
    }

    public function firstName(): string
    {
        return explode(' ', $this->value)[0];
    }

    public function __toString(): string
    {
        return $this->value;
    }
}
