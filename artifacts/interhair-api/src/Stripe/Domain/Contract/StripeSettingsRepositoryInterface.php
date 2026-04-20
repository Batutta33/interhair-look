<?php

declare(strict_types=1);

namespace Interhair\Stripe\Domain\Contract;

use Interhair\Stripe\Domain\Aggregate\StripeSettings;

interface StripeSettingsRepositoryInterface
{
    public function find(): ?StripeSettings;
    public function save(StripeSettings $settings): void;
}
