<?php

declare(strict_types=1);

namespace Interhair\Audit\Application\AppService;

use Interhair\Audit\Application\DTO\AuditLogOutput;
use Interhair\Audit\Domain\Contract\AuditLogRepositoryInterface;
use Interhair\Audit\Domain\ValueObject\AuditAction;
use Interhair\Audit\Domain\ValueObject\AuditResource;

final class ListAuditLogsAppService
{
    public function __construct(
        private readonly AuditLogRepositoryInterface $repository,
    ) {}

    /**
     * @return array{data: AuditLogOutput[], total: int}
     */
    public function execute(
        ?string $action   = null,
        ?string $resource = null,
        ?string $userId   = null,
        int     $limit    = 50,
        int     $offset   = 0,
    ): array {
        $actionEnum   = $action   ? AuditAction::from($action)     : null;
        $resourceEnum = $resource ? AuditResource::from($resource) : null;

        $logs  = $this->repository->findAll($actionEnum, $resourceEnum, $userId, $limit, $offset);
        $total = $this->repository->count($actionEnum, $resourceEnum, $userId);

        return [
            'data'  => array_map(AuditLogOutput::fromAggregate(...), $logs),
            'total' => $total,
        ];
    }
}
