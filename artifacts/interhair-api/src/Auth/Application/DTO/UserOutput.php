<?php

declare(strict_types=1);

namespace Interhair\Auth\Application\DTO;

use Interhair\Auth\Domain\Entity\User;

final class UserOutput
{
    public function __construct(
        public readonly string $id,
        public readonly string $email,
        public readonly string $fullName,
        public readonly string $role,
        public readonly string $roleLabel,
        public readonly string $status,
        public readonly string $credentialAccessStatus,
        public readonly array  $permissions,
        public readonly string $createdAt,
        public readonly string $updatedAt
    ) {}

    public static function fromEntity(User $user): self
    {
        return new self(
            id:                     $user->id()->value(),
            email:                  $user->email()->value(),
            fullName:               $user->fullName()->value(),
            role:                   $user->role()->value(),
            roleLabel:              $user->role()->label(),
            status:                 $user->status()->value(),
            credentialAccessStatus: $user->credentialAccessStatus()->value,
            permissions:            array_map(fn ($p) => $p->value(), $user->permissions()),
            createdAt:              $user->createdAt()->format('c'),
            updatedAt:              $user->updatedAt()->format('c')
        );
    }
}
