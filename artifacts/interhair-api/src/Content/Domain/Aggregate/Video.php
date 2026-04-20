<?php

declare(strict_types=1);

namespace Interhair\Content\Domain\Aggregate;

use Interhair\Content\Domain\ValueObject\VideoAccessLevel;
use Interhair\Content\Domain\ValueObject\VideoStatus;
use Interhair\Content\Domain\ValueObject\YoutubeId;
use Interhair\Shared\Domain\ValueObject\NonEmptyString;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DateTimeImmutable;

final class Video
{
    private function __construct(
        private readonly Uuid              $id,
        private NonEmptyString             $title,
        private YoutubeId                  $youtubeId,
        private string                     $description,
        private VideoStatus                $status,
        private VideoAccessLevel           $accessLevel,
        private int                        $sortOrder,
        private readonly DateTimeImmutable $createdAt,
        private DateTimeImmutable          $updatedAt,
    ) {}

    public static function create(
        NonEmptyString   $title,
        YoutubeId        $youtubeId,
        string           $description,
        VideoAccessLevel $accessLevel,
        int              $sortOrder,
        DateTimeImmutable $now,
    ): self {
        return new self(
            id:          Uuid::generate(),
            title:       $title,
            youtubeId:   $youtubeId,
            description: $description,
            status:      VideoStatus::Active,
            accessLevel: $accessLevel,
            sortOrder:   $sortOrder,
            createdAt:   $now,
            updatedAt:   $now,
        );
    }

    public static function open(VideoSnapshot $snapshot): self
    {
        return new self(
            id:          $snapshot->id,
            title:       $snapshot->title,
            youtubeId:   $snapshot->youtubeId,
            description: $snapshot->description,
            status:      $snapshot->status,
            accessLevel: $snapshot->accessLevel,
            sortOrder:   $snapshot->sortOrder,
            createdAt:   $snapshot->createdAt,
            updatedAt:   $snapshot->updatedAt,
        );
    }

    public function update(
        NonEmptyString   $title,
        YoutubeId        $youtubeId,
        string           $description,
        VideoAccessLevel $accessLevel,
        int              $sortOrder,
        DateTimeImmutable $now,
    ): void {
        $this->title       = $title;
        $this->youtubeId   = $youtubeId;
        $this->description = $description;
        $this->accessLevel = $accessLevel;
        $this->sortOrder   = $sortOrder;
        $this->updatedAt   = $now;
    }

    public function changeAccessLevel(VideoAccessLevel $level, DateTimeImmutable $now): void
    {
        $this->accessLevel = $level;
        $this->updatedAt   = $now;
    }

    public function activate(DateTimeImmutable $now): void
    {
        $this->status    = VideoStatus::Active;
        $this->updatedAt = $now;
    }

    public function deactivate(DateTimeImmutable $now): void
    {
        $this->status    = VideoStatus::Inactive;
        $this->updatedAt = $now;
    }

    public function isExclusive(): bool { return $this->accessLevel->isExclusive(); }

    /** @return Uuid              */ public function id(): Uuid              { return $this->id; }
    /** @return NonEmptyString    */ public function title(): NonEmptyString  { return $this->title; }
    /** @return YoutubeId         */ public function youtubeId(): YoutubeId   { return $this->youtubeId; }
    /** @return string            */ public function description(): string    { return $this->description; }
    /** @return VideoStatus       */ public function status(): VideoStatus    { return $this->status; }
    /** @return VideoAccessLevel  */ public function accessLevel(): VideoAccessLevel { return $this->accessLevel; }
    /** @return int               */ public function sortOrder(): int         { return $this->sortOrder; }
    /** @return DateTimeImmutable */ public function createdAt(): DateTimeImmutable  { return $this->createdAt; }
    /** @return DateTimeImmutable */ public function updatedAt(): DateTimeImmutable  { return $this->updatedAt; }
}
