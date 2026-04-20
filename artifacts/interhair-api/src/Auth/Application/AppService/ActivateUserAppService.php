<?php

declare(strict_types=1);

namespace Interhair\Auth\Application\AppService;

use Interhair\Auth\Application\DTO\UserOutput;
use Interhair\Auth\Domain\Contract\UserRepositoryInterface;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;
use Interhair\Shared\Domain\Exception\NotFoundException;
use Interhair\Shared\Domain\ValueObject\Uuid;
use InvalidArgumentException;

final class ActivateUserAppService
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

        $user->activate();
        $this->userRepository->save($user);

        $this->auditLogger->log(
            action:     'user.activated',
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
