<?php

declare(strict_types=1);

namespace Interhair\Stripe\Domain\Aggregate;

use Interhair\Stripe\Domain\ValueObject\StripePublishableKey;
use Interhair\Stripe\Domain\ValueObject\StripeSecretKey;
use Interhair\Stripe\Domain\ValueObject\StripeWebhookSecret;
use Interhair\Stripe\Domain\ValueObject\StripeMode;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DateTimeImmutable;

final class StripeSettingsSnapshot
{
    public function __construct(
        public readonly Uuid                $id,
        public readonly StripePublishableKey $publishableKey,
        public readonly StripeSecretKey      $secretKey,
        public readonly StripeWebhookSecret  $webhookSecret,
        public readonly StripeMode           $mode,
        public readonly bool                 $enabled,
        public readonly DateTimeImmutable    $updatedAt
    ) {}
}
