<?php

declare(strict_types=1);

namespace Interhair\Stripe\Domain\Aggregate;

use Interhair\Stripe\Domain\ValueObject\StripePublishableKey;
use Interhair\Stripe\Domain\ValueObject\StripeSecretKey;
use Interhair\Stripe\Domain\ValueObject\StripeWebhookSecret;
use Interhair\Stripe\Domain\ValueObject\StripeMode;
use Interhair\Shared\Domain\ValueObject\Uuid;
use DateTimeImmutable;

final class StripeSettings
{
    private function __construct(
        private readonly Uuid                $id,
        private StripePublishableKey         $publishableKey,
        private StripeSecretKey              $secretKey,
        private StripeWebhookSecret          $webhookSecret,
        private StripeMode                   $mode,
        private bool                         $enabled,
        private DateTimeImmutable            $updatedAt
    ) {}

    public static function create(
        StripePublishableKey $publishableKey,
        StripeSecretKey      $secretKey,
        StripeWebhookSecret  $webhookSecret,
        StripeMode           $mode,
        bool                 $enabled
    ): self {
        return new self(
            id:             Uuid::generate(),
            publishableKey: $publishableKey,
            secretKey:      $secretKey,
            webhookSecret:  $webhookSecret,
            mode:           $mode,
            enabled:        $enabled,
            updatedAt:      new DateTimeImmutable()
        );
    }

    public static function open(StripeSettingsSnapshot $snapshot): self
    {
        return new self(
            id:             $snapshot->id,
            publishableKey: $snapshot->publishableKey,
            secretKey:      $snapshot->secretKey,
            webhookSecret:  $snapshot->webhookSecret,
            mode:           $snapshot->mode,
            enabled:        $snapshot->enabled,
            updatedAt:      $snapshot->updatedAt
        );
    }

    public function update(
        StripePublishableKey $publishableKey,
        StripeSecretKey      $secretKey,
        StripeWebhookSecret  $webhookSecret,
        StripeMode           $mode,
        bool                 $enabled
    ): void {
        $this->publishableKey = $publishableKey;
        $this->secretKey      = $secretKey;
        $this->webhookSecret  = $webhookSecret;
        $this->mode           = $mode;
        $this->enabled        = $enabled;
        $this->updatedAt      = new DateTimeImmutable();
    }

    public function id(): Uuid                              { return $this->id; }
    public function publishableKey(): StripePublishableKey  { return $this->publishableKey; }
    public function secretKey(): StripeSecretKey            { return $this->secretKey; }
    public function webhookSecret(): StripeWebhookSecret    { return $this->webhookSecret; }
    public function mode(): StripeMode                      { return $this->mode; }
    public function isEnabled(): bool                       { return $this->enabled; }
    public function updatedAt(): DateTimeImmutable          { return $this->updatedAt; }

    public function isConfigured(): bool
    {
        return !$this->publishableKey->isEmpty()
            && !$this->secretKey->isEmpty()
            && !$this->webhookSecret->isEmpty()
            && $this->enabled;
    }
}
