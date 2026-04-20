<?php

declare(strict_types=1);

namespace Interhair\Audit\Infra\Repository;

use Interhair\Audit\Domain\Aggregate\AuditLog;
use Interhair\Audit\Domain\Aggregate\AuditLogSnapshot;
use Interhair\Audit\Domain\Contract\AuditLogRepositoryInterface;
use Interhair\Audit\Domain\ValueObject\AuditAction;
use Interhair\Audit\Domain\ValueObject\AuditResource;
use Interhair\Shared\Domain\ValueObject\Uuid;
use PDO;
use DateTimeImmutable;

final class PostgresAuditLogRepository implements AuditLogRepositoryInterface
{
    public function __construct(
        private readonly PDO $pdo,
    ) {}

    public function save(AuditLog $log): void
    {
        $stmt = $this->pdo->prepare(
            'INSERT INTO audit_logs
                (uuid, action, resource, resource_id, user_id, user_email, user_name, meta, created_at)
             VALUES
                (:uuid, :action, :resource, :resource_id, :user_id, :user_email, :user_name, :meta, :created_at)'
        );

        $stmt->execute([
            'uuid'        => $log->id()->value(),
            'action'      => $log->action()->value,
            'resource'    => $log->resource()->value,
            'resource_id' => $log->resourceId(),
            'user_id'     => $log->userId(),
            'user_email'  => $log->userEmail(),
            'user_name'   => $log->userName(),
            'meta'        => json_encode($log->meta()),
            'created_at'  => $log->createdAt()->format('Y-m-d H:i:s'),
        ]);
    }

    public function findAll(
        ?AuditAction   $action   = null,
        ?AuditResource $resource = null,
        ?string        $userId   = null,
        int            $limit    = 50,
        int            $offset   = 0,
    ): array {
        [$where, $params] = $this->buildWhere($action, $resource, $userId);

        $sql  = "SELECT * FROM audit_logs {$where} ORDER BY created_at DESC LIMIT :limit OFFSET :offset";
        $stmt = $this->pdo->prepare($sql);

        foreach ($params as $key => $val) {
            $stmt->bindValue($key, $val);
        }
        $stmt->bindValue('limit',  $limit,  PDO::PARAM_INT);
        $stmt->bindValue('offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        return array_map(fn ($row) => $this->hydrate($row), $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    public function count(
        ?AuditAction   $action   = null,
        ?AuditResource $resource = null,
        ?string        $userId   = null,
    ): int {
        [$where, $params] = $this->buildWhere($action, $resource, $userId);
        $stmt = $this->pdo->prepare("SELECT COUNT(*) FROM audit_logs {$where}");
        $stmt->execute($params);

        return (int) $stmt->fetchColumn();
    }

    private function buildWhere(?AuditAction $action, ?AuditResource $resource, ?string $userId): array
    {
        $conditions = [];
        $params     = [];

        if ($action !== null) {
            $conditions[]    = 'action = :action';
            $params['action'] = $action->value;
        }

        if ($resource !== null) {
            $conditions[]      = 'resource = :resource';
            $params['resource'] = $resource->value;
        }

        if ($userId !== null) {
            $conditions[]     = 'user_id = :user_id';
            $params['user_id'] = $userId;
        }

        $where = $conditions ? 'WHERE ' . implode(' AND ', $conditions) : '';

        return [$where, $params];
    }

    private function hydrate(array $row): AuditLog
    {
        return AuditLog::open(new AuditLogSnapshot(
            id:         Uuid::from($row['uuid']),
            action:     AuditAction::from($row['action']),
            resource:   AuditResource::from($row['resource']),
            resourceId: $row['resource_id'] ?? null,
            userId:     $row['user_id'] ?? null,
            userEmail:  $row['user_email'] ?? null,
            userName:   $row['user_name'] ?? null,
            meta:       json_decode($row['meta'] ?? '{}', true) ?? [],
            createdAt:  new DateTimeImmutable($row['created_at']),
        ));
    }
}
