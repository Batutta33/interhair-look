<?php

declare(strict_types=1);

namespace Interhair\Catalog\Infra\Repository;

use Interhair\Catalog\Domain\Aggregate\Product;
use Interhair\Catalog\Domain\Aggregate\ProductSnapshot;
use Interhair\Catalog\Domain\Contract\ProductRepositoryInterface;
use Interhair\Catalog\Domain\ValueObject\ProductCategory;
use Interhair\Catalog\Domain\ValueObject\ProductStatus;
use Interhair\Shared\Domain\ValueObject\Money;
use Interhair\Shared\Domain\ValueObject\NonEmptyString;
use Interhair\Shared\Domain\ValueObject\Uuid;
use PDO;
use DateTimeImmutable;

final class PostgresProductRepository implements ProductRepositoryInterface
{
    public function __construct(
        private readonly PDO $pdo
    ) {}

    public function findById(Uuid $id): ?Product
    {
        $stmt = $this->pdo->prepare('SELECT * FROM products WHERE uuid = :uuid');
        $stmt->execute(['uuid' => $id->value()]);

        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row ? $this->hydrate($row) : null;
    }

    public function findBySlug(string $slug): ?Product
    {
        $stmt = $this->pdo->prepare('SELECT * FROM products WHERE slug = :slug');
        $stmt->execute(['slug' => $slug]);

        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row ? $this->hydrate($row) : null;
    }

    public function slugExists(string $slug, ?string $excludeId = null): bool
    {
        $sql    = 'SELECT COUNT(*) FROM products WHERE slug = :slug';
        $params = ['slug' => $slug];

        if ($excludeId !== null) {
            $sql            .= ' AND uuid != :uuid';
            $params['uuid']  = $excludeId;
        }

        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);

        return (int) $stmt->fetchColumn() > 0;
    }

    /**
     * Generates a unique slug by appending a counter when the base slug already exists.
     */
    public function uniqueSlug(string $base, ?string $excludeId = null): string
    {
        $slug = $base;
        $i    = 2;

        while ($this->slugExists($slug, $excludeId)) {
            $slug = $base . '-' . $i++;
        }

        return $slug;
    }

    public function save(Product $product): void
    {
        $stmt = $this->pdo->prepare(
            'INSERT INTO products (uuid, slug, name, description, price_cents, original_price_cents, category, status, stock, images, created_at, updated_at)
             VALUES (:uuid, :slug, :name, :description, :price_cents, :original_price_cents, :category, :status, :stock, :images, :created_at, :updated_at)
             ON CONFLICT (uuid) DO UPDATE SET
                 slug                  = EXCLUDED.slug,
                 name                  = EXCLUDED.name,
                 description           = EXCLUDED.description,
                 price_cents           = EXCLUDED.price_cents,
                 original_price_cents  = EXCLUDED.original_price_cents,
                 category              = EXCLUDED.category,
                 status                = EXCLUDED.status,
                 stock                 = EXCLUDED.stock,
                 images                = EXCLUDED.images,
                 updated_at            = EXCLUDED.updated_at'
        );

        $stmt->execute([
            'uuid'                 => $product->id()->value(),
            'slug'                 => $product->slug(),
            'name'                 => $product->name()->value(),
            'description'          => $product->description(),
            'price_cents'          => $product->price()->amountInCents(),
            'original_price_cents' => $product->originalPrice()?->amountInCents(),
            'category'             => $product->category()->value(),
            'status'               => $product->status()->value(),
            'stock'                => $product->stock(),
            'images'               => json_encode($product->images()),
            'created_at'           => $product->createdAt()->format('Y-m-d H:i:s'),
            'updated_at'           => $product->updatedAt()->format('Y-m-d H:i:s'),
        ]);
    }

    public function delete(Uuid $id): void
    {
        $stmt = $this->pdo->prepare('DELETE FROM products WHERE uuid = :uuid');
        $stmt->execute(['uuid' => $id->value()]);
    }

    public function findAll(?ProductCategory $category = null, bool $onlyActive = false, int $limit = 100, int $offset = 0): array
    {
        $conditions = [];
        $params     = [];

        if ($category !== null) {
            $conditions[] = 'category = :category';
            $params['category'] = $category->value();
        }

        if ($onlyActive) {
            $conditions[] = "status = 'active'";
        }

        $where = $conditions ? 'WHERE ' . implode(' AND ', $conditions) : '';
        $sql   = "SELECT * FROM products {$where} ORDER BY created_at DESC LIMIT :limit OFFSET :offset";

        $stmt = $this->pdo->prepare($sql);
        foreach ($params as $key => $val) {
            $stmt->bindValue($key, $val);
        }
        $stmt->bindValue('limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue('offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        return array_map(fn ($row) => $this->hydrate($row), $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    public function count(?ProductCategory $category = null, bool $onlyActive = false): int
    {
        $conditions = [];
        $params     = [];

        if ($category !== null) {
            $conditions[] = 'category = :category';
            $params['category'] = $category->value();
        }

        if ($onlyActive) {
            $conditions[] = "status = 'active'";
        }

        $where = $conditions ? 'WHERE ' . implode(' AND ', $conditions) : '';
        $stmt  = $this->pdo->prepare("SELECT COUNT(*) FROM products {$where}");
        $stmt->execute($params);

        return (int) $stmt->fetchColumn();
    }

    public function findLowStock(int $threshold = 5): array
    {
        $stmt = $this->pdo->prepare(
            "SELECT * FROM products WHERE stock <= :threshold AND status = 'active' ORDER BY stock ASC"
        );
        $stmt->bindValue('threshold', $threshold, PDO::PARAM_INT);
        $stmt->execute();

        return array_map(fn ($row) => $this->hydrate($row), $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    private function hydrate(array $row): Product
    {
        $snapshot = new ProductSnapshot(
            id:            Uuid::from($row['uuid']),
            slug:          $row['slug'],
            name:          NonEmptyString::from($row['name']),
            description:   $row['description'],
            price:         Money::from((int) $row['price_cents']),
            originalPrice: $row['original_price_cents'] !== null
                           ? Money::from((int) $row['original_price_cents'])
                           : null,
            category:      ProductCategory::from($row['category']),
            status:        ProductStatus::from($row['status']),
            stock:         (int) $row['stock'],
            createdAt:     new DateTimeImmutable($row['created_at']),
            updatedAt:     new DateTimeImmutable($row['updated_at']),
            images:        json_decode($row['images'] ?? '[]', true) ?? []
        );

        return Product::open($snapshot);
    }
}
