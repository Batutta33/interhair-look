<?php

declare(strict_types=1);

namespace Interhair\Auth\Domain\Contract;

use Interhair\Auth\Domain\Entity\User;
use Interhair\Shared\Domain\ValueObject\Email;
use Interhair\Shared\Domain\ValueObject\Uuid;

interface UserRepositoryInterface
{
    public function findById(Uuid $id): ?User;
    public function findByEmail(Email $email): ?User;
    public function save(User $user): void;
    public function delete(Uuid $id): void;

    /** @return User[] */
    public function findAll(int $limit = 50, int $offset = 0): array;

    public function count(): int;
}
