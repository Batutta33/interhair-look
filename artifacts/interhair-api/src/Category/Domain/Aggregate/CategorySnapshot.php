<?php

declare(strict_types=1);

namespace Interhair\Category\Domain\Aggregate;

use Interhair\Category\Domain\ValueObject\CategoryName;
use Interhair\Category\Domain\ValueObject\CategorySlug;
use Interhair\Category\Domain\ValueObject\CategoryStatus;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DateTimeImmutable;

final class CategorySnapshot
{
    public function __construct(
        public readonly Uuid              $id,
        public readonly CategoryName      $name,
        public readonly CategorySlug      $slug,
        public readonly string            $description,
        public readonly CategoryStatus    $status,
        public readonly int               $sortOrder,
        public readonly DateTimeImmutable $createdAt,
        public readonly DateTimeImmutable $updatedAt
    ) {}
}
