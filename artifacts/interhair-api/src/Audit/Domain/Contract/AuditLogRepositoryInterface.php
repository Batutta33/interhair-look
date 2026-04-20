<?php

declare(strict_types=1);

namespace Interhair\Audit\Domain\Contract;

use Interhair\Audit\Domain\Aggregate\AuditLog;
use Interhair\Audit\Domain\ValueObject\AuditAction;
use Interhair\Audit\Domain\ValueObject\AuditResource;

interface AuditLogRepositoryInterface
{
    public function save(AuditLog $log): void;

    /**
     * @return AuditLog[]
     */
    public function findAll(
        ?AuditAction   $action   = null,
        ?AuditResource $resource = null,
        ?string        $userId   = null,
        int            $limit    = 50,
        int            $offset   = 0,
    ): array;

    public function count(
        ?AuditAction   $action   = null,
        ?AuditResource $resource = null,
        ?string        $userId   = null,
    ): int;
}
