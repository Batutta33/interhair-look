<?php

declare(strict_types=1);

namespace Interhair\Auth\Domain\ValueObject;

use InvalidArgumentException;

final class Role
{
    public const SUPER_ADMIN = 'super_admin';
    public const ADMIN       = 'admin';
    public const MANAGER     = 'manager';
    public const OPERATOR    = 'operator';
    public const VIEWER      = 'viewer';

    private const VALID = [
        self::SUPER_ADMIN,
        self::ADMIN,
        self::MANAGER,
        self::OPERATOR,
        self::VIEWER,
    ];

    private const LABELS = [
        self::SUPER_ADMIN => 'Super Administrador',
        self::ADMIN       => 'Administrador',
        self::MANAGER     => 'Gerente',
        self::OPERATOR    => 'Operador',
        self::VIEWER      => 'Visualizador',
    ];

    private const DEFAULT_PERMISSIONS = [
        self::SUPER_ADMIN => [
            Permission::USERS_MANAGE,
            Permission::USERS_VIEW,
            Permission::PRODUCTS_MANAGE,
            Permission::PRODUCTS_VIEW,
            Permission::ORDERS_MANAGE,
            Permission::ORDERS_VIEW,
            Permission::CUSTOMERS_VIEW,
            Permission::REPORTS_VIEW,
            Permission::SETTINGS_MANAGE,
            Permission::INTEGRATIONS_MANAGE,
            Permission::VIDEOS_EXCLUSIVE,
            Permission::VIDEOS_MANAGE,
        ],
        self::ADMIN => [
            Permission::USERS_VIEW,
            Permission::PRODUCTS_MANAGE,
            Permission::PRODUCTS_VIEW,
            Permission::ORDERS_MANAGE,
            Permission::ORDERS_VIEW,
            Permission::CUSTOMERS_VIEW,
            Permission::REPORTS_VIEW,
            Permission::SETTINGS_MANAGE,
            Permission::VIDEOS_EXCLUSIVE,
            Permission::VIDEOS_MANAGE,
        ],
        self::MANAGER => [
            Permission::PRODUCTS_MANAGE,
            Permission::PRODUCTS_VIEW,
            Permission::ORDERS_MANAGE,
            Permission::ORDERS_VIEW,
            Permission::CUSTOMERS_VIEW,
            Permission::REPORTS_VIEW,
            Permission::VIDEOS_EXCLUSIVE,
            Permission::VIDEOS_MANAGE,
        ],
        self::OPERATOR => [
            Permission::PRODUCTS_VIEW,
            Permission::ORDERS_MANAGE,
            Permission::ORDERS_VIEW,
            Permission::CUSTOMERS_VIEW,
        ],
        self::VIEWER => [
            Permission::PRODUCTS_VIEW,
            Permission::ORDERS_VIEW,
            Permission::CUSTOMERS_VIEW,
            Permission::REPORTS_VIEW,
        ],
    ];

    private function __construct(
        private readonly string $value
    ) {}

    public static function from(string $value): self
    {
        if (!in_array($value, self::VALID, true)) {
            throw new InvalidArgumentException("Role inválido: {$value}. Válidos: " . implode(', ', self::VALID));
        }

        return new self($value);
    }

    public static function superAdmin(): self { return new self(self::SUPER_ADMIN); }
    public static function admin(): self      { return new self(self::ADMIN); }
    public static function manager(): self    { return new self(self::MANAGER); }
    public static function operator(): self   { return new self(self::OPERATOR); }
    public static function viewer(): self     { return new self(self::VIEWER); }

    /** @return Permission[] */
    public function defaultPermissions(): array
    {
        return array_map(
            fn (string $p) => Permission::from($p),
            self::DEFAULT_PERMISSIONS[$this->value] ?? []
        );
    }

    public function label(): string
    {
        return self::LABELS[$this->value];
    }

    public function isSuperAdmin(): bool { return $this->value === self::SUPER_ADMIN; }
    public function isAdmin(): bool      { return $this->value === self::ADMIN; }

    public function value(): string { return $this->value; }

    public function equals(self $other): bool
    {
        return $this->value === $other->value;
    }
}
