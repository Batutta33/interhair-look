<?php

declare(strict_types=1);

namespace Interhair\Category\Infra\Repository;

use Interhair\Category\Domain\Aggregate\Category;
use Interhair\Category\Domain\Aggregate\CategorySnapshot;
use Interhair\Category\Domain\Contract\CategoryRepositoryInterface;
use Interhair\Category\Domain\ValueObject\CategoryName;
use Interhair\Category\Domain\ValueObject\CategorySlug;
use Interhair\Category\Domain\ValueObject\CategoryStatus;
use Interhair\Shared\Domain\ValueObject\Uuid;
use PDO;
use DateTimeImmutable;

final class PostgresCategoryRepository implements CategoryRepositoryInterface
{
    public function __construct(
        private readonly PDO $pdo
    ) {}

    public function findById(Uuid $id): ?Category
    {
        $stmt = $this->pdo->prepare('SELECT * FROM store_categories WHERE uuid = :uuid');
        $stmt->execute(['uuid' => $id->value()]);

        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row ? $this->hydrate($row) : null;
    }

    public function findBySlug(CategorySlug $slug): ?Category
    {
        $stmt = $this->pdo->prepare('SELECT * FROM store_categories WHERE slug = :slug');
        $stmt->execute(['slug' => $slug->value()]);

        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row ? $this->hydrate($row) : null;
    }

    public function save(Category $category): void
    {
        $stmt = $this->pdo->prepare(
            'INSERT INTO store_categories (uuid, name, slug, description, status, sort_order, created_at, updated_at)
             VALUES (:uuid, :name, :slug, :description, :status, :sort_order, :created_at, :updated_at)
             ON CONFLICT (uuid) DO UPDATE SET
                 name        = EXCLUDED.name,
                 slug        = EXCLUDED.slug,
                 description = EXCLUDED.description,
                 status      = EXCLUDED.status,
                 sort_order  = EXCLUDED.sort_order,
                 updated_at  = EXCLUDED.updated_at'
        );

        $stmt->execute([
            'uuid'        => $category->id()->value(),
            'name'        => $category->name()->value(),
            'slug'        => $category->slug()->value(),
            'description' => $category->description(),
            'status'      => $category->status()->value(),
            'sort_order'  => $category->sortOrder(),
            'created_at'  => $category->createdAt()->format('Y-m-d H:i:s'),
            'updated_at'  => $category->updatedAt()->format('Y-m-d H:i:s'),
        ]);
    }

    public function delete(Uuid $id): void
    {
        $stmt = $this->pdo->prepare('DELETE FROM store_categories WHERE uuid = :uuid');
        $stmt->execute(['uuid' => $id->value()]);
    }

    public function findAll(bool $onlyActive = false): array
    {
        $where = $onlyActive ? "WHERE status = 'active'" : '';
        $stmt  = $this->pdo->query("SELECT * FROM store_categories {$where} ORDER BY sort_order ASC, name ASC");

        return array_map(fn ($row) => $this->hydrate($row), $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    public function count(bool $onlyActive = false): int
    {
        $where = $onlyActive ? "WHERE status = 'active'" : '';
        return (int) $this->pdo->query("SELECT COUNT(*) FROM store_categories {$where}")->fetchColumn();
    }

    public function slugExists(CategorySlug $slug, ?Uuid $excludeId = null): bool
    {
        if ($excludeId !== null) {
            $stmt = $this->pdo->prepare('SELECT 1 FROM store_categories WHERE slug = :slug AND uuid != :uuid');
            $stmt->execute(['slug' => $slug->value(), 'uuid' => $excludeId->value()]);
        } else {
            $stmt = $this->pdo->prepare('SELECT 1 FROM store_categories WHERE slug = :slug');
            $stmt->execute(['slug' => $slug->value()]);
        }

        return (bool) $stmt->fetchColumn();
    }

    private function hydrate(array $row): Category
    {
        $snapshot = new CategorySnapshot(
            id:          Uuid::from($row['uuid']),
            name:        CategoryName::from($row['name']),
            slug:        CategorySlug::from($row['slug']),
            description: $row['description'] ?? '',
            status:      CategoryStatus::from($row['status']),
            sortOrder:   (int) $row['sort_order'],
            createdAt:   new DateTimeImmutable($row['created_at']),
            updatedAt:   new DateTimeImmutable($row['updated_at'])
        );

        return Category::open($snapshot);
    }
}
