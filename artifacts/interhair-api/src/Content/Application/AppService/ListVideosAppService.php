<?php

declare(strict_types=1);

namespace Interhair\Content\Application\AppService;

use Interhair\Content\Application\DTO\VideoOutput;
use Interhair\Content\Domain\Contract\VideoRepositoryInterface;

final class ListVideosAppService
{
    public function __construct(
        private readonly VideoRepositoryInterface $repository,
    ) {}

    /** @return VideoOutput[] */
    public function execute(bool $onlyActive = false): array
    {
        $videos = $this->repository->findAll($onlyActive);

        return array_map(VideoOutput::fromAggregate(...), $videos);
    }
}
