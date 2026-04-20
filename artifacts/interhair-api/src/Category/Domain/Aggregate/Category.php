<?php

declare(strict_types=1);

namespace Interhair\Category\Domain\Aggregate;

use Interhair\Category\Domain\ValueObject\CategoryName;
use Interhair\Category\Domain\ValueObject\CategorySlug;
use Interhair\Category\Domain\ValueObject\CategoryStatus;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DateTimeImmutable;

final class Category
{
    private function __construct(
        private readonly Uuid              $id,
        private CategoryName               $name,
        private CategorySlug               $slug,
        private string                     $description,
        private CategoryStatus             $status,
        private int                        $sortOrder,
        private readonly DateTimeImmutable $createdAt,
        private DateTimeImmutable          $updatedAt
    ) {}

    public static function create(
        CategoryName  $name,
        CategorySlug  $slug,
        string        $description,
        int           $sortOrder = 0
    ): self {
        $now = new DateTimeImmutable();

        return new self(
            id:          Uuid::generate(),
            name:        $name,
            slug:        $slug,
            description: $description,
            status:      CategoryStatus::active(),
            sortOrder:   max(0, $sortOrder),
            createdAt:   $now,
            updatedAt:   $now
        );
    }

    public static function open(CategorySnapshot $snapshot): self
    {
        return new self(
            id:          $snapshot->id,
            name:        $snapshot->name,
            slug:        $snapshot->slug,
            description: $snapshot->description,
            status:      $snapshot->status,
            sortOrder:   $snapshot->sortOrder,
            createdAt:   $snapshot->createdAt,
            updatedAt:   $snapshot->updatedAt
        );
    }

    public function update(
        CategoryName $name,
        CategorySlug $slug,
        string       $description,
        int          $sortOrder
    ): void {
        $this->name        = $name;
        $this->slug        = $slug;
        $this->description = $description;
        $this->sortOrder   = max(0, $sortOrder);
        $this->updatedAt   = new DateTimeImmutable();
    }

    public function activate(): void   { $this->status = CategoryStatus::active();   $this->updatedAt = new DateTimeImmutable(); }
    public function deactivate(): void { $this->status = CategoryStatus::inactive(); $this->updatedAt = new DateTimeImmutable(); }

    public function id(): Uuid                    { return $this->id; }
    public function name(): CategoryName           { return $this->name; }
    public function slug(): CategorySlug           { return $this->slug; }
    public function description(): string          { return $this->description; }
    public function status(): CategoryStatus       { return $this->status; }
    public function sortOrder(): int               { return $this->sortOrder; }
    public function isActive(): bool               { return $this->status->isActive(); }
    public function createdAt(): DateTimeImmutable { return $this->createdAt; }
    public function updatedAt(): DateTimeImmutable { return $this->updatedAt; }
}
