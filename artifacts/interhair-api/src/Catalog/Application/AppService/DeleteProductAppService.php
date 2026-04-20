<?php

declare(strict_types=1);

namespace Interhair\Catalog\Application\AppService;

use Interhair\Catalog\Domain\Contract\ProductRepositoryInterface;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;
use Interhair\Shared\Domain\Exception\NotFoundException;
use Interhair\Shared\Domain\ValueObject\Uuid;
use InvalidArgumentException;

final class DeleteProductAppService
{
    public function __construct(
        private readonly ProductRepositoryInterface $productRepository,
        private readonly AuditLoggerInterface       $auditLogger
    ) {}

    public function execute(
        string  $productId,
        ?string $actorId,
        ?string $actorEmail,
        ?string $actorName,
    ): void {
        $uuid    = Uuid::from($productId);
        $product = $this->productRepository->findById($uuid);

        if ($product === null) {
            throw NotFoundException::for('Produto', $productId);
        }

        $productName = $product->name()->value();

        $this->productRepository->delete($uuid);

        $this->auditLogger->log(
            action:     'product.deleted',
            resource:   'Product',
            resourceId: $productId,
            meta:       ['name' => $productName],
            userId:     $actorId,
            userEmail:  $actorEmail,
            userName:   $actorName,
        );
    }
}
