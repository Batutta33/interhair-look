<?php

declare(strict_types=1);

namespace Interhair\Auth\Application\AppService;

use Interhair\Auth\Application\DTO\UserOutput;
use Interhair\Auth\Domain\Contract\UserRepositoryInterface;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;
use Interhair\Shared\Domain\Exception\NotFoundException;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DomainException;
use InvalidArgumentException;

final class DeactivateUserAppService
{
    public function __construct(
        private readonly UserRepositoryInterface $userRepository,
        private readonly AuditLoggerInterface    $auditLogger
    ) {}

    public function execute(
        string  $userId,
        ?string $actorId,
        ?string $actorEmail,
        ?string $actorName,
    ): UserOutput {
        $uuid = Uuid::from($userId);
        $user = $this->userRepository->findById($uuid);

        if ($user === null) {
            throw NotFoundException::for('Usuário', $userId);
        }

        // Policy: cannot deactivate a super_admin account
        if ($user->role()->isSuperAdmin()) {
            throw new DomainException('A conta Super Administrador não pode ser desativada.');
        }

        // Policy: cannot deactivate yourself
        if ($userId === $actorId) {
            throw new DomainException('Você não pode desativar a sua própria conta.');
        }

        $user->deactivate();
        $this->userRepository->save($user);

        $this->auditLogger->log(
            action:     'user.deactivated',
            resource:   'User',
            resourceId: $userId,
            meta:       ['email' => $user->email()->value()],
            userId:     $actorId,
            userEmail:  $actorEmail,
            userName:   $actorName,
        );

        return UserOutput::fromEntity($user);
    }
}
