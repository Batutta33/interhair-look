<?php

declare(strict_types=1);

namespace Interhair\Stripe\Domain\ValueObject;

use InvalidArgumentException;

final class StripePublishableKey
{
    private function __construct(
        private readonly string $value
    ) {}

    public static function from(string $value): self
    {
        $value = trim($value);

        if ($value !== '' && !str_starts_with($value, 'pk_test_') && !str_starts_with($value, 'pk_live_')) {
            throw new InvalidArgumentException(
                "Publishable key inválida. Deve começar com 'pk_test_' ou 'pk_live_'."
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
    public function isTestMode(): bool { return str_starts_with($this->value, 'pk_test_'); }

    public function masked(): string
    {
        if ($this->value === '') return '';
        if (strlen($this->value) <= 12) return str_repeat('*', strlen($this->value));
        return substr($this->value, 0, 10) . '...' . substr($this->value, -4);
    }
}
