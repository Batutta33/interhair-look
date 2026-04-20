<?php

declare(strict_types=1);

namespace Interhair\Auth\Domain\ValueObject;

use InvalidArgumentException;

final class HashedPassword
{
    private function __construct(
        private readonly string $hash
    ) {}

    public static function fromHash(string $hash): self
    {
        if (trim($hash) === '') {
            throw new InvalidArgumentException('Hash de senha não pode ser vazio.');
        }

        return new self($hash);
    }

    public function verify(string $plaintext): bool
    {
        return password_verify($plaintext, $this->hash);
    }

    public function hash(): string
    {
        return $this->hash;
    }
}
