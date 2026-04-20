<?php

declare(strict_types=1);

namespace Interhair\Auth\Infra\Service;

use PDO;

/**
 * Brute-force protection for the login endpoint.
 *
 * Strategy (per IP address):
 *  - 5 failures in 15 min  → soft block: 429 Too Many Requests
 *  - 10 failures in 15 min → also lock the user account (status = 'locked')
 *
 * Successful login clears the attempt counter for that IP.
 * Records older than 1 hour are pruned automatically on every write.
 */
final class LoginRateLimiterService
{
    private const WINDOW_SECONDS    = 900;  // 15 minutes
    private const SOFT_LIMIT       = 5;    // 429
    private const HARD_LIMIT       = 10;   // 429 + lock account
    private const CLEANUP_SECONDS  = 3600; // prune after 1 hour

    public function __construct(private readonly PDO $pdo) {}

    /** Record a failed login attempt and return whether the caller is now blocked. */
    public function recordFailure(string $ip, string $email): bool
    {
        $this->cleanup();

        $this->pdo->prepare(
            'INSERT INTO login_attempts (ip, email, attempted_at, success)
             VALUES (:ip, :email, NOW(), FALSE)'
        )->execute(['ip' => $this->normalise($ip), 'email' => mb_strtolower(trim($email))]);

        return $this->isBlocked($ip);
    }

    /** Record a successful login and clear the failure counter for this IP. */
    public function recordSuccess(string $ip, string $email): void
    {
        $this->pdo->prepare(
            'DELETE FROM login_attempts WHERE ip = :ip AND email = :email'
        )->execute(['ip' => $this->normalise($ip), 'email' => mb_strtolower(trim($email))]);
    }

    /** True if this IP has hit the soft block threshold within the window. */
    public function isBlocked(string $ip): bool
    {
        return $this->recentFailures($ip) >= self::SOFT_LIMIT;
    }

    /** True if this IP has hit the hard-lock threshold and the user account should be locked. */
    public function shouldLockAccount(string $ip): bool
    {
        return $this->recentFailures($ip) >= self::HARD_LIMIT;
    }

    /** Seconds until the oldest blocking attempt falls outside the window. */
    public function retryAfterSeconds(string $ip): int
    {
        $stmt = $this->pdo->prepare(
            'SELECT MIN(attempted_at) FROM login_attempts
             WHERE ip = :ip AND success = FALSE
               AND attempted_at > NOW() - INTERVAL \'' . self::WINDOW_SECONDS . ' seconds\''
        );
        $stmt->execute(['ip' => $this->normalise($ip)]);
        $oldest = $stmt->fetchColumn();

        if (!$oldest) {
            return self::WINDOW_SECONDS;
        }

        $diff = self::WINDOW_SECONDS - (time() - strtotime($oldest));
        return max(1, (int) $diff);
    }

    /** Count of recent failures for an IP within the window. */
    public function recentFailures(string $ip): int
    {
        $stmt = $this->pdo->prepare(
            'SELECT COUNT(*) FROM login_attempts
             WHERE ip = :ip AND success = FALSE
               AND attempted_at > NOW() - INTERVAL \'' . self::WINDOW_SECONDS . ' seconds\''
        );
        $stmt->execute(['ip' => $this->normalise($ip)]);
        return (int) $stmt->fetchColumn();
    }

    // ── helpers ────────────────────────────────────────────────────────────────

    private function cleanup(): void
    {
        $this->pdo->exec(
            'DELETE FROM login_attempts
             WHERE attempted_at < NOW() - INTERVAL \'' . self::CLEANUP_SECONDS . ' seconds\''
        );
    }

    private function normalise(string $ip): string
    {
        // IPv6 → lower-case; strip port if present (e.g. "127.0.0.1:12345")
        $ip = preg_replace('/:\d+$/', '', trim($ip)) ?? $ip;
        return strtolower($ip);
    }
}
