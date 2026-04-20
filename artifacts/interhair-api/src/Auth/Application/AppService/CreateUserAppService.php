<?php

declare(strict_types=1);

namespace Interhair\Auth\Application\AppService;

use Interhair\Auth\Application\DTO\CreateUserInput;
use Interhair\Auth\Application\DTO\UserOutput;
use Interhair\Auth\Domain\Contract\UserRepositoryInterface;
use Interhair\Auth\Domain\Entity\User;
use Interhair\Auth\Domain\ValueObject\FullName;
use Interhair\Auth\Domain\ValueObject\HashedPassword;
use Interhair\Auth\Domain\ValueObject\Role;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;
use Interhair\Shared\Domain\ValueObject\Email;
use DomainException;

final class CreateUserAppService
{
    public function __construct(
        private readonly UserRepositoryInterface $userRepository,
        private readonly AuditLoggerInterface    $auditLogger,
    ) {}

    public function execute(CreateUserInput $input, ?string $creatorId = null, ?string $creatorEmail = null, ?string $creatorName = null): UserOutput
    {
        $email = Email::from($input->email);

        $existing = $this->userRepository->findByEmail($email);
        if ($existing !== null) {
            throw new DomainException("E-mail {$email->value()} já está em uso.");
        }

        $hash     = password_hash($input->password, PASSWORD_BCRYPT, ['cost' => 12]);
        $user     = User::create(
            email:    $email,
            fullName: FullName::from($input->fullName),
            password: HashedPassword::fromHash($hash),
            role:     Role::from($input->role)
        );

        $this->userRepository->save($user);

        $this->auditLogger->log(
            action:     'created',
            resource:   'user',
            resourceId: $user->id()->value(),
            meta:       ['email' => $input->email, 'role' => $input->role],
            userId:     $creatorId,
            userEmail:  $creatorEmail,
            userName:   $creatorName,
        );

        return UserOutput::fromEntity($user);
    }
}
