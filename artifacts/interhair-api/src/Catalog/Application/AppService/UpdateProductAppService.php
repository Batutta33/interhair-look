<?php

declare(strict_types=1);

namespace Interhair\Catalog\Application\AppService;

use Interhair\Catalog\Application\DTO\UpdateProductInput;
use Interhair\Catalog\Application\DTO\ProductOutput;
use Interhair\Catalog\Domain\Contract\ProductRepositoryInterface;
use Interhair\Catalog\Domain\ValueObject\ProductCategory;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;
use Interhair\Shared\Domain\Exception\NotFoundException;
use Interhair\Shared\Domain\ValueObject\Money;
use Interhair\Shared\Domain\ValueObject\NonEmptyString;
use Interhair\Shared\Domain\ValueObject\Uuid;

final class UpdateProductAppService
{
    public function __construct(
        private readonly ProductRepositoryInterface $productRepository,
        private readonly AuditLoggerInterface       $auditLogger,
    ) {}

    public function execute(string $id, UpdateProductInput $input, ?string $userId = null, ?string $userEmail = null, ?string $userName = null): ProductOutput
    {
        $uuid    = Uuid::from($id);
        $product = $this->productRepository->findById($uuid);

        if ($product === null) {
            throw NotFoundException::for('Produto', $id);
        }

        $product->update(
            name:          NonEmptyString::from($input->name),
            description:   $input->description,
            price:         Money::fromDecimal($input->price),
            originalPrice: $input->originalPrice !== null ? Money::fromDecimal($input->originalPrice) : null,
            category:      ProductCategory::from($input->category),
            stock:         $input->stock,
            images:        $input->images
        );

        if ($input->active !== null) {
            $input->active ? $product->activate() : $product->deactivate();
        }

        $this->productRepository->save($product);

        $action = $input->active !== null
            ? ($input->active ? 'activated' : 'deactivated')
            : 'updated';

        $this->auditLogger->log(
            action:     $action,
            resource:   'product',
            resourceId: $id,
            meta:       ['name' => $product->name()->value()],
            userId:     $userId,
            userEmail:  $userEmail,
            userName:   $userName,
        );

        return ProductOutput::fromAggregate($product);
    }
}
