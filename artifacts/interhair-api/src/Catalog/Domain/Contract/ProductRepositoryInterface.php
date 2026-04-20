<?php

declare(strict_types=1);

namespace Interhair\Catalog\Domain\Contract;

use Interhair\Catalog\Domain\Aggregate\Product;
use Interhair\Catalog\Domain\ValueObject\ProductCategory;
use Interhair\Shared\Domain\ValueObject\Uuid;

interface ProductRepositoryInterface
{
    public function findById(Uuid $id): ?Product;
    public function findBySlug(string $slug): ?Product;
    public function slugExists(string $slug, ?string $excludeId = null): bool;
    public function uniqueSlug(string $base, ?string $excludeId = null): string;
    public function save(Product $product): void;
    public function delete(Uuid $id): void;

    /** @return Product[] */
    public function findAll(?ProductCategory $category = null, bool $onlyActive = false, int $limit = 100, int $offset = 0): array;

    public function count(?ProductCategory $category = null, bool $onlyActive = false): int;

    /** @return Product[] */
    public function findLowStock(int $threshold = 5): array;
}
