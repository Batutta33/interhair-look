<?php

declare(strict_types=1);

namespace Interhair\Stripe\Infra\Repository;

use Interhair\Stripe\Domain\Aggregate\StripeSettings;
use Interhair\Stripe\Domain\Aggregate\StripeSettingsSnapshot;
use Interhair\Stripe\Domain\Contract\StripeSettingsRepositoryInterface;
use Interhair\Stripe\Domain\ValueObject\StripeMode;
use Interhair\Stripe\Domain\ValueObject\StripePublishableKey;
use Interhair\Stripe\Domain\ValueObject\StripeSecretKey;
use Interhair\Stripe\Domain\ValueObject\StripeWebhookSecret;
use Interhair\Stripe\Infra\Service\KeyEncryptor;
use Interhair\Shared\Domain\ValueObject\Uuid;
use PDO;
use DateTimeImmutable;

final class PostgresStripeSettingsRepository implements StripeSettingsRepositoryInterface
{
    public function __construct(
        private readonly PDO          $pdo,
        private readonly KeyEncryptor $encryptor
    ) {}

    public function find(): ?StripeSettings
    {
        $stmt = $this->pdo->query('SELECT * FROM store_stripe_settings LIMIT 1');
        $row  = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row ? $this->hydrate($row) : null;
    }

    public function save(StripeSettings $s): void
    {
        $this->pdo->prepare(
            'INSERT INTO store_stripe_settings
                (uuid, publishable_key, secret_key_enc, webhook_secret_enc, mode, enabled, updated_at)
             VALUES (:uuid, :pk, :sk, :wh, :mode, :enabled, :updated_at)
             ON CONFLICT (uuid) DO UPDATE SET
                publishable_key    = EXCLUDED.publishable_key,
                secret_key_enc     = EXCLUDED.secret_key_enc,
                webhook_secret_enc = EXCLUDED.webhook_secret_enc,
                mode               = EXCLUDED.mode,
                enabled            = EXCLUDED.enabled,
                updated_at         = EXCLUDED.updated_at'
        )->execute([
            'uuid'       => $s->id()->value(),
            'pk'         => $s->publishableKey()->value(),
            'sk'         => $this->encryptor->encrypt($s->secretKey()->value()),
            'wh'         => $this->encryptor->encrypt($s->webhookSecret()->value()),
            'mode'       => $s->mode()->value(),
            'enabled'    => $s->isEnabled() ? 'true' : 'false',
            'updated_at' => $s->updatedAt()->format('Y-m-d H:i:s'),
        ]);
    }

    private function hydrate(array $row): StripeSettings
    {
        $snapshot = new StripeSettingsSnapshot(
            id:             Uuid::from($row['uuid']),
            publishableKey: StripePublishableKey::from($row['publishable_key'] ?? ''),
            secretKey:      StripeSecretKey::from($this->encryptor->decrypt($row['secret_key_enc'] ?? '')),
            webhookSecret:  StripeWebhookSecret::from($this->encryptor->decrypt($row['webhook_secret_enc'] ?? '')),
            mode:           StripeMode::from($row['mode'] ?? 'test'),
            enabled:        (bool) $row['enabled'],
            updatedAt:      new DateTimeImmutable($row['updated_at'])
        );

        return StripeSettings::open($snapshot);
    }
}
