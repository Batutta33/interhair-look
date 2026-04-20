<?php

declare(strict_types=1);

namespace Interhair\Sales\Domain\ValueObject;

use Interhair\Shared\Domain\ValueObject\Money;
use Interhair\Shared\Domain\ValueObject\Uuid;
use InvalidArgumentException;

final class OrderItem
{
    private function __construct(
        private readonly Uuid   $productId,
        private readonly string $productName,
        private readonly Money  $unitPrice,
        private readonly int    $quantity
    ) {}

    public static function of(
        Uuid   $productId,
        string $productName,
        Money  $unitPrice,
        int    $quantity
    ): self {
        if ($quantity < 1) {
            throw new InvalidArgumentException('Quantidade mínima é 1.');
        }

        if (trim($productName) === '') {
            throw new InvalidArgumentException('Nome do produto não pode ser vazio.');
        }

        return new self($productId, $productName, $unitPrice, $quantity);
    }

    public function subtotal(): Money
    {
        return Money::from($this->unitPrice->amountInCents() * $this->quantity);
    }

    public function productId(): Uuid   { return $this->productId; }
    public function productName(): string { return $this->productName; }
    public function unitPrice(): Money  { return $this->unitPrice; }
    public function quantity(): int     { return $this->quantity; }
}
