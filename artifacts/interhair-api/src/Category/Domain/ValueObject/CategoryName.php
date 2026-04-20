<?php

declare(strict_types=1);

namespace Interhair\Category\Domain\ValueObject;

use InvalidArgumentException;

final class CategoryName
{
    private function __construct(
        private readonly string $value
    ) {}

    public static function from(string $value): self
    {
        $value = trim($value);

        if ($value === '') {
            throw new InvalidArgumentException('Nome da categoria não pode ser vazio.');
        }

        if (mb_strlen($value) > 120) {
            throw new InvalidArgumentException('Nome da categoria deve ter no máximo 120 caracteres.');
        }

        return new self($value);
    }

    public function value(): string  { return $this->value; }
    public function equals(self $other): bool { return $this->value === $other->value; }
}
