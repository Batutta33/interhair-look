<?php

declare(strict_types=1);

namespace Interhair\Catalog\Domain\Aggregate;

use Interhair\Catalog\Domain\ValueObject\ProductCategory;
use Interhair\Catalog\Domain\ValueObject\ProductStatus;
use Interhair\Shared\Domain\ValueObject\Money;
use Interhair\Shared\Domain\ValueObject\NonEmptyString;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DateTimeImmutable;

final class Product
{
    /** @var string[] */
    private array $images;

    private function __construct(
        private readonly Uuid              $id,
        private readonly string            $slug,
        private NonEmptyString             $name,
        private string                     $description,
        private Money                      $price,
        private ?Money                     $originalPrice,
        private ProductCategory            $category,
        private ProductStatus              $status,
        private int                        $stock,
        private readonly DateTimeImmutable $createdAt,
        private DateTimeImmutable          $updatedAt,
        array                              $images = []
    ) {
        $this->images = $images;
    }

    public static function create(
        NonEmptyString   $name,
        string           $description,
        Money            $price,
        ?Money           $originalPrice,
        ProductCategory  $category,
        int              $stock,
        array            $images = [],
        ?string          $slug   = null
    ): self {
        $now = new DateTimeImmutable();

        return new self(
            id:            Uuid::generate(),
            slug:          $slug ?? self::slugify($name->value()),
            name:          $name,
            description:   $description,
            price:         $price,
            originalPrice: $originalPrice,
            category:      $category,
            status:        ProductStatus::active(),
            stock:         max(0, $stock),
            createdAt:     $now,
            updatedAt:     $now,
            images:        $images
        );
    }

    public static function open(ProductSnapshot $snapshot): self
    {
        return new self(
            id:            $snapshot->id,
            slug:          $snapshot->slug,
            name:          $snapshot->name,
            description:   $snapshot->description,
            price:         $snapshot->price,
            originalPrice: $snapshot->originalPrice,
            category:      $snapshot->category,
            status:        $snapshot->status,
            stock:         $snapshot->stock,
            createdAt:     $snapshot->createdAt,
            updatedAt:     $snapshot->updatedAt,
            images:        $snapshot->images
        );
    }

    /**
     * Generates a URL-safe slug from a product name.
     * Handles Portuguese characters (accents) correctly.
     */
    public static function slugify(string $text): string
    {
        $map = [
            'á'=>'a','à'=>'a','ã'=>'a','â'=>'a','ä'=>'a',
            'é'=>'e','è'=>'e','ê'=>'e','ë'=>'e',
            'í'=>'i','ì'=>'i','î'=>'i','ï'=>'i',
            'ó'=>'o','ò'=>'o','õ'=>'o','ô'=>'o','ö'=>'o',
            'ú'=>'u','ù'=>'u','û'=>'u','ü'=>'u',
            'ç'=>'c','ñ'=>'n',
            'Á'=>'a','À'=>'a','Ã'=>'a','Â'=>'a','Ä'=>'a',
            'É'=>'e','È'=>'e','Ê'=>'e','Ë'=>'e',
            'Í'=>'i','Ì'=>'i','Î'=>'i','Ï'=>'i',
            'Ó'=>'o','Ò'=>'o','Õ'=>'o','Ô'=>'o','Ö'=>'o',
            'Ú'=>'u','Ù'=>'u','Û'=>'u','Ü'=>'u',
            'Ç'=>'c','Ñ'=>'n',
        ];

        $text = strtr($text, $map);
        $text = strtolower($text);
        $text = preg_replace('/[^a-z0-9]+/', '-', $text) ?? $text;
        $text = trim($text, '-');

        return $text !== '' ? $text : 'produto';
    }

    public function update(
        NonEmptyString  $name,
        string          $description,
        Money           $price,
        ?Money          $originalPrice,
        ProductCategory $category,
        int             $stock,
        array           $images
    ): void {
        $this->name          = $name;
        $this->description   = $description;
        $this->price         = $price;
        $this->originalPrice = $originalPrice;
        $this->category      = $category;
        $this->stock         = max(0, $stock);
        $this->images        = $images;
        $this->updatedAt     = new DateTimeImmutable();
    }

    public function adjustStock(int $delta): void
    {
        $newStock = $this->stock + $delta;
        if ($newStock < 0) {
            throw new \DomainException("Estoque insuficiente para o produto '{$this->name->value()}'.");
        }

        $this->stock     = $newStock;
        $this->updatedAt = new DateTimeImmutable();
    }

    public function activate(): void   { $this->status = ProductStatus::active();   $this->updatedAt = new DateTimeImmutable(); }
    public function deactivate(): void { $this->status = ProductStatus::inactive(); $this->updatedAt = new DateTimeImmutable(); }

    /** Getters */
    public function id(): Uuid                    { return $this->id; }
    public function slug(): string                { return $this->slug; }
    public function name(): NonEmptyString        { return $this->name; }
    public function description(): string         { return $this->description; }
    public function price(): Money                { return $this->price; }
    public function originalPrice(): ?Money       { return $this->originalPrice; }
    public function category(): ProductCategory   { return $this->category; }
    public function status(): ProductStatus       { return $this->status; }
    public function stock(): int                  { return $this->stock; }
    public function images(): array               { return $this->images; }
    public function createdAt(): DateTimeImmutable { return $this->createdAt; }
    public function updatedAt(): DateTimeImmutable { return $this->updatedAt; }
    public function isActive(): bool              { return $this->status->isActive(); }
    public function isLowStock(int $threshold = 5): bool { return $this->stock <= $threshold && $this->stock > 0; }
    public function isOutOfStock(): bool          { return $this->stock === 0; }
}
