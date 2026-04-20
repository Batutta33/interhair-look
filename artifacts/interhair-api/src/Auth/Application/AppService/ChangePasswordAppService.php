<?php

declare(strict_types=1);

namespace Interhair\Auth\Application\AppService;

use Interhair\Auth\Domain\Contract\UserRepositoryInterface;
use Interhair\Auth\Domain\ValueObject\HashedPassword;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;
use Interhair\Shared\Domain\Exception\NotFoundException;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DomainException;
use InvalidArgumentException;

final class ChangePasswordAppService
{
    public function __construct(
        private readonly UserRepositoryInterface $userRepository,
        private readonly AuditLoggerInterface    $auditLogger
    ) {}

    public function execute(
        string $userId,
        string $currentPassword,
        string $newPassword,
        string $confirmPassword,
        string $actorId,
        string $actorEmail,
        ?string $actorName,
    ): void {
        // 1. Fetch user
        $uuid = Uuid::from($userId);
        $user = $this->userRepository->findById($uuid);
        if ($user === null) {
            throw NotFoundException::for('Usuário', $userId);
        }

        // 2. Can only change own password via this endpoint
        if ($userId !== $actorId) {
            throw new DomainException('Você só pode alterar a sua própria senha por este endpoint.');
        }

        // 3. Verify current password
        if (!$user->password()->verify($currentPassword)) {
            throw new DomainException('Senha atual incorreta. Verifique e tente novamente.');
        }

        // 4. Confirm passwords match
        if ($newPassword !== $confirmPassword) {
            throw new InvalidArgumentException('A nova senha e a confirmação não coincidem.');
        }

        // 5. Enforce strength policy
        $this->enforceStrengthPolicy($newPassword);

        // 6. Prevent reuse of current password
        if ($user->password()->verify($newPassword)) {
            throw new DomainException('A nova senha não pode ser igual à senha atual.');
        }

        // 7. Hash and persist
        $hashed = HashedPassword::fromHash(password_hash($newPassword, PASSWORD_BCRYPT, ['cost' => 12]));
        $user->changePassword($hashed);
        $this->userRepository->save($user);

        // 8. Audit log
        $this->auditLogger->log(
            action:     'user.password_changed',
            resource:   'User',
            resourceId: $userId,
            meta:       ['method' => 'self-service'],
            userId:     $actorId,
            userEmail:  $actorEmail,
            userName:   $actorName,
        );
    }

    private function enforceStrengthPolicy(string $password): void
    {
        if (strlen($password) < 8) {
            throw new InvalidArgumentException('A nova senha deve ter no mínimo 8 caracteres.');
        }
        if (!preg_match('/[A-Z]/', $password)) {
            throw new InvalidArgumentException('A nova senha deve conter pelo menos uma letra maiúscula.');
        }
        if (!preg_match('/[0-9]/', $password)) {
            throw new InvalidArgumentException('A nova senha deve conter pelo menos um número.');
        }
    }
}
