<?php

declare(strict_types=1);

namespace Interhair\Category\Application\DTO;

final class CreateCategoryInput
{
    public function __construct(
        public readonly string  $name,
        public readonly ?string $slug,
        public readonly string  $description,
        public readonly int     $sortOrder,
        public readonly ?string $userId    = null,
        public readonly ?string $userEmail = null,
        public readonly ?string $userName  = null
    ) {}
}
