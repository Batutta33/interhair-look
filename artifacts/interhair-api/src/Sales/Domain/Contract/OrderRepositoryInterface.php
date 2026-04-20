<?php

declare(strict_types=1);

namespace Interhair\Sales\Domain\Contract;

use Interhair\Sales\Domain\Aggregate\Order;
use Interhair\Shared\Domain\ValueObject\Uuid;

interface OrderRepositoryInterface
{
    public function findById(Uuid $id): ?Order;
    public function save(Order $order): void;

    /** @return Order[] */
    public function findAll(?string $status = null, int $limit = 50, int $offset = 0): array;

    public function count(?string $status = null): int;
    public function totalRevenue(): float;

    /** @return array<array{email: string, name: string, phone: ?string, totalOrders: int, totalSpent: float, lastOrderAt: string}> */
    public function customers(int $limit = 50, int $offset = 0): array;

    /** @return array<array{month: string, revenue: float, orders: int}> */
    public function revenueByMonth(int $months = 12): array;

    /** @return array<array{status: string, count: int}> */
    public function countByStatus(): array;

    /** @return array<array{productId: string, productName: string, totalSold: int, totalRevenue: float}> */
    public function topProducts(int $limit = 5): array;

    public function findByStripeSession(string $stripeSessionId): ?Order;
    public function findByPaymentIntent(string $paymentIntentId): ?Order;
    public function linkStripeSession(string $orderId, string $stripeSessionId): void;
    public function linkPaymentIntent(string $orderId, string $paymentIntentId): void;
}
