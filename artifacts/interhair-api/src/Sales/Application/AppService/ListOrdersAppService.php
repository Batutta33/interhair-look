<?php

declare(strict_types=1);

namespace Interhair\Sales\Application\AppService;

use Interhair\Sales\Application\DTO\OrderOutput;
use Interhair\Sales\Domain\Contract\OrderRepositoryInterface;

final class ListOrdersAppService
{
    public function __construct(
        private readonly OrderRepositoryInterface $orderRepository
    ) {}

    public function execute(?string $status = null, int $limit = 50, int $offset = 0): array
    {
        $orders = $this->orderRepository->findAll($status, $limit, $offset);
        $total  = $this->orderRepository->count($status);

        return [
            'data'  => array_map(fn ($o) => OrderOutput::fromAggregate($o), $orders),
            'total' => $total,
        ];
    }
}
