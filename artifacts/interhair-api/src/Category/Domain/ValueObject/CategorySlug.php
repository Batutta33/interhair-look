<?php

declare(strict_types=1);

namespace Interhair\Category\Domain\ValueObject;

use InvalidArgumentException;

final class CategorySlug
{
    private function __construct(
        private readonly string $value
    ) {}

    public static function from(string $value): self
    {
        $value = trim($value);

        if ($value === '') {
            throw new InvalidArgumentException('Slug da categoria não pode ser vazio.');
        }

        if (!preg_match('/^[a-z][a-z0-9_]{0,59}$/', $value)) {
            throw new InvalidArgumentException(
                "Slug inválido: '{$value}'. Use apenas letras minúsculas, dígitos e underscores (máx. 60 chars)."
            );
        }

        return new self($value);
    }

    public static function generate(string $name): self
    {
        $slug = mb_strtolower($name);
        $slug = preg_replace('/\s+/', '_', $slug) ?? $slug;
        $slug = preg_replace('/[^a-z0-9_]/', '', $slug) ?? $slug;
        $slug = preg_replace('/_+/', '_', $slug) ?? $slug;
        $slug = trim($slug, '_');

        if ($slug === '' || !preg_match('/^[a-z]/', $slug)) {
            $slug = 'cat_' . $slug;
        }

        return self::from(substr($slug, 0, 60));
    }

    public function value(): string  { return $this->value; }
    public function equals(self $other): bool { return $this->value === $other->value; }
}
