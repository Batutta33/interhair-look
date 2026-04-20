<?php

declare(strict_types=1);

namespace Interhair\Audit\Domain\Aggregate;

use Interhair\Audit\Domain\ValueObject\AuditAction;
use Interhair\Audit\Domain\ValueObject\AuditResource;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DateTimeImmutable;

final class AuditLogSnapshot
{
    public function __construct(
        public readonly Uuid              $id,
        public readonly AuditAction       $action,
        public readonly AuditResource     $resource,
        public readonly ?string           $resourceId,
        public readonly ?string           $userId,
        public readonly ?string           $userEmail,
        public readonly ?string           $userName,
        public readonly array             $meta,
        public readonly DateTimeImmutable $createdAt,
    ) {}
}
