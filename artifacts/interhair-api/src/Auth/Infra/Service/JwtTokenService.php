<?php

declare(strict_types=1);

namespace Interhair\Auth\Infra\Service;

use Interhair\Auth\Domain\Contract\TokenServiceInterface;
use Interhair\Auth\Domain\Entity\User;
use DateTimeImmutable;
use Lcobucci\JWT\Configuration;
use Lcobucci\JWT\Signer\Hmac\Sha256;
use Lcobucci\JWT\Signer\Key\InMemory;
use Lcobucci\JWT\Token\Plain;

final class JwtTokenService implements TokenServiceInterface
{
    private Configuration $config;

    public function __construct(string $secret)
    {
        $this->config = Configuration::forSymmetricSigner(
            new Sha256(),
            InMemory::plainText($secret)
        );
    }

    public function issue(User $user): string
    {
        $now    = new DateTimeImmutable();
        $expire = $now->modify('+8 hours');

        $token = $this->config->builder()
            ->issuedAt($now)
            ->expiresAt($expire)
            ->relatedTo($user->id()->value())
            ->withClaim('email',    $user->email()->value())
            ->withClaim('fullName', $user->fullName()->value())
            ->withClaim('role',     $user->role()->value())
            ->withClaim('permissions', array_map(fn ($p) => $p->value(), $user->permissions()))
            ->getToken($this->config->signer(), $this->config->signingKey());

        return $token->toString();
    }

    public function parse(string $token): array
    {
        try {
            /** @var Plain $parsed */
            $parsed = $this->config->parser()->parse($token);

            $clock = new class implements \Psr\Clock\ClockInterface {
                public function now(): \DateTimeImmutable {
                    return new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
                }
            };

            $this->config->validator()->assert(
                $parsed,
                new \Lcobucci\JWT\Validation\Constraint\SignedWith(
                    $this->config->signer(),
                    $this->config->signingKey()
                ),
                new \Lcobucci\JWT\Validation\Constraint\LooseValidAt($clock)
            );

            return [
                'sub'         => $parsed->claims()->get('sub'),
                'email'       => $parsed->claims()->get('email'),
                'fullName'    => $parsed->claims()->get('fullName'),
                'role'        => $parsed->claims()->get('role'),
                'permissions' => $parsed->claims()->get('permissions', []),
            ];
        } catch (\Throwable $e) {
            throw new \InvalidArgumentException('Token inválido ou expirado.');
        }
    }
}
