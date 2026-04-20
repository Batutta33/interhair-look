<?php

declare(strict_types=1);

namespace Interhair\Shared\Domain\ValueObject;

use InvalidArgumentException;

final class Money
{
    private function __construct(
        private readonly int $amountInCents,
        private readonly string $currency
    ) {}

    public static function from(float|int $amountInCents, string $currency = 'BRL'): self
    {
        $cents = (int) $amountInCents;

        if ($cents < 0) {
            throw new InvalidArgumentException('Valor monetário não pode ser negativo.');
        }

        if (trim($currency) === '') {
            throw new InvalidArgumentException('Moeda não pode ser vazia.');
        }

        return new self($cents, strtoupper(trim($currency)));
    }

    public static function fromDecimal(float $decimal, string $currency = 'BRL'): self
    {
        return new self((int) round($decimal * 100), strtoupper(trim($currency)));
    }

    public function amountInCents(): int
    {
        return $this->amountInCents;
    }

    public function decimal(): float
    {
        return $this->amountInCents / 100;
    }

    public function currency(): string
    {
        return $this->currency;
    }

    public function add(self $other): self
    {
        if ($this->currency !== $other->currency) {
            throw new InvalidArgumentException('Não é possível somar moedas diferentes.');
        }

        return new self($this->amountInCents + $other->amountInCents, $this->currency);
    }

    public function equals(self $other): bool
    {
        return $this->amountInCents === $other->amountInCents && $this->currency === $other->currency;
    }

    public function formatted(): string
    {
        return 'R$ ' . number_format($this->decimal(), 2, ',', '.');
    }
}
