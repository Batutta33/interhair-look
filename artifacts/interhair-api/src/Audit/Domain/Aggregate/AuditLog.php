<?php

declare(strict_types=1);

namespace Interhair\Audit\Domain\Aggregate;

use Interhair\Audit\Domain\ValueObject\AuditAction;
use Interhair\Audit\Domain\ValueObject\AuditResource;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DateTimeImmutable;

final class AuditLog
{
    private function __construct(
        private readonly Uuid              $id,
        private readonly AuditAction       $action,
        private readonly AuditResource     $resource,
        private readonly ?string           $resourceId,
        private readonly ?string           $userId,
        private readonly ?string           $userEmail,
        private readonly ?string           $userName,
        private readonly array             $meta,
        private readonly DateTimeImmutable $createdAt,
    ) {}

    public static function record(
        AuditAction   $action,
        AuditResource $resource,
        ?string       $resourceId,
        ?string       $userId,
        ?string       $userEmail,
        ?string       $userName,
        array         $meta,
        DateTimeImmutable $createdAt,
    ): self {
        return new self(
            id:         Uuid::generate(),
            action:     $action,
            resource:   $resource,
            resourceId: $resourceId,
            userId:     $userId,
            userEmail:  $userEmail,
            userName:   $userName,
            meta:       $meta,
            createdAt:  $createdAt,
        );
    }

    public static function open(AuditLogSnapshot $snapshot): self
    {
        return new self(
            id:         $snapshot->id,
            action:     $snapshot->action,
            resource:   $snapshot->resource,
            resourceId: $snapshot->resourceId,
            userId:     $snapshot->userId,
            userEmail:  $snapshot->userEmail,
            userName:   $snapshot->userName,
            meta:       $snapshot->meta,
            createdAt:  $snapshot->createdAt,
        );
    }

    /** @return Uuid              */ public function id(): Uuid              { return $this->id; }
    /** @return AuditAction       */ public function action(): AuditAction   { return $this->action; }
    /** @return AuditResource     */ public function resource(): AuditResource { return $this->resource; }
    /** @return ?string           */ public function resourceId(): ?string   { return $this->resourceId; }
    /** @return ?string           */ public function userId(): ?string       { return $this->userId; }
    /** @return ?string           */ public function userEmail(): ?string    { return $this->userEmail; }
    /** @return ?string           */ public function userName(): ?string     { return $this->userName; }
    /** @return array             */ public function meta(): array           { return $this->meta; }
    /** @return DateTimeImmutable */ public function createdAt(): DateTimeImmutable { return $this->createdAt; }
}
