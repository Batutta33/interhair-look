<?php

declare(strict_types=1);

namespace Interhair\Auth\Domain\Contract;

use Interhair\Auth\Domain\Entity\User;

interface TokenServiceInterface
{
    public function issue(User $user): string;
    public function parse(string $token): array;
}
