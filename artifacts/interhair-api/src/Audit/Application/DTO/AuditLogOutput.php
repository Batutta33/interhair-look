<?php

declare(strict_types=1);

namespace Interhair\Audit\Application\DTO;

use Interhair\Audit\Domain\Aggregate\AuditLog;

final class AuditLogOutput
{
    public function __construct(
        public readonly string  $id,
        public readonly string  $action,
        public readonly string  $actionLabel,
        public readonly string  $resource,
        public readonly string  $resourceLabel,
        public readonly ?string $resourceId,
        public readonly ?string $userId,
        public readonly ?string $userEmail,
        public readonly ?string $userName,
        public readonly array   $meta,
        public readonly string  $createdAt,
    ) {}

    public static function fromAggregate(AuditLog $log): self
    {
        return new self(
            id:            $log->id()->value(),
            action:        $log->action()->value,
            actionLabel:   $log->action()->label(),
            resource:      $log->resource()->value,
            resourceLabel: $log->resource()->label(),
            resourceId:    $log->resourceId(),
            userId:        $log->userId(),
            userEmail:     $log->userEmail(),
            userName:      $log->userName(),
            meta:          $log->meta(),
            createdAt:     $log->createdAt()->format('c'),
        );
    }
}
