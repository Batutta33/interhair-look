<?php

declare(strict_types=1);

namespace Interhair\Sales\Domain\ValueObject;

use InvalidArgumentException;

final class OrderStatus
{
    public const PENDING    = 'pending';
    public const CONFIRMED  = 'confirmed';
    public const PROCESSING = 'processing';
    public const SHIPPED    = 'shipped';
    public const DELIVERED  = 'delivered';
    public const CANCELLED  = 'cancelled';
    public const REFUNDED   = 'refunded';

    private const VALID = [
        self::PENDING,
        self::CONFIRMED,
        self::PROCESSING,
        self::SHIPPED,
        self::DELIVERED,
        self::CANCELLED,
        self::REFUNDED,
    ];

    private const LABELS = [
        self::PENDING    => 'Pendente',
        self::CONFIRMED  => 'Confirmado',
        self::PROCESSING => 'Em processamento',
        self::SHIPPED    => 'Enviado',
        self::DELIVERED  => 'Entregue',
        self::CANCELLED  => 'Cancelado',
        self::REFUNDED   => 'Reembolsado',
    ];

    private function __construct(
        private readonly string $value
    ) {}

    public static function from(string $value): self
    {
        if (!in_array($value, self::VALID, true)) {
            throw new InvalidArgumentException("Status inválido: {$value}. Válidos: " . implode(', ', self::VALID));
        }

        return new self($value);
    }

    public static function pending(): self    { return new self(self::PENDING); }
    public static function confirmed(): self  { return new self(self::CONFIRMED); }
    public static function shipped(): self    { return new self(self::SHIPPED); }
    public static function delivered(): self  { return new self(self::DELIVERED); }
    public static function cancelled(): self  { return new self(self::CANCELLED); }

    public function label(): string  { return self::LABELS[$this->value]; }
    public function value(): string  { return $this->value; }

    public function equals(self $other): bool { return $this->value === $other->value; }

    public static function allValues(): array { return self::VALID; }
}
