<?php

declare(strict_types=1);

namespace Interhair\Auth\Domain\Entity;

use Interhair\Auth\Domain\ValueObject\CredentialAccessStatus;
use Interhair\Auth\Domain\ValueObject\HashedPassword;
use Interhair\Auth\Domain\ValueObject\Role;
use Interhair\Auth\Domain\ValueObject\UserStatus;
use Interhair\Auth\Domain\ValueObject\FullName;
use Interhair\Auth\Domain\ValueObject\Permission;
use Interhair\Auth\Domain\Event\UserCreatedEvent;
use Interhair\Shared\Domain\ValueObject\Email;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DateTimeImmutable;

final class User
{
    /** @var UserCreatedEvent[] */
    private array $domainEvents = [];

    /** @var Permission[] */
    private array $permissions;

    private function __construct(
        private readonly Uuid                  $id,
        private Email                          $email,
        private FullName                       $fullName,
        private HashedPassword                 $password,
        private Role                           $role,
        private UserStatus                     $status,
        private CredentialAccessStatus         $credentialAccessStatus,
        private readonly DateTimeImmutable     $createdAt,
        private DateTimeImmutable              $updatedAt,
        array                                  $permissions = []
    ) {
        $this->permissions = $permissions;
    }

    public static function create(
        Email          $email,
        FullName       $fullName,
        HashedPassword $password,
        Role           $role
    ): self {
        $now  = new DateTimeImmutable();
        $user = new self(
            id:                     Uuid::generate(),
            email:                  $email,
            fullName:               $fullName,
            password:               $password,
            role:                   $role,
            status:                 UserStatus::active(),
            credentialAccessStatus: CredentialAccessStatus::enabled(),
            createdAt:              $now,
            updatedAt:              $now,
            permissions:            $role->defaultPermissions()
        );

        $user->domainEvents[] = new UserCreatedEvent($user->id, $email, $role, $now);

        return $user;
    }

    public static function open(UserSnapshot $snapshot): self
    {
        return new self(
            id:                     $snapshot->id,
            email:                  $snapshot->email,
            fullName:               $snapshot->fullName,
            password:               $snapshot->password,
            role:                   $snapshot->role,
            status:                 $snapshot->status,
            credentialAccessStatus: $snapshot->credentialAccessStatus,
            createdAt:              $snapshot->createdAt,
            updatedAt:              $snapshot->updatedAt,
            permissions:            $snapshot->permissions
        );
    }

    public function changeEmail(Email $email): void
    {
        $this->email     = $email;
        $this->updatedAt = new DateTimeImmutable();
    }

    public function changePassword(HashedPassword $password): void
    {
        $this->password  = $password;
        $this->updatedAt = new DateTimeImmutable();
    }

    public function changeName(FullName $fullName): void
    {
        $this->fullName  = $fullName;
        $this->updatedAt = new DateTimeImmutable();
    }

    public function assignRole(Role $role): void
    {
        $this->role        = $role;
        $this->permissions = $role->defaultPermissions();
        $this->updatedAt   = new DateTimeImmutable();
    }

    public function grantPermission(Permission $permission): void
    {
        foreach ($this->permissions as $existing) {
            if ($existing->equals($permission)) {
                return;
            }
        }

        $this->permissions[] = $permission;
        $this->updatedAt     = new DateTimeImmutable();
    }

    public function revokePermission(Permission $permission): void
    {
        $this->permissions = array_values(
            array_filter($this->permissions, fn (Permission $p) => !$p->equals($permission))
        );
        $this->updatedAt   = new DateTimeImmutable();
    }

    public function hasPermission(Permission $permission): bool
    {
        foreach ($this->permissions as $p) {
            if ($p->equals($permission)) {
                return true;
            }
        }

        return false;
    }

    public function deactivate(): void
    {
        $this->status    = UserStatus::inactive();
        $this->updatedAt = new DateTimeImmutable();
    }

    public function activate(): void
    {
        $this->status    = UserStatus::active();
        $this->updatedAt = new DateTimeImmutable();
    }

    public function enableCredentials(): void
    {
        $this->credentialAccessStatus = CredentialAccessStatus::enabled();
        $this->updatedAt              = new DateTimeImmutable();
    }

    public function disableCredentials(): void
    {
        $this->credentialAccessStatus = CredentialAccessStatus::disabled();
        $this->updatedAt              = new DateTimeImmutable();
    }

    public function pullDomainEvents(): array
    {
        $events            = $this->domainEvents;
        $this->domainEvents = [];

        return $events;
    }

    public function id(): Uuid                      { return $this->id; }
    public function email(): Email                  { return $this->email; }
    public function fullName(): FullName             { return $this->fullName; }
    public function password(): HashedPassword       { return $this->password; }
    public function role(): Role                     { return $this->role; }
    public function status(): UserStatus             { return $this->status; }
    public function credentialAccessStatus(): CredentialAccessStatus { return $this->credentialAccessStatus; }
    public function permissions(): array             { return $this->permissions; }
    public function createdAt(): DateTimeImmutable   { return $this->createdAt; }
    public function updatedAt(): DateTimeImmutable   { return $this->updatedAt; }
    public function isActive(): bool                 { return $this->status->isActive(); }
    public function hasCredentialsEnabled(): bool    { return $this->credentialAccessStatus->isEnabled(); }
}
