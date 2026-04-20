<?php

declare(strict_types=1);

namespace Interhair\Auth\Domain\Exception;

/**
 * Thrown when a client IP has exceeded the login attempt threshold.
 * Extends \Exception (not RuntimeException) so it cannot be confused
 * with infrastructure-level RuntimeException / PDOException.
 */
final class RateLimitException extends \Exception
{
    public function __construct(private readonly int $retryAfterSeconds)
    {
        parent::__construct('Too many login attempts.');
    }

    public function retryAfterSeconds(): int
    {
        return $this->retryAfterSeconds;
    }
}
