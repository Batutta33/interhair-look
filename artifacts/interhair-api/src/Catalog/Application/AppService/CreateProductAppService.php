<?php

declare(strict_types=1);

namespace Interhair\Catalog\Application\AppService;

use Interhair\Catalog\Application\DTO\CreateProductInput;
use Interhair\Catalog\Application\DTO\ProductOutput;
use Interhair\Catalog\Domain\Aggregate\Product;
use Interhair\Catalog\Domain\Contract\ProductRepositoryInterface;
use Interhair\Catalog\Domain\ValueObject\ProductCategory;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;
use Interhair\Shared\Domain\ValueObject\Money;
use Interhair\Shared\Domain\ValueObject\NonEmptyString;

final class CreateProductAppService
{
    public function __construct(
        private readonly ProductRepositoryInterface $productRepository,
        private readonly AuditLoggerInterface       $auditLogger,
    ) {}

    public function execute(CreateProductInput $input, ?string $userId = null, ?string $userEmail = null, ?string $userName = null): ProductOutput
    {
        $baseSlug = Product::slugify($input->name);
        $slug     = $this->productRepository->uniqueSlug($baseSlug);

        $product = Product::create(
            name:          NonEmptyString::from($input->name),
            description:   $input->description,
            price:         Money::fromDecimal($input->price),
            originalPrice: $input->originalPrice !== null ? Money::fromDecimal($input->originalPrice) : null,
            category:      ProductCategory::from($input->category),
            stock:         $input->stock,
            images:        $input->images,
            slug:          $slug
        );

        $this->productRepository->save($product);

        $this->auditLogger->log(
            action:     'created',
            resource:   'product',
            resourceId: $product->id()->value(),
            meta:       ['name' => $input->name, 'price' => $input->price],
            userId:     $userId,
            userEmail:  $userEmail,
            userName:   $userName,
        );

        return ProductOutput::fromAggregate($product);
    }
}
