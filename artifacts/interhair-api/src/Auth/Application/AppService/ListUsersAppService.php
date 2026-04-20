<?php

declare(strict_types=1);

namespace Interhair\Auth\Application\AppService;

use Interhair\Auth\Application\DTO\UserOutput;
use Interhair\Auth\Domain\Contract\UserRepositoryInterface;

final class ListUsersAppService
{
    public function __construct(
        private readonly UserRepositoryInterface $userRepository
    ) {}

    /** @return array{data: UserOutput[], total: int} */
    public function execute(int $limit = 50, int $offset = 0): array
    {
        $users = $this->userRepository->findAll($limit, $offset);
        $total = $this->userRepository->count();

        return [
            'data'  => array_map(fn ($u) => UserOutput::fromEntity($u), $users),
            'total' => $total,
        ];
    }
}
