<?php

declare(strict_types=1);

namespace Interhair\Content\Application\AppService;

use Interhair\Content\Application\DTO\VideoOutput;
use Interhair\Content\Domain\Aggregate\Video;
use Interhair\Content\Domain\Contract\VideoRepositoryInterface;
use Interhair\Content\Domain\ValueObject\VideoAccessLevel;
use Interhair\Content\Domain\ValueObject\YoutubeId;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;
use Interhair\Shared\Domain\ValueObject\NonEmptyString;
use DateTimeImmutable;

final class CreateVideoAppService
{
    public function __construct(
        private readonly VideoRepositoryInterface $repository,
        private readonly AuditLoggerInterface     $auditLogger,
    ) {}

    public function execute(
        string  $title,
        string  $youtubeId,
        string  $description,
        string  $accessLevel,
        int     $sortOrder,
        ?string $userId,
        ?string $userEmail,
        ?string $userName,
    ): VideoOutput {
        $video = Video::create(
            title:       NonEmptyString::from($title),
            youtubeId:   YoutubeId::from($youtubeId),
            description: $description,
            accessLevel: VideoAccessLevel::from($accessLevel),
            sortOrder:   $sortOrder,
            now:         new DateTimeImmutable(),
        );

        $this->repository->save($video);

        $this->auditLogger->log(
            action:     'created',
            resource:   'video',
            resourceId: $video->id()->value(),
            meta:       ['title' => $title, 'youtubeId' => $youtubeId, 'accessLevel' => $accessLevel],
            userId:     $userId,
            userEmail:  $userEmail,
            userName:   $userName,
        );

        return VideoOutput::fromAggregate($video);
    }
}
