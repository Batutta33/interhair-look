<?php

declare(strict_types=1);

namespace Interhair\Stripe\Application\AppService;

use Interhair\Stripe\Application\DTO\StripeSettingsOutput;
use Interhair\Stripe\Domain\Aggregate\StripeSettings;
use Interhair\Stripe\Domain\Contract\StripeSettingsRepositoryInterface;
use Interhair\Stripe\Domain\ValueObject\StripeMode;
use Interhair\Stripe\Domain\ValueObject\StripePublishableKey;
use Interhair\Stripe\Domain\ValueObject\StripeSecretKey;
use Interhair\Stripe\Domain\ValueObject\StripeWebhookSecret;

final class GetStripeSettingsAppService
{
    public function __construct(
        private readonly StripeSettingsRepositoryInterface $repository
    ) {}

    public function execute(): StripeSettingsOutput
    {
        $settings = $this->repository->find();

        if ($settings === null) {
            $settings = StripeSettings::create(
                publishableKey: StripePublishableKey::empty(),
                secretKey:      StripeSecretKey::empty(),
                webhookSecret:  StripeWebhookSecret::empty(),
                mode:           StripeMode::test(),
                enabled:        false
            );
        }

        return StripeSettingsOutput::fromAggregate($settings);
    }
}
