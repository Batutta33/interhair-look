<?php

declare(strict_types=1);

namespace Interhair\Category\Domain\Contract;

use Interhair\Category\Domain\Aggregate\Category;
use Interhair\Category\Domain\ValueObject\CategorySlug;
use Interhair\Shared\Domain\ValueObject\Uuid;

interface CategoryRepositoryInterface
{
    public function findById(Uuid $id): ?Category;

    public function findBySlug(CategorySlug $slug): ?Category;

    public function save(Category $category): void;

    public function delete(Uuid $id): void;

    /** @return Category[] */
    public function findAll(bool $onlyActive = false): array;

    public function count(bool $onlyActive = false): int;

    public function slugExists(CategorySlug $slug, ?Uuid $excludeId = null): bool;
}
