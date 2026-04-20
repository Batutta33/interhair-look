<?php

declare(strict_types=1);

namespace Interhair\Content\Application\AppService;

use Interhair\Content\Application\DTO\VideoOutput;
use Interhair\Content\Domain\Contract\VideoRepositoryInterface;
use Interhair\Content\Domain\ValueObject\VideoAccessLevel;
use Interhair\Content\Domain\ValueObject\YoutubeId;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;
use Interhair\Shared\Domain\ValueObject\NonEmptyString;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DateTimeImmutable;
use RuntimeException;

final class UpdateVideoAppService
{
    public function __construct(
        private readonly VideoRepositoryInterface $repository,
        private readonly AuditLoggerInterface     $auditLogger,
    ) {}

    public function execute(
        string  $id,
        array   $fields,
        ?string $userId,
        ?string $userEmail,
        ?string $userName,
    ): VideoOutput {
        $video = $this->repository->findById(Uuid::from($id));

        if ($video === null) {
            throw new RuntimeException('Vídeo não encontrado.', 404);
        }

        $now = new DateTimeImmutable();

        if (isset($fields['active'])) {
            $fields['active'] ? $video->activate($now) : $video->deactivate($now);
        } else {
            $video->update(
                title:       NonEmptyString::from($fields['title']      ?? $video->title()->value()),
                youtubeId:   YoutubeId::from($fields['youtubeId']       ?? $video->youtubeId()->value()),
                description: $fields['description']                     ?? $video->description(),
                accessLevel: VideoAccessLevel::from($fields['accessLevel'] ?? $video->accessLevel()->value),
                sortOrder:   (int) ($fields['sortOrder']               ?? $video->sortOrder()),
                now:         $now,
            );
        }

        $this->repository->save($video);

        $this->auditLogger->log(
            action:     'updated',
            resource:   'video',
            resourceId: $id,
            meta:       array_intersect_key($fields, array_flip(['title', 'youtubeId', 'active', 'accessLevel'])),
            userId:     $userId,
            userEmail:  $userEmail,
            userName:   $userName,
        );

        return VideoOutput::fromAggregate($video);
    }
}
