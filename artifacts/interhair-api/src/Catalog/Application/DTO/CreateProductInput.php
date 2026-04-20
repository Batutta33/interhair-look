<?php

declare(strict_types=1);

namespace Interhair\Catalog\Application\DTO;

final class CreateProductInput
{
    public function __construct(
        public readonly string  $name,
        public readonly string  $description,
        public readonly float   $price,
        public readonly ?float  $originalPrice,
        public readonly string  $category,
        public readonly int     $stock,
        public readonly array   $images = []
    ) {}
}
