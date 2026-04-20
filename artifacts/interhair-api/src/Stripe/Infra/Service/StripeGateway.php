<?php

declare(strict_types=1);

namespace Interhair\Stripe\Infra\Service;

use Stripe\StripeClient;
use Stripe\Webhook;
use Stripe\Exception\SignatureVerificationException;
use DomainException;
use RuntimeException;

final class StripeGateway
{
    private const WEBHOOK_TOLERANCE = 300; // 5 minutes

    /**
     * Creates a Stripe Checkout Session for a one-time payment.
     *
     * @param array  $lineItems   Array of Stripe line_items format
     * @param string $successUrl  URL with {CHECKOUT_SESSION_ID} placeholder
     * @param string $cancelUrl   URL to redirect on cancel
     * @param string $customerEmail
     * @param string $orderId     Internal order ID, stored as metadata
     * @param string $secretKey   Stripe secret key (sk_test_... or sk_live_...)
     * @return array{id: string, url: string}
     */
    public function createCheckoutSession(
        array  $lineItems,
        string $successUrl,
        string $cancelUrl,
        string $customerEmail,
        string $orderId,
        string $secretKey
    ): array {
        $stripe = new StripeClient($secretKey);

        try {
            $session = $stripe->checkout->sessions->create([
                'payment_method_types' => ['card'],
                'line_items'           => $lineItems,
                'mode'                 => 'payment',
                'success_url'          => $successUrl,
                'cancel_url'           => $cancelUrl,
                'customer_email'       => $customerEmail,
                'metadata'             => [
                    'order_id'    => $orderId,
                    'source'      => 'interhair-look',
                ],
                'payment_intent_data'  => [
                    'metadata' => ['order_id' => $orderId],
                ],
                'locale'               => 'pt-BR',
            ]);

            return [
                'id'  => $session->id,
                'url' => $session->url,
            ];
        } catch (\Stripe\Exception\ApiErrorException $e) {
            throw new RuntimeException('Erro na API Stripe: ' . $e->getMessage(), 0, $e);
        }
    }

    /**
     * Verifies the Stripe webhook signature and returns the decoded event array.
     *
     * @throws DomainException if signature is invalid
     */
    public function constructWebhookEvent(
        string $payload,
        string $signature,
        string $secret
    ): array {
        try {
            $event = Webhook::constructEvent($payload, $signature, $secret, self::WEBHOOK_TOLERANCE);
            return $event->toArray();
        } catch (SignatureVerificationException $e) {
            throw new DomainException('Assinatura do webhook inválida.', 400, $e);
        } catch (\UnexpectedValueException $e) {
            throw new DomainException('Payload do webhook inválido.', 400, $e);
        }
    }
}
