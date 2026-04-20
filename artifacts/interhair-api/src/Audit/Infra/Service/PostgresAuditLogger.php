<?php

declare(strict_types=1);

namespace Interhair\Audit\Infra\Service;

use Interhair\Audit\Application\AppService\CreateAuditLogAppService;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;

final class PostgresAuditLogger implements AuditLoggerInterface
{
    public function __construct(
        private readonly CreateAuditLogAppService $createAppService,
    ) {}

    public function log(
        string  $action,
        string  $resource,
        ?string $resourceId  = null,
        array   $meta        = [],
        ?string $userId      = null,
        ?string $userEmail   = null,
        ?string $userName    = null,
    ): void {
        try {
            $this->createAppService->execute(
                action:     $action,
                resource:   $resource,
                resourceId: $resourceId,
                meta:       $meta,
                userId:     $userId,
                userEmail:  $userEmail,
                userName:   $userName,
            );
        } catch (\Throwable) {
        }
    }
}
