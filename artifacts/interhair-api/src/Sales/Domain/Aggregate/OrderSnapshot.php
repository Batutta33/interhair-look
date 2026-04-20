<?php

declare(strict_types=1);

namespace Interhair\Sales\Domain\Aggregate;

use Interhair\Sales\Domain\ValueObject\OrderItem;
use Interhair\Sales\Domain\ValueObject\OrderStatus;
use Interhair\Shared\Domain\ValueObject\Email;
use Interhair\Shared\Domain\ValueObject\Money;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DateTimeImmutable;

final class OrderSnapshot
{
    /** @param OrderItem[] $items */
    public function __construct(
        public readonly Uuid              $id,
        public readonly Email             $customerEmail,
        public readonly string            $customerName,
        public readonly ?string           $customerPhone,
        public readonly OrderStatus       $status,
        public readonly Money             $total,
        public readonly ?string           $notes,
        public readonly DateTimeImmutable $createdAt,
        public readonly DateTimeImmutable $updatedAt,
        public readonly array             $items = []
    ) {}
}
