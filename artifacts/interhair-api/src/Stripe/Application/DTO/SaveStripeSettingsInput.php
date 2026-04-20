<?php

declare(strict_types=1);

namespace Interhair\Stripe\Application\DTO;

final class SaveStripeSettingsInput
{
    public function __construct(
        public readonly string  $publishableKey,
        public readonly string  $secretKey,
        public readonly string  $webhookSecret,
        public readonly string  $mode,
        public readonly bool    $enabled,
        public readonly ?string $userId    = null,
        public readonly ?string $userEmail = null,
        public readonly ?string $userName  = null
    ) {}
}
