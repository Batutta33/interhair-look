<?php

declare(strict_types=1);

namespace Interhair\Sales\Application\AppService;

use Interhair\Sales\Application\DTO\OrderOutput;
use Interhair\Sales\Domain\Contract\OrderRepositoryInterface;
use Interhair\Sales\Domain\ValueObject\OrderStatus;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;
use Interhair\Shared\Domain\Exception\NotFoundException;
use Interhair\Shared\Domain\ValueObject\Uuid;
use InvalidArgumentException;

final class UpdateOrderStatusAppService
{
    public function __construct(
        private readonly OrderRepositoryInterface $orderRepository,
        private readonly AuditLoggerInterface     $auditLogger
    ) {}

    public function execute(
        string  $orderId,
        string  $newStatus,
        ?string $notes,
        ?string $actorId,
        ?string $actorEmail,
        ?string $actorName,
    ): OrderOutput {
        $uuid  = Uuid::from($orderId);
        $order = $this->orderRepository->findById($uuid);

        if ($order === null) {
            throw NotFoundException::for('Pedido', $orderId);
        }

        $previousStatus = $order->status()->value();

        $order->updateStatus(OrderStatus::from($newStatus));

        if ($notes !== null && trim($notes) !== '') {
            $order->addNote($notes);
        }

        $this->orderRepository->save($order);

        $this->auditLogger->log(
            action:     'order.status_updated',
            resource:   'Order',
            resourceId: $orderId,
            meta:       ['from' => $previousStatus, 'to' => $newStatus],
            userId:     $actorId,
            userEmail:  $actorEmail,
            userName:   $actorName,
        );

        return OrderOutput::fromAggregate($order);
    }
}
