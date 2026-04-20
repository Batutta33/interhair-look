<?php

declare(strict_types=1);

namespace Interhair\Auth\Infra\Repository;

use Interhair\Auth\Domain\Contract\UserRepositoryInterface;
use Interhair\Auth\Domain\Entity\User;
use Interhair\Auth\Domain\Entity\UserSnapshot;
use Interhair\Auth\Domain\ValueObject\CredentialAccessStatus;
use Interhair\Auth\Domain\ValueObject\FullName;
use Interhair\Auth\Domain\ValueObject\HashedPassword;
use Interhair\Auth\Domain\ValueObject\Permission;
use Interhair\Auth\Domain\ValueObject\Role;
use Interhair\Auth\Domain\ValueObject\UserStatus;
use Interhair\Shared\Domain\ValueObject\Email;
use Interhair\Shared\Domain\ValueObject\Uuid;
use PDO;
use DateTimeImmutable;

final class PostgresUserRepository implements UserRepositoryInterface
{
    public function __construct(
        private readonly PDO $pdo
    ) {}

    public function findById(Uuid $id): ?User
    {
        $stmt = $this->pdo->prepare(
            'SELECT u.*, array_agg(up.permission) FILTER (WHERE up.permission IS NOT NULL) as permissions
             FROM users u
             LEFT JOIN user_permissions up ON up.user_id = u.uuid
             WHERE u.uuid = :uuid
             GROUP BY u.id'
        );
        $stmt->execute(['uuid' => $id->value()]);

        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row ? $this->hydrate($row) : null;
    }

    public function findByEmail(Email $email): ?User
    {
        $stmt = $this->pdo->prepare(
            'SELECT u.*, array_agg(up.permission) FILTER (WHERE up.permission IS NOT NULL) as permissions
             FROM users u
             LEFT JOIN user_permissions up ON up.user_id = u.uuid
             WHERE u.email = :email
             GROUP BY u.id'
        );
        $stmt->execute(['email' => $email->value()]);

        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row ? $this->hydrate($row) : null;
    }

    public function save(User $user): void
    {
        $this->pdo->beginTransaction();

        try {
            $stmt = $this->pdo->prepare(
                'INSERT INTO users (uuid, email, full_name, password_hash, role, status, credential_access_status, created_at, updated_at)
                 VALUES (:uuid, :email, :full_name, :password_hash, :role, :status, :credential_access_status, :created_at, :updated_at)
                 ON CONFLICT (uuid) DO UPDATE SET
                     email                   = EXCLUDED.email,
                     full_name               = EXCLUDED.full_name,
                     password_hash           = EXCLUDED.password_hash,
                     role                    = EXCLUDED.role,
                     status                  = EXCLUDED.status,
                     credential_access_status = EXCLUDED.credential_access_status,
                     updated_at              = EXCLUDED.updated_at'
            );

            $stmt->execute([
                'uuid'                    => $user->id()->value(),
                'email'                   => $user->email()->value(),
                'full_name'               => $user->fullName()->value(),
                'password_hash'           => $user->password()->hash(),
                'role'                    => $user->role()->value(),
                'status'                  => $user->status()->value(),
                'credential_access_status' => $user->credentialAccessStatus()->value,
                'created_at'              => $user->createdAt()->format('Y-m-d H:i:s'),
                'updated_at'              => $user->updatedAt()->format('Y-m-d H:i:s'),
            ]);

            $del = $this->pdo->prepare('DELETE FROM user_permissions WHERE user_id = :uuid');
            $del->execute(['uuid' => $user->id()->value()]);

            $ins = $this->pdo->prepare(
                'INSERT INTO user_permissions (user_id, permission) VALUES (:user_id, :permission)'
            );

            foreach ($user->permissions() as $permission) {
                $ins->execute([
                    'user_id'    => $user->id()->value(),
                    'permission' => $permission->value(),
                ]);
            }

            $this->pdo->commit();
        } catch (\Throwable $e) {
            $this->pdo->rollBack();
            throw $e;
        }
    }

    public function delete(Uuid $id): void
    {
        $stmt = $this->pdo->prepare('DELETE FROM users WHERE uuid = :uuid');
        $stmt->execute(['uuid' => $id->value()]);
    }

    public function findAll(int $limit = 50, int $offset = 0): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT u.*, array_agg(up.permission) FILTER (WHERE up.permission IS NOT NULL) as permissions
             FROM users u
             LEFT JOIN user_permissions up ON up.user_id = u.uuid
             GROUP BY u.id
             ORDER BY u.created_at DESC
             LIMIT :limit OFFSET :offset'
        );
        $stmt->bindValue('limit', $limit, PDO::PARAM_INT);
        $stmt->bindValue('offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        return array_map(
            fn ($row) => $this->hydrate($row),
            $stmt->fetchAll(PDO::FETCH_ASSOC)
        );
    }

    public function count(): int
    {
        $stmt = $this->pdo->query('SELECT COUNT(*) FROM users');

        return (int) $stmt->fetchColumn();
    }

    private function hydrate(array $row): User
    {
        $rawPermissions = $row['permissions'] ?? null;

        if (is_string($rawPermissions)) {
            $raw = trim($rawPermissions, '{}');
            $permissions = $raw === '' ? [] : array_filter(
                array_map(fn ($p) => Permission::from(trim($p)), explode(',', $raw)),
                fn ($p) => $p !== null
            );
        } else {
            $permissions = [];
        }

        $snapshot = new UserSnapshot(
            id:                     Uuid::from($row['uuid']),
            email:                  Email::from($row['email']),
            fullName:               FullName::from($row['full_name']),
            password:               HashedPassword::fromHash($row['password_hash']),
            role:                   Role::from($row['role']),
            status:                 UserStatus::from($row['status']),
            credentialAccessStatus: CredentialAccessStatus::from($row['credential_access_status'] ?? 'ENABLED'),
            createdAt:              new DateTimeImmutable($row['created_at']),
            updatedAt:              new DateTimeImmutable($row['updated_at']),
            permissions:            array_values($permissions)
        );

        return User::open($snapshot);
    }
}
