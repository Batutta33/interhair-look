<?php

declare(strict_types=1);

namespace Interhair\Category\Application\DTO;

use Interhair\Category\Domain\Aggregate\Category;

final class CategoryOutput
{
    public function __construct(
        public readonly string $id,
        public readonly string $name,
        public readonly string $slug,
        public readonly string $description,
        public readonly string $status,
        public readonly string $statusLabel,
        public readonly int    $sortOrder,
        public readonly string $createdAt,
        public readonly string $updatedAt
    ) {}

    public static function fromAggregate(Category $category): self
    {
        return new self(
            id:          $category->id()->value(),
            name:        $category->name()->value(),
            slug:        $category->slug()->value(),
            description: $category->description(),
            status:      $category->status()->value(),
            statusLabel: $category->status()->label(),
            sortOrder:   $category->sortOrder(),
            createdAt:   $category->createdAt()->format('c'),
            updatedAt:   $category->updatedAt()->format('c')
        );
    }
}
