<?php

declare(strict_types=1);

namespace Interhair\Catalog\Application\AppService;

use Interhair\Catalog\Application\DTO\ProductOutput;
use Interhair\Catalog\Domain\Contract\ProductRepositoryInterface;
use Interhair\Catalog\Domain\ValueObject\ProductCategory;

final class ListProductsAppService
{
    public function __construct(
        private readonly ProductRepositoryInterface $productRepository
    ) {}

    public function execute(?string $category = null, bool $onlyActive = false, int $limit = 100, int $offset = 0): array
    {
        $categoryVo = $category !== null ? ProductCategory::from($category) : null;
        $products   = $this->productRepository->findAll($categoryVo, $onlyActive, $limit, $offset);
        $total      = $this->productRepository->count($categoryVo, $onlyActive);

        return [
            'data'  => array_map(fn ($p) => ProductOutput::fromAggregate($p), $products),
            'total' => $total,
        ];
    }
}
