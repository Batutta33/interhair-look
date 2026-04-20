<?php

declare(strict_types=1);

namespace Interhair\Category\Application\AppService;

use Interhair\Category\Application\DTO\CategoryOutput;
use Interhair\Category\Application\DTO\CreateCategoryInput;
use Interhair\Category\Domain\Aggregate\Category;
use Interhair\Category\Domain\Contract\CategoryRepositoryInterface;
use Interhair\Category\Domain\ValueObject\CategoryName;
use Interhair\Category\Domain\ValueObject\CategorySlug;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;
use Interhair\Audit\Domain\ValueObject\AuditAction;
use Interhair\Audit\Domain\ValueObject\AuditResource;
use DomainException;

final class CreateCategoryAppService
{
    public function __construct(
        private readonly CategoryRepositoryInterface $repository,
        private readonly AuditLoggerInterface        $auditLogger
    ) {}

    public function execute(CreateCategoryInput $input): CategoryOutput
    {
        $name = CategoryName::from($input->name);
        $slug = $input->slug !== null && trim($input->slug) !== ''
            ? CategorySlug::from($input->slug)
            : CategorySlug::generate($input->name);

        if ($this->repository->slugExists($slug)) {
            throw new DomainException("Já existe uma categoria com o slug '{$slug->value()}'.");
        }

        $category = Category::create(
            name:        $name,
            slug:        $slug,
            description: trim($input->description),
            sortOrder:   $input->sortOrder
        );

        $this->repository->save($category);

        $this->auditLogger->log(
            action:     AuditAction::Created->value,
            resource:   AuditResource::Category->value,
            resourceId: $category->id()->value(),
            meta:       ['name' => $name->value(), 'slug' => $slug->value()],
            userId:     $input->userId,
            userEmail:  $input->userEmail,
            userName:   $input->userName
        );

        return CategoryOutput::fromAggregate($category);
    }
}
