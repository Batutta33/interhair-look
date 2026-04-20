<?php

declare(strict_types=1);

namespace Interhair\Shared\Application\Contract;

interface AuditLoggerInterface
{
    public function log(
        string  $action,
        string  $resource,
        ?string $resourceId  = null,
        array   $meta        = [],
        ?string $userId      = null,
        ?string $userEmail   = null,
        ?string $userName    = null,
    ): void;
}
