<?php

declare(strict_types=1);

namespace Interhair\Stripe\Domain\ValueObject;

use InvalidArgumentException;

final class StripeSecretKey
{
    private function __construct(
        private readonly string $value
    ) {}

    public static function from(string $value): self
    {
        $value = trim($value);

        if ($value !== '' && !str_starts_with($value, 'sk_test_') && !str_starts_with($value, 'sk_live_')) {
            throw new InvalidArgumentException(
                "Secret key inválida. Deve começar com 'sk_test_' ou 'sk_live_'."
            );
        }

        return new self($value);
    }

    public static function empty(): self
    {
        return new self('');
    }

    public function value(): string  { return $this->value; }
    public function isEmpty(): bool  { return $this->value === ''; }

    public function masked(): string
    {
        if ($this->value === '') return '';
        return 'sk_****...' . substr($this->value, -4);
    }
}
