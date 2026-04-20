<?php

declare(strict_types=1);

namespace Interhair\Auth\Application\AppService;

use Interhair\Auth\Application\DTO\UserOutput;
use Interhair\Auth\Domain\Contract\UserRepositoryInterface;
use Interhair\Auth\Domain\ValueObject\FullName;
use Interhair\Auth\Domain\ValueObject\HashedPassword;
use Interhair\Auth\Domain\ValueObject\Role;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;
use Interhair\Shared\Domain\Exception\NotFoundException;
use Interhair\Shared\Domain\ValueObject\Email;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DomainException;
use InvalidArgumentException;

final class UpdateUserAppService
{
    public function __construct(
        private readonly UserRepositoryInterface $userRepository,
        private readonly AuditLoggerInterface    $auditLogger
    ) {}

    public function execute(
        string  $userId,
        ?string $fullName,
        ?string $email,
        ?string $password,
        ?string $role,
        string  $actorId,
        string  $actorEmail,
        ?string $actorName,
        string  $actorRole,
    ): UserOutput {
        $uuid = Uuid::from($userId);
        $user = $this->userRepository->findById($uuid);

        if ($user === null) {
            throw NotFoundException::for('Usuário', $userId);
        }

        // --- Security policies ---

        // Policy 1: Super-admin account can only be edited by another super_admin
        if ($user->role()->isSuperAdmin() && $actorRole !== Role::SUPER_ADMIN) {
            throw new DomainException('Apenas um Super Administrador pode editar outro Super Administrador.');
        }

        // Policy 2: Cannot assign or remove the super_admin role
        if ($role !== null && $role === Role::SUPER_ADMIN) {
            throw new DomainException('O perfil Super Administrador não pode ser atribuído manualmente.');
        }

        // Policy 3: A user cannot demote a super_admin to a lower role
        if ($user->role()->isSuperAdmin() && $role !== null && $role !== Role::SUPER_ADMIN) {
            throw new DomainException('Não é possível rebaixar um Super Administrador para outro perfil.');
        }

        // Policy 4: A user cannot change their own role (prevents privilege escalation)
        if ($userId === $actorId && $role !== null && $role !== $user->role()->value()) {
            throw new DomainException('Você não pode alterar o seu próprio perfil de acesso.');
        }

        // --- Apply allowed mutations ---

        $changes = [];

        if ($fullName !== null && trim($fullName) !== '') {
            $user->changeName(FullName::from($fullName));
            $changes[] = 'nome';
        }

        if ($email !== null && trim($email) !== '') {
            $newEmail = Email::from($email);

            // Email uniqueness check (skip if unchanged)
            if ($newEmail->value() !== $user->email()->value()) {
                $existing = $this->userRepository->findByEmail($newEmail);
                if ($existing !== null) {
                    throw new InvalidArgumentException('Este e-mail já está em uso por outro usuário.');
                }
                $user->changeEmail($newEmail);
                $changes[] = 'email';
            }
        }

        if ($password !== null && trim($password) !== '') {
            if (strlen($password) < 6) {
                throw new InvalidArgumentException('A senha deve ter no mínimo 6 caracteres.');
            }
            $user->changePassword(HashedPassword::fromHash(password_hash($password, PASSWORD_BCRYPT)));
            $changes[] = 'senha';
        }

        if ($role !== null && $role !== $user->role()->value()) {
            $user->assignRole(Role::from($role));
            $changes[] = 'perfil';
        }

        $this->userRepository->save($user);

        $this->auditLogger->log(
            action:     'user.updated',
            resource:   'User',
            resourceId: $userId,
            meta:       ['changes' => $changes, 'targetEmail' => $user->email()->value()],
            userId:     $actorId,
            userEmail:  $actorEmail,
            userName:   $actorName,
        );

        return UserOutput::fromEntity($user);
    }
}
