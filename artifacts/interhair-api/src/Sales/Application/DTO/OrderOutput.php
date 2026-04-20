<?php

declare(strict_types=1);

namespace Interhair\Sales\Application\DTO;

use Interhair\Sales\Domain\Aggregate\Order;
use Interhair\Sales\Domain\ValueObject\OrderItem;

final class OrderOutput
{
    public function __construct(
        public readonly string  $id,
        public readonly string  $customerEmail,
        public readonly string  $customerName,
        public readonly ?string $customerPhone,
        public readonly string  $status,
        public readonly string  $statusLabel,
        public readonly float   $total,
        public readonly array   $items,
        public readonly ?string $notes,
        public readonly string  $createdAt,
        public readonly string  $updatedAt
    ) {}

    public static function fromAggregate(Order $order): self
    {
        return new self(
            id:            $order->id()->value(),
            customerEmail: $order->customerEmail()->value(),
            customerName:  $order->customerName(),
            customerPhone: $order->customerPhone(),
            status:        $order->status()->value(),
            statusLabel:   $order->status()->label(),
            total:         $order->total()->decimal(),
            items:         array_map(fn (OrderItem $i) => [
                'productId'   => $i->productId()->value(),
                'productName' => $i->productName(),
                'unitPrice'   => $i->unitPrice()->decimal(),
                'quantity'    => $i->quantity(),
                'subtotal'    => $i->subtotal()->decimal(),
            ], $order->items()),
            notes:         $order->notes(),
            createdAt:     $order->createdAt()->format('c'),
            updatedAt:     $order->updatedAt()->format('c')
        );
    }
}
