<?php

declare(strict_types=1);

namespace Interhair\Admin\Application\QueryService;

use Interhair\Sales\Domain\Contract\OrderRepositoryInterface;
use Interhair\Catalog\Domain\Contract\ProductRepositoryInterface;
use Interhair\Auth\Domain\Contract\UserRepositoryInterface;

final class DashboardQueryService
{
    public function __construct(
        private readonly OrderRepositoryInterface   $orderRepository,
        private readonly ProductRepositoryInterface $productRepository,
        private readonly UserRepositoryInterface    $userRepository
    ) {}

    public function execute(): array
    {
        $totalRevenue   = $this->orderRepository->totalRevenue();
        $totalOrders    = $this->orderRepository->count();
        $pendingOrders  = $this->orderRepository->count('pending');
        $totalProducts  = $this->productRepository->count();
        $activeProducts = $this->productRepository->count(null, true);
        $totalUsers     = $this->userRepository->count();
        $countByStatus  = $this->orderRepository->countByStatus();
        $topProducts    = $this->orderRepository->topProducts(5);
        $revenueByMonth = $this->orderRepository->revenueByMonth(6);
        $lowStock       = $this->productRepository->findLowStock(5);

        return [
            'totalRevenue'   => $totalRevenue,
            'totalOrders'    => $totalOrders,
            'pendingOrders'  => $pendingOrders,
            'totalProducts'  => $totalProducts,
            'activeProducts' => $activeProducts,
            'totalUsers'     => $totalUsers,
            'countByStatus'  => $countByStatus,
            'topProducts'    => $topProducts,
            'revenueByMonth' => $revenueByMonth,
            'lowStockCount'  => count($lowStock),
        ];
    }
}
