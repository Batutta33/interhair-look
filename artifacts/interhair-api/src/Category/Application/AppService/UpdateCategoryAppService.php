<?php

declare(strict_types=1);

namespace Interhair\Category\Application\AppService;

use Interhair\Category\Application\DTO\CategoryOutput;
use Interhair\Category\Application\DTO\UpdateCategoryInput;
use Interhair\Category\Domain\Contract\CategoryRepositoryInterface;
use Interhair\Category\Domain\ValueObject\CategoryName;
use Interhair\Category\Domain\ValueObject\CategorySlug;
use Interhair\Shared\Domain\Exception\NotFoundException;
use Interhair\Shared\Domain\ValueObject\Uuid;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;
use Interhair\Audit\Domain\ValueObject\AuditAction;
use Interhair\Audit\Domain\ValueObject\AuditResource;
use DomainException;

final class UpdateCategoryAppService
{
    public function __construct(
        private readonly CategoryRepositoryInterface $repository,
        private readonly AuditLoggerInterface        $auditLogger
    ) {}

    public function execute(UpdateCategoryInput $input): CategoryOutput
    {
        $uuid     = Uuid::from($input->id);
        $category = $this->repository->findById($uuid);

        if ($category === null) {
            throw new NotFoundException("Categoria '{$input->id}' não encontrada.");
        }

        if ($input->active !== null) {
            $input->active ? $category->activate() : $category->deactivate();

            $this->auditLogger->log(
                action:     $input->active ? AuditAction::Activated->value : AuditAction::Deactivated->value,
                resource:   AuditResource::Category->value,
                resourceId: $category->id()->value(),
                userId:     $input->userId,
                userEmail:  $input->userEmail,
                userName:   $input->userName
            );
        } else {
            $name      = $input->name !== null ? CategoryName::from($input->name) : $category->name();
            $slugValue = $input->slug ?? $category->slug()->value();
            $newSlug   = CategorySlug::from($slugValue);

            if (!$newSlug->equals($category->slug()) && $this->repository->slugExists($newSlug, $uuid)) {
                throw new DomainException("Já existe uma categoria com o slug '{$newSlug->value()}'.");
            }

            $category->update(
                name:        $name,
                slug:        $newSlug,
                description: $input->description ?? $category->description(),
                sortOrder:   $input->sortOrder   ?? $category->sortOrder()
            );

            $this->auditLogger->log(
                action:     AuditAction::Updated->value,
                resource:   AuditResource::Category->value,
                resourceId: $category->id()->value(),
                meta:       ['name' => $name->value(), 'slug' => $newSlug->value()],
                userId:     $input->userId,
                userEmail:  $input->userEmail,
                userName:   $input->userName
            );
        }

        $this->repository->save($category);

        return CategoryOutput::fromAggregate($category);
    }
}
