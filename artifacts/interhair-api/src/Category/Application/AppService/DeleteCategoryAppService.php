<?php

declare(strict_types=1);

namespace Interhair\Category\Application\AppService;

use Interhair\Category\Domain\Contract\CategoryRepositoryInterface;
use Interhair\Shared\Domain\Exception\NotFoundException;
use Interhair\Shared\Domain\ValueObject\Uuid;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;
use Interhair\Audit\Domain\ValueObject\AuditAction;
use Interhair\Audit\Domain\ValueObject\AuditResource;

final class DeleteCategoryAppService
{
    public function __construct(
        private readonly CategoryRepositoryInterface $repository,
        private readonly AuditLoggerInterface        $auditLogger
    ) {}

    public function execute(
        string  $id,
        ?string $userId    = null,
        ?string $userEmail = null,
        ?string $userName  = null
    ): void {
        $uuid     = Uuid::from($id);
        $category = $this->repository->findById($uuid);

        if ($category === null) {
            throw new NotFoundException("Categoria '{$id}' não encontrada.");
        }

        $this->repository->delete($uuid);

        $this->auditLogger->log(
            action:     AuditAction::Deleted->value,
            resource:   AuditResource::Category->value,
            resourceId: $id,
            meta:       ['name' => $category->name()->value(), 'slug' => $category->slug()->value()],
            userId:     $userId,
            userEmail:  $userEmail,
            userName:   $userName
        );
    }
}
