<?php

declare(strict_types=1);

namespace Interhair\Auth\Application\AppService;

use Interhair\Auth\Application\DTO\UserOutput;
use Interhair\Auth\Domain\Contract\UserRepositoryInterface;
use Interhair\Auth\Domain\ValueObject\Permission;
use Interhair\Auth\Domain\ValueObject\Role;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;
use Interhair\Shared\Domain\Exception\NotFoundException;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DomainException;

final class GrantUserPermissionAppService
{
    /**
     * Permissions that can be individually granted or revoked by admins,
     * independently of the user's role.  Role changes reset these,
     * so the UI must make that clear.
     */
    private const GRANTABLE = [
        Permission::VIDEOS_EXCLUSIVE,
        Permission::VIDEOS_MANAGE,
    ];

    public function __construct(
        private readonly UserRepositoryInterface $repository,
        private readonly AuditLoggerInterface    $auditLogger,
    ) {}

    /**
     * @param string $targetUserId  UUID of the user whose permission changes
     * @param string $permission    Must be a value from GRANTABLE whitelist
     * @param bool   $grant         true = add permission, false = remove permission
     * @param string $actorId       UUID of the actor making the change
     * @param string $actorRole     Role string of the actor
     * @param string|null $actorEmail
     * @param string|null $actorName
     */
    public function execute(
        string  $targetUserId,
        string  $permission,
        bool    $grant,
        string  $actorId,
        string  $actorRole,
        ?string $actorEmail,
        ?string $actorName,
    ): UserOutput {
        // ── Policy 1: only super_admin and admin can grant/revoke ─────────────
        if (!in_array($actorRole, [Role::SUPER_ADMIN, Role::ADMIN], true)) {
            throw new DomainException('Apenas Super Admin ou Admin podem gerenciar permissões individuais.');
        }

        // ── Policy 2: only whitelisted permissions may be toggled ─────────────
        if (!in_array($permission, self::GRANTABLE, true)) {
            throw new DomainException("A permissão \"{$permission}\" não pode ser alterada individualmente.");
        }

        // ── Policy 3: cannot modify own permissions ───────────────────────────
        if ($targetUserId === $actorId) {
            throw new DomainException('Você não pode alterar as suas próprias permissões.');
        }

        $uuid   = Uuid::from($targetUserId);
        $target = $this->repository->findById($uuid);

        if ($target === null) {
            throw NotFoundException::for('Usuário', $targetUserId);
        }

        // ── Policy 4: super_admin permissions are immutable ───────────────────
        if ($target->role()->value() === Role::SUPER_ADMIN) {
            throw new DomainException('As permissões do Super Admin não podem ser alteradas individualmente.');
        }

        // ── Apply the change via domain methods ───────────────────────────────
        $perm = Permission::from($permission);

        if ($grant) {
            $target->grantPermission($perm);
        } else {
            $target->revokePermission($perm);
        }

        $this->repository->save($target);

        $this->auditLogger->log(
            action:     $grant ? 'permission_granted' : 'permission_revoked',
            resource:   'user',
            resourceId: $targetUserId,
            meta:       [
                'permission'  => $permission,
                'targetEmail' => $target->email()->value(),
                'action'      => $grant ? 'concedido' : 'revogado',
            ],
            userId:     $actorId,
            userEmail:  $actorEmail,
            userName:   $actorName,
        );

        return UserOutput::fromEntity($target);
    }

    /** Returns all individually grantable permissions (for the frontend). */
    public static function grantable(): array
    {
        return self::GRANTABLE;
    }
}
