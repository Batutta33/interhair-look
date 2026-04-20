<?php

declare(strict_types=1);

namespace Interhair\Audit\Application\AppService;

use Interhair\Audit\Domain\Aggregate\AuditLog;
use Interhair\Audit\Domain\Contract\AuditLogRepositoryInterface;
use Interhair\Audit\Domain\ValueObject\AuditAction;
use Interhair\Audit\Domain\ValueObject\AuditResource;
use DateTimeImmutable;

final class CreateAuditLogAppService
{
    public function __construct(
        private readonly AuditLogRepositoryInterface $repository,
    ) {}

    public function execute(
        string  $action,
        string  $resource,
        ?string $resourceId  = null,
        array   $meta        = [],
        ?string $userId      = null,
        ?string $userEmail   = null,
        ?string $userName    = null,
    ): void {
        $log = AuditLog::record(
            action:     AuditAction::from($action),
            resource:   AuditResource::from($resource),
            resourceId: $resourceId,
            userId:     $userId,
            userEmail:  $userEmail,
            userName:   $userName,
            meta:       $meta,
            createdAt:  new DateTimeImmutable(),
        );

        $this->repository->save($log);
    }
}
