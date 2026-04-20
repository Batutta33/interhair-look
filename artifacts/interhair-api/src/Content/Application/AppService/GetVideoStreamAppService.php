<?php

declare(strict_types=1);

namespace Interhair\Content\Application\AppService;

use Interhair\Content\Domain\Contract\VideoRepositoryInterface;
use Interhair\Shared\Domain\Exception\NotFoundException;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DomainException;

final class GetVideoStreamAppService
{
    public function __construct(
        private readonly VideoRepositoryInterface $repository,
    ) {}

    /**
     * Returns the embed URL for a video.
     * For exclusive videos, the caller must hold the videos:exclusive permission.
     *
     * @param string   $videoId  UUID of the video
     * @param bool     $hasExclusivePermission  resolved from the JWT by the controller
     * @return array{embedUrl: string, youtubeId: string, title: string}
     * @throws NotFoundException  if video does not exist or is inactive
     * @throws DomainException    if video is exclusive and user lacks permission
     */
    public function execute(string $videoId, bool $hasExclusivePermission): array
    {
        $uuid  = Uuid::from($videoId);
        $video = $this->repository->findById($uuid);

        if ($video === null || !$video->status()->isActive()) {
            throw NotFoundException::for('Vídeo', $videoId);
        }

        if ($video->isExclusive() && !$hasExclusivePermission) {
            throw new DomainException('Este vídeo é exclusivo. Faça login com uma conta autorizada para assistir.');
        }

        return [
            'embedUrl'  => $video->youtubeId()->embedUrl(),
            'youtubeId' => $video->youtubeId()->value(),
            'title'     => $video->title()->value(),
        ];
    }
}
