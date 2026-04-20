<?php

declare(strict_types=1);

namespace Interhair\Category\Application\AppService;

use Interhair\Category\Application\DTO\CategoryOutput;
use Interhair\Category\Domain\Contract\CategoryRepositoryInterface;

final class ListCategoriesAppService
{
    public function __construct(
        private readonly CategoryRepositoryInterface $repository
    ) {}

    /** @return CategoryOutput[] */
    public function execute(bool $onlyActive = false): array
    {
        return array_map(
            static fn ($category) => CategoryOutput::fromAggregate($category),
            $this->repository->findAll($onlyActive)
        );
    }
}
