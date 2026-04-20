<?php

declare(strict_types=1);

namespace Interhair\Catalog\Domain\Aggregate;

use Interhair\Catalog\Domain\ValueObject\ProductCategory;
use Interhair\Catalog\Domain\ValueObject\ProductStatus;
use Interhair\Shared\Domain\ValueObject\Money;
use Interhair\Shared\Domain\ValueObject\NonEmptyString;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DateTimeImmutable;

final class ProductSnapshot
{
    public function __construct(
        public readonly Uuid              $id,
        public readonly string            $slug,
        public readonly NonEmptyString    $name,
        public readonly string            $description,
        public readonly Money             $price,
        public readonly ?Money            $originalPrice,
        public readonly ProductCategory   $category,
        public readonly ProductStatus     $status,
        public readonly int               $stock,
        public readonly DateTimeImmutable $createdAt,
        public readonly DateTimeImmutable $updatedAt,
        public readonly array             $images = []
    ) {}
}
