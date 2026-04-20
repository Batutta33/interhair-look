<?php

declare(strict_types=1);

namespace Interhair\Content\Domain\Aggregate;

use Interhair\Content\Domain\ValueObject\VideoAccessLevel;
use Interhair\Content\Domain\ValueObject\VideoStatus;
use Interhair\Content\Domain\ValueObject\YoutubeId;
use Interhair\Shared\Domain\ValueObject\NonEmptyString;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DateTimeImmutable;

final class VideoSnapshot
{
    public function __construct(
        public readonly Uuid              $id,
        public readonly NonEmptyString    $title,
        public readonly YoutubeId         $youtubeId,
        public readonly string            $description,
        public readonly VideoStatus       $status,
        public readonly VideoAccessLevel  $accessLevel,
        public readonly int               $sortOrder,
        public readonly DateTimeImmutable $createdAt,
        public readonly DateTimeImmutable $updatedAt,
    ) {}
}
