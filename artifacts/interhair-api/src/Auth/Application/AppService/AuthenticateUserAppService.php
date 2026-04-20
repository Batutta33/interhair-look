<?php

declare(strict_types=1);

namespace Interhair\Auth\Application\AppService;

use Interhair\Auth\Application\DTO\AuthenticateInput;
use Interhair\Auth\Application\DTO\AuthTokenOutput;
use Interhair\Auth\Domain\Contract\UserRepositoryInterface;
use Interhair\Auth\Domain\Contract\TokenServiceInterface;
use Interhair\Auth\Domain\Exception\RateLimitException;
use Interhair\Auth\Infra\Service\LoginRateLimiterService;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;
use Interhair\Shared\Domain\Exception\UnauthorizedException;
use Interhair\Shared\Domain\ValueObject\Email;

final class AuthenticateUserAppService
{
    public function __construct(
        private readonly UserRepositoryInterface  $userRepository,
        private readonly TokenServiceInterface    $tokenService,
        private readonly AuditLoggerInterface     $auditLogger,
        private readonly LoginRateLimiterService  $rateLimiter,
    ) {}

    /**
     * @throws UnauthorizedException on bad credentials, blocked IP, or locked account
     * @throws RateLimitException   when the IP has exceeded the login attempt threshold
     */
    public function execute(AuthenticateInput $input, string $clientIp): AuthTokenOutput
    {
        // 1. ── Rate-limit check (before touching the DB for the user) ───────────
        if ($this->rateLimiter->isBlocked($clientIp)) {
            $retryAfter = $this->rateLimiter->retryAfterSeconds($clientIp);
            throw new RateLimitException($retryAfter);
        }

        // 2. ── Credential validation ─────────────────────────────────────────────
        $email = Email::from($input->email);
        $user  = $this->userRepository->findByEmail($email);

        $credentialsOk = $user !== null
            && $user->isActive()
            && $user->hasCredentialsEnabled()
            && $user->password()->verify($input->password);

        if (!$credentialsOk) {
            // Record failure and possibly escalate
            $nowBlocked = $this->rateLimiter->recordFailure($clientIp, $input->email);

            // Audit failed attempt (user may be null — log email only)
            $this->auditLogger->log(
                action:     'login_failed',
                resource:   'auth',
                resourceId: null,
                meta:       [
                    'email'      => $input->email,
                    'ip'         => $clientIp,
                    'reason'     => $user === null ? 'user_not_found' : (!$user->isActive() ? 'account_inactive' : (!$user->hasCredentialsEnabled() ? 'credentials_disabled' : 'wrong_password')),
                    'now_blocked'=> $nowBlocked,
                ],
                userId:     $user?->id()->value(),
                userEmail:  $input->email,
                userName:   $user?->fullName()->value(),
            );

            // Hard-lock the account after extreme abuse
            if ($user !== null && $this->rateLimiter->shouldLockAccount($clientIp)) {
                $user->deactivate();
                $this->userRepository->save($user);

                $this->auditLogger->log(
                    action:     'account_locked',
                    resource:   'User',
                    resourceId: $user->id()->value(),
                    meta:       ['reason' => 'brute_force', 'ip' => $clientIp],
                    userId:     $user->id()->value(),
                    userEmail:  $user->email()->value(),
                    userName:   $user->fullName()->value(),
                );
            }

            throw UnauthorizedException::becauseInvalidCredentials();
        }

        // 3. ── Success: clear attempts and issue token ───────────────────────────
        $this->rateLimiter->recordSuccess($clientIp, $input->email);

        $token = $this->tokenService->issue($user);

        $this->auditLogger->log(
            action:    'login_ok',
            resource:  'auth',
            userId:    $user->id()->value(),
            userEmail: $user->email()->value(),
            userName:  $user->fullName()->value(),
            meta:      ['ip' => $clientIp],
        );

        return new AuthTokenOutput(
            token:       $token,
            userId:      $user->id()->value(),
            email:       $user->email()->value(),
            fullName:    $user->fullName()->value(),
            role:        $user->role()->value(),
            roleLabel:   $user->role()->label(),
            permissions: array_map(fn ($p) => $p->value(), $user->permissions())
        );
    }
}
