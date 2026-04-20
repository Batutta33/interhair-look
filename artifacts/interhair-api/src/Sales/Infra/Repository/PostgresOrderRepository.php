<?php

declare(strict_types=1);

namespace Interhair\Sales\Infra\Repository;

use Interhair\Sales\Domain\Aggregate\Order;
use Interhair\Sales\Domain\Aggregate\OrderSnapshot;
use Interhair\Sales\Domain\Contract\OrderRepositoryInterface;
use Interhair\Sales\Domain\ValueObject\OrderItem;
use Interhair\Sales\Domain\ValueObject\OrderStatus;
use Interhair\Shared\Domain\ValueObject\Email;
use Interhair\Shared\Domain\ValueObject\Money;
use Interhair\Shared\Domain\ValueObject\Uuid;
use PDO;
use DateTimeImmutable;

final class PostgresOrderRepository implements OrderRepositoryInterface
{
    public function __construct(
        private readonly PDO $pdo
    ) {}

    public function findById(Uuid $id): ?Order
    {
        $stmt = $this->pdo->prepare('SELECT * FROM orders WHERE uuid = :uuid');
        $stmt->execute(['uuid' => $id->value()]);

        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row ? $this->hydrate($row) : null;
    }

    public function save(Order $order): void
    {
        $stmt = $this->pdo->prepare(
            'INSERT INTO orders (uuid, customer_email, customer_name, customer_phone, status, total_cents, items, notes, created_at, updated_at)
             VALUES (:uuid, :customer_email, :customer_name, :customer_phone, :status, :total_cents, :items, :notes, :created_at, :updated_at)
             ON CONFLICT (uuid) DO UPDATE SET
                 status       = EXCLUDED.status,
                 notes        = EXCLUDED.notes,
                 updated_at   = EXCLUDED.updated_at'
        );

        $itemsArray = array_map(fn (OrderItem $item) => [
            'productId'   => $item->productId()->value(),
            'productName' => $item->productName(),
            'unitPrice'   => $item->unitPrice()->amountInCents(),
            'quantity'    => $item->quantity(),
        ], $order->items());

        $stmt->execute([
            'uuid'           => $order->id()->value(),
            'customer_email' => $order->customerEmail()->value(),
            'customer_name'  => $order->customerName(),
            'customer_phone' => $order->customerPhone(),
            'status'         => $order->status()->value(),
            'total_cents'    => $order->total()->amountInCents(),
            'items'          => json_encode($itemsArray),
            'notes'          => $order->notes(),
            'created_at'     => $order->createdAt()->format('Y-m-d H:i:s'),
            'updated_at'     => $order->updatedAt()->format('Y-m-d H:i:s'),
        ]);
    }

    public function findAll(?string $status = null, int $limit = 50, int $offset = 0): array
    {
        $params = [];
        $where  = '';

        if ($status !== null) {
            $where           = 'WHERE status = :status';
            $params['status'] = $status;
        }

        $stmt = $this->pdo->prepare(
            "SELECT * FROM orders {$where} ORDER BY created_at DESC LIMIT :limit OFFSET :offset"
        );

        foreach ($params as $key => $val) {
            $stmt->bindValue($key, $val);
        }
        $stmt->bindValue('limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue('offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        return array_map(fn ($row) => $this->hydrate($row), $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    public function count(?string $status = null): int
    {
        if ($status !== null) {
            $stmt = $this->pdo->prepare('SELECT COUNT(*) FROM orders WHERE status = :status');
            $stmt->execute(['status' => $status]);
        } else {
            $stmt = $this->pdo->query('SELECT COUNT(*) FROM orders');
        }

        return (int) $stmt->fetchColumn();
    }

    public function totalRevenue(): float
    {
        $stmt = $this->pdo->query(
            "SELECT COALESCE(SUM(total_cents), 0) FROM orders WHERE status IN ('confirmed','delivered')"
        );

        return (float) $stmt->fetchColumn() / 100;
    }

    public function customers(int $limit = 50, int $offset = 0): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT
                customer_email   AS email,
                customer_name    AS name,
                customer_phone   AS phone,
                COUNT(*)::int    AS "totalOrders",
                SUM(total_cents)::bigint AS "totalSpentCents",
                MAX(created_at)  AS "lastOrderAt"
             FROM orders
             GROUP BY customer_email, customer_name, customer_phone
             ORDER BY "lastOrderAt" DESC
             LIMIT :limit OFFSET :offset'
        );
        $stmt->bindValue('limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue('offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        return array_map(function ($row) {
            return [
                'email'       => $row['email'],
                'name'        => $row['name'],
                'phone'       => $row['phone'],
                'totalOrders' => (int) $row['totalOrders'],
                'totalSpent'  => (int) $row['totalSpentCents'] / 100,
                'lastOrderAt' => $row['lastOrderAt'],
            ];
        }, $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    public function revenueByMonth(int $months = 12): array
    {
        $months = max(1, min(24, (int) $months));

        $stmt = $this->pdo->query(
            "SELECT
                TO_CHAR(created_at, 'YYYY-MM')  AS month,
                SUM(total_cents)::bigint          AS revenue_cents,
                COUNT(*)::int                     AS orders
             FROM orders
             WHERE status IN ('confirmed','delivered')
               AND created_at >= NOW() - INTERVAL '{$months} months'
             GROUP BY TO_CHAR(created_at, 'YYYY-MM')
             ORDER BY month ASC"
        );

        return array_map(fn ($r) => [
            'month'   => $r['month'],
            'revenue' => (int) $r['revenue_cents'] / 100,
            'orders'  => (int) $r['orders'],
        ], $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    public function countByStatus(): array
    {
        $stmt = $this->pdo->query(
            'SELECT status, COUNT(*)::int as count FROM orders GROUP BY status'
        );

        return array_map(fn ($r) => [
            'status' => $r['status'],
            'count'  => (int) $r['count'],
        ], $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    public function topProducts(int $limit = 5): array
    {
        $stmt = $this->pdo->prepare(
            "SELECT
                item->>'productId'                                   AS product_id,
                item->>'productName'                                 AS product_name,
                SUM((item->>'quantity')::int)::int                   AS total_sold,
                SUM((item->>'unitPrice')::bigint * (item->>'quantity')::int)::bigint AS revenue_cents
             FROM orders,
                  jsonb_array_elements(items::jsonb) AS item
             WHERE status IN ('confirmed','delivered')
             GROUP BY item->>'productId', item->>'productName'
             ORDER BY total_sold DESC
             LIMIT :limit"
        );
        $stmt->bindValue('limit', $limit, PDO::PARAM_INT);
        $stmt->execute();

        return array_map(fn ($r) => [
            'productId'    => $r['product_id'],
            'productName'  => $r['product_name'],
            'totalSold'    => (int) $r['total_sold'],
            'totalRevenue' => (int) $r['revenue_cents'] / 100,
        ], $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    public function findByStripeSession(string $stripeSessionId): ?Order
    {
        $stmt = $this->pdo->prepare('SELECT * FROM orders WHERE stripe_session_id = :sid LIMIT 1');
        $stmt->execute(['sid' => $stripeSessionId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ? $this->hydrate($row) : null;
    }

    public function findByPaymentIntent(string $paymentIntentId): ?Order
    {
        $stmt = $this->pdo->prepare('SELECT * FROM orders WHERE stripe_payment_intent = :pi LIMIT 1');
        $stmt->execute(['pi' => $paymentIntentId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row ? $this->hydrate($row) : null;
    }

    public function linkStripeSession(string $orderId, string $stripeSessionId): void
    {
        $this->pdo->prepare(
            'UPDATE orders SET stripe_session_id = :sid, updated_at = NOW() WHERE uuid = :uuid'
        )->execute(['sid' => $stripeSessionId, 'uuid' => $orderId]);
    }

    public function linkPaymentIntent(string $orderId, string $paymentIntentId): void
    {
        $this->pdo->prepare(
            'UPDATE orders SET stripe_payment_intent = :pi, updated_at = NOW() WHERE uuid = :uuid'
        )->execute(['pi' => $paymentIntentId, 'uuid' => $orderId]);
    }

    private function hydrate(array $row): Order
    {
        $itemsRaw = json_decode($row['items'] ?? '[]', true) ?? [];

        $items = array_map(fn ($item) => OrderItem::of(
            Uuid::from($item['productId']),
            $item['productName'],
            Money::from((int) $item['unitPrice']),
            (int) $item['quantity']
        ), $itemsRaw);

        $snapshot = new OrderSnapshot(
            id:            Uuid::from($row['uuid']),
            customerEmail: Email::from($row['customer_email']),
            customerName:  $row['customer_name'],
            customerPhone: $row['customer_phone'],
            status:        OrderStatus::from($row['status']),
            total:         Money::from((int) $row['total_cents']),
            notes:         $row['notes'],
            createdAt:     new DateTimeImmutable($row['created_at']),
            updatedAt:     new DateTimeImmutable($row['updated_at']),
            items:         $items
        );

        return Order::open($snapshot);
    }
}
