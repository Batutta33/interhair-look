<?php

declare(strict_types=1);

namespace Interhair\Content\Application\DTO;

use Interhair\Content\Domain\Aggregate\Video;

final class VideoOutput
{
    public function __construct(
        public readonly string  $id,
        public readonly string  $title,
        public readonly string  $youtubeId,
        public readonly ?string $embedUrl,
        public readonly string  $thumbUrl,
        public readonly string  $description,
        public readonly string  $status,
        public readonly string  $statusLabel,
        public readonly string  $accessLevel,
        public readonly string  $accessLevelLabel,
        public readonly bool    $locked,
        public readonly int     $sortOrder,
        public readonly string  $createdAt,
        public readonly string  $updatedAt,
    ) {}

    /** Full output for admin or authorized user. */
    public static function fromAggregate(Video $video): self
    {
        return new self(
            id:               $video->id()->value(),
            title:            $video->title()->value(),
            youtubeId:        $video->youtubeId()->value(),
            embedUrl:         $video->youtubeId()->embedUrl(),
            thumbUrl:         $video->youtubeId()->thumbUrl(),
            description:      $video->description(),
            status:           $video->status()->value,
            statusLabel:      $video->status()->label(),
            accessLevel:      $video->accessLevel()->value,
            accessLevelLabel: $video->accessLevel()->label(),
            locked:           false,
            sortOrder:        $video->sortOrder(),
            createdAt:        $video->createdAt()->format('c'),
            updatedAt:        $video->updatedAt()->format('c'),
        );
    }

    /**
     * Public output — exclusive videos without authorization have
     * embedUrl masked and locked = true.
     */
    public static function fromAggregatePublic(Video $video, bool $authorized): self
    {
        $locked   = $video->isExclusive() && !$authorized;
        $embedUrl = $locked ? null : $video->youtubeId()->embedUrl();

        return new self(
            id:               $video->id()->value(),
            title:            $video->title()->value(),
            youtubeId:        $locked ? '' : $video->youtubeId()->value(),
            embedUrl:         $embedUrl,
            thumbUrl:         $video->youtubeId()->thumbUrl(),
            description:      $video->description(),
            status:           $video->status()->value,
            statusLabel:      $video->status()->label(),
            accessLevel:      $video->accessLevel()->value,
            accessLevelLabel: $video->accessLevel()->label(),
            locked:           $locked,
            sortOrder:        $video->sortOrder(),
            createdAt:        $video->createdAt()->format('c'),
            updatedAt:        $video->updatedAt()->format('c'),
        );
    }
}
