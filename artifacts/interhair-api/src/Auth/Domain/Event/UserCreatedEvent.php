<?php

declare(strict_types=1);

namespace Interhair\Auth\Domain\Event;

use Interhair\Auth\Domain\ValueObject\Role;
use Interhair\Shared\Domain\ValueObject\Email;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DateTimeImmutable;

final class UserCreatedEvent
{
    public function __construct(
        public readonly Uuid              $userId,
        public readonly Email             $email,
        public readonly Role              $role,
        public readonly DateTimeImmutable $occurredAt
    ) {}
}
