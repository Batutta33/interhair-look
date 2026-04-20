<?php

declare(strict_types=1);

namespace Interhair\Sales\Domain\Aggregate;

use Interhair\Sales\Domain\ValueObject\OrderStatus;
use Interhair\Sales\Domain\ValueObject\OrderItem;
use Interhair\Shared\Domain\ValueObject\Email;
use Interhair\Shared\Domain\ValueObject\Money;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DateTimeImmutable;

final class Order
{
    /** @var OrderItem[] */
    private array $items;

    private function __construct(
        private readonly Uuid              $id,
        private readonly Email             $customerEmail,
        private readonly string            $customerName,
        private readonly ?string           $customerPhone,
        private OrderStatus                $status,
        private Money                      $total,
        private ?string                    $notes,
        private readonly DateTimeImmutable $createdAt,
        private DateTimeImmutable          $updatedAt,
        array                              $items = []
    ) {
        $this->items = $items;
    }

    public static function create(
        Email   $customerEmail,
        string  $customerName,
        ?string $customerPhone,
        array   $items,
        ?string $notes = null
    ): self {
        $total = Money::from(0);
        foreach ($items as $item) {
            $total = $total->add($item->subtotal());
        }

        $now = new DateTimeImmutable();

        return new self(
            id:            Uuid::generate(),
            customerEmail: $customerEmail,
            customerName:  $customerName,
            customerPhone: $customerPhone,
            status:        OrderStatus::pending(),
            total:         $total,
            notes:         $notes,
            createdAt:     $now,
            updatedAt:     $now,
            items:         $items
        );
    }

    public static function open(OrderSnapshot $snapshot): self
    {
        return new self(
            id:            $snapshot->id,
            customerEmail: $snapshot->customerEmail,
            customerName:  $snapshot->customerName,
            customerPhone: $snapshot->customerPhone,
            status:        $snapshot->status,
            total:         $snapshot->total,
            notes:         $snapshot->notes,
            createdAt:     $snapshot->createdAt,
            updatedAt:     $snapshot->updatedAt,
            items:         $snapshot->items
        );
    }

    public function updateStatus(OrderStatus $status): void
    {
        $this->status    = $status;
        $this->updatedAt = new DateTimeImmutable();
    }

    public function addNote(string $note): void
    {
        $this->notes     = trim($note) === '' ? null : $note;
        $this->updatedAt = new DateTimeImmutable();
    }

    /** Getters */
    public function id(): Uuid                     { return $this->id; }
    public function customerEmail(): Email          { return $this->customerEmail; }
    public function customerName(): string          { return $this->customerName; }
    public function customerPhone(): ?string        { return $this->customerPhone; }
    public function status(): OrderStatus           { return $this->status; }
    public function total(): Money                  { return $this->total; }
    public function notes(): ?string                { return $this->notes; }
    public function items(): array                  { return $this->items; }
    public function createdAt(): DateTimeImmutable  { return $this->createdAt; }
    public function updatedAt(): DateTimeImmutable  { return $this->updatedAt; }
}
