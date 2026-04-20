<?php

declare(strict_types=1);

namespace Interhair\Catalog\Domain\ValueObject;

use InvalidArgumentException;

final class ProductCategory
{
    private function __construct(
        private readonly string $value
    ) {}

    /**
     * Accepts any well-formed category slug. Valid slugs are managed
     * by the Category BC (store_categories table).
     */
    public static function from(string $value): self
    {
        $value = trim($value);

        if ($value === '') {
            throw new InvalidArgumentException('Categoria não pode ser vazia.');
        }

        if (!preg_match('/^[a-z][a-z0-9_]{0,59}$/', $value)) {
            throw new InvalidArgumentException(
                "Categoria inválida: '{$value}'. Use apenas letras minúsculas, dígitos e underscores."
            );
        }

        return new self($value);
    }

    /**
     * Human-readable label derived from the slug.
     * For the canonical label, fetch from Category BC.
     */
    public function label(): string
    {
        return ucwords(str_replace('_', ' ', $this->value));
    }

    public function value(): string  { return $this->value; }

    public function equals(self $other): bool
    {
        return $this->value === $other->value;
    }
}
