<?php

declare(strict_types=1);

namespace Interhair\Stripe\Domain\ValueObject;

use InvalidArgumentException;

final class StripeMode
{
    public const TEST = 'test';
    public const LIVE = 'live';

    private const VALID = [self::TEST, self::LIVE];

    private function __construct(
        private readonly string $value
    ) {}

    public static function from(string $value): self
    {
        if (!in_array($value, self::VALID, true)) {
            throw new InvalidArgumentException("Modo Stripe inválido: '{$value}'. Use 'test' ou 'live'.");
        }

        return new self($value);
    }

    public static function test(): self { return new self(self::TEST); }
    public static function live(): self { return new self(self::LIVE); }

    public function value(): string  { return $this->value; }
    public function isTest(): bool   { return $this->value === self::TEST; }
    public function isLive(): bool   { return $this->value === self::LIVE; }
    public function label(): string  { return $this->value === self::TEST ? 'Teste' : 'Produção'; }
}
