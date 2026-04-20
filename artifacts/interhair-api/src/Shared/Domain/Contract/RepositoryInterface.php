<?php

declare(strict_types=1);

namespace Interhair\Shared\Domain\Contract;

use Interhair\Shared\Domain\ValueObject\Uuid;

interface RepositoryInterface
{
    public function findById(Uuid $id): mixed;
    public function save(mixed $entity): void;
    public function delete(Uuid $id): void;
}
