<?php

declare(strict_types=1);

namespace Interhair\Stripe\Application\DTO;

use Interhair\Stripe\Domain\Aggregate\StripeSettings;

final class StripeSettingsOutput
{
    public function __construct(
        public readonly string $id,
        public readonly string $publishableKey,
        public readonly string $publishableKeyMasked,
        public readonly string $secretKeyMasked,
        public readonly string $webhookSecretMasked,
        public readonly string $mode,
        public readonly string $modeLabel,
        public readonly bool   $enabled,
        public readonly bool   $isConfigured,
        public readonly string $updatedAt
    ) {}

    public static function fromAggregate(StripeSettings $s): self
    {
        return new self(
            id:                   $s->id()->value(),
            publishableKey:       $s->publishableKey()->value(),
            publishableKeyMasked: $s->publishableKey()->masked(),
            secretKeyMasked:      $s->secretKey()->masked(),
            webhookSecretMasked:  $s->webhookSecret()->masked(),
            mode:                 $s->mode()->value(),
            modeLabel:            $s->mode()->label(),
            enabled:              $s->isEnabled(),
            isConfigured:         $s->isConfigured(),
            updatedAt:            $s->updatedAt()->format('c')
        );
    }
}
