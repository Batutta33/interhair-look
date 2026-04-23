<?php

declare(strict_types=1);

namespace Interhair\Auth\Domain\ValueObject;

use InvalidArgumentException;

final class Permission
{
    public const USERS_MANAGE        = 'users:manage';
    public const USERS_VIEW          = 'users:view';
    public const PRODUCTS_MANAGE     = 'products:manage';
    public const PRODUCTS_VIEW       = 'products:view';
    public const ORDERS_MANAGE       = 'orders:manage';
    public const ORDERS_VIEW         = 'orders:view';
    public const CUSTOMERS_VIEW      = 'customers:view';
    public const REPORTS_VIEW        = 'reports:view';
    public const SETTINGS_MANAGE     = 'settings:manage';
    public const INTEGRATIONS_MANAGE = 'integrations:manage';
    public const VIDEOS_EXCLUSIVE    = 'videos:exclusive';
    public const VIDEOS_MANAGE       = 'videos:manage';

    private const ALL = [
        self::USERS_MANAGE,
        self::USERS_VIEW,
        self::PRODUCTS_MANAGE,
        self::PRODUCTS_VIEW,
        self::ORDERS_MANAGE,
        self::ORDERS_VIEW,
        self::CUSTOMERS_VIEW,
        self::REPORTS_VIEW,
        self::SETTINGS_MANAGE,
        self::INTEGRATIONS_MANAGE,
        self::VIDEOS_EXCLUSIVE,
        self::VIDEOS_MANAGE,
    ];

    private function __construct(
        private readonly string $value
    ) {}

    public static function from(string $value): self
    {
        if (!in_array($value, self::ALL, true)) {
            throw new InvalidArgumentException("Permissão inválida: {$value}");
        }

        return new self($value);
    }

    public static function all(): array
    {
        return array_map(fn (string $p) => new self($p), self::ALL);
    }

    public function value(): string
    {
        return $this->value;
    }

    public function equals(self $other): bool
    {
        return $this->value === $other->value;
    }

    public function __toString(): string
    {
        return $this->value;
    }
}
