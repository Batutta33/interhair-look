<?php

declare(strict_types=1);

namespace Interhair\Stripe\Application\DTO;

final class CheckoutSessionOutput
{
    public function __construct(
        public readonly string $sessionId,
        public readonly string $url,
        public readonly string $orderId
    ) {}
}
