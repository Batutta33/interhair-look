<?php

declare(strict_types=1);

namespace Interhair\Stripe\Application\AppService;

use Interhair\Stripe\Application\DTO\SaveStripeSettingsInput;
use Interhair\Stripe\Application\DTO\StripeSettingsOutput;
use Interhair\Stripe\Domain\Aggregate\StripeSettings;
use Interhair\Stripe\Domain\Contract\StripeSettingsRepositoryInterface;
use Interhair\Stripe\Domain\ValueObject\StripeMode;
use Interhair\Stripe\Domain\ValueObject\StripePublishableKey;
use Interhair\Stripe\Domain\ValueObject\StripeSecretKey;
use Interhair\Stripe\Domain\ValueObject\StripeWebhookSecret;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;
use Interhair\Audit\Domain\ValueObject\AuditAction;
use Interhair\Audit\Domain\ValueObject\AuditResource;

final class SaveStripeSettingsAppService
{
    public function __construct(
        private readonly StripeSettingsRepositoryInterface $repository,
        private readonly AuditLoggerInterface              $auditLogger
    ) {}

    public function execute(SaveStripeSettingsInput $input): StripeSettingsOutput
    {
        $publishableKey = StripePublishableKey::from($input->publishableKey);
        $secretKey      = StripeSecretKey::from($input->secretKey);
        $webhookSecret  = StripeWebhookSecret::from($input->webhookSecret);
        $mode           = StripeMode::from($input->mode);

        $existing = $this->repository->find();

        if ($existing === null) {
            $settings = StripeSettings::create(
                publishableKey: $publishableKey,
                secretKey:      $secretKey,
                webhookSecret:  $webhookSecret,
                mode:           $mode,
                enabled:        $input->enabled
            );
        } else {
            $existing->update(
                publishableKey: $publishableKey,
                secretKey:      $secretKey,
                webhookSecret:  $webhookSecret,
                mode:           $mode,
                enabled:        $input->enabled
            );
            $settings = $existing;
        }

        $this->repository->save($settings);

        $this->auditLogger->log(
            action:     AuditAction::Updated->value,
            resource:   AuditResource::Payment->value,
            resourceId: $settings->id()->value(),
            meta:       ['mode' => $mode->value(), 'enabled' => $input->enabled],
            userId:     $input->userId,
            userEmail:  $input->userEmail,
            userName:   $input->userName
        );

        return StripeSettingsOutput::fromAggregate($settings);
    }
}
