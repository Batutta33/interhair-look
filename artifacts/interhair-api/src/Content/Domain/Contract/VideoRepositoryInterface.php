<?php

declare(strict_types=1);

namespace Interhair\Content\Domain\Contract;

use Interhair\Content\Domain\Aggregate\Video;
use Interhair\Shared\Domain\ValueObject\Uuid;

interface VideoRepositoryInterface
{
    public function save(Video $video): void;
    public function findById(Uuid $id): ?Video;
    public function delete(Uuid $id): void;

    /** @return Video[] */
    public function findAll(bool $onlyActive = false): array;
}
