<?php

declare(strict_types=1);

namespace Interhair\Stripe\Application\DTO;

final class CheckoutItemInput
{
    public function __construct(
        public readonly string  $productId,
        public readonly string  $productName,
        public readonly int     $unitAmountCents,
        public readonly int     $quantity,
        public readonly ?string $imageUrl = null
    ) {}
}

final class CheckoutSessionInput
{
    /** @param CheckoutItemInput[] $items */
    public function __construct(
        public readonly array   $items,
        public readonly string  $customerEmail,
        public readonly string  $customerName,
        public readonly ?string $customerPhone,
        public readonly string  $successUrl,
        public readonly string  $cancelUrl
    ) {}
}
