<?php

declare(strict_types=1);

namespace Interhair\Auth\Domain\Entity;

use Interhair\Auth\Domain\ValueObject\CredentialAccessStatus;
use Interhair\Auth\Domain\ValueObject\HashedPassword;
use Interhair\Auth\Domain\ValueObject\Role;
use Interhair\Auth\Domain\ValueObject\UserStatus;
use Interhair\Auth\Domain\ValueObject\FullName;
use Interhair\Auth\Domain\ValueObject\Permission;
use Interhair\Shared\Domain\ValueObject\Email;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DateTimeImmutable;

final class UserSnapshot
{
    /** @param Permission[] $permissions */
    public function __construct(
        public readonly Uuid                  $id,
        public readonly Email                 $email,
        public readonly FullName              $fullName,
        public readonly HashedPassword        $password,
        public readonly Role                  $role,
        public readonly UserStatus            $status,
        public readonly CredentialAccessStatus $credentialAccessStatus,
        public readonly DateTimeImmutable     $createdAt,
        public readonly DateTimeImmutable     $updatedAt,
        public readonly array                 $permissions = []
    ) {}
}
