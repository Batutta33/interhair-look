<?php

declare(strict_types=1);

namespace Interhair\Catalog\Application\DTO;

use Interhair\Catalog\Domain\Aggregate\Product;

final class ProductOutput
{
    public function __construct(
        public readonly string  $id,
        public readonly string  $slug,
        public readonly string  $name,
        public readonly string  $description,
        public readonly float   $price,
        public readonly ?float  $originalPrice,
        public readonly string  $category,
        public readonly string  $categoryLabel,
        public readonly string  $status,
        public readonly int     $stock,
        public readonly array   $images,
        public readonly bool    $isLowStock,
        public readonly bool    $isOutOfStock,
        public readonly string  $createdAt,
        public readonly string  $updatedAt
    ) {}

    public static function fromAggregate(Product $product): self
    {
        return new self(
            id:            $product->id()->value(),
            slug:          $product->slug(),
            name:          $product->name()->value(),
            description:   $product->description(),
            price:         $product->price()->decimal(),
            originalPrice: $product->originalPrice()?->decimal(),
            category:      $product->category()->value(),
            categoryLabel: $product->category()->label(),
            status:        $product->status()->value(),
            stock:         $product->stock(),
            images:        $product->images(),
            isLowStock:    $product->isLowStock(),
            isOutOfStock:  $product->isOutOfStock(),
            createdAt:     $product->createdAt()->format('c'),
            updatedAt:     $product->updatedAt()->format('c')
        );
    }
}
