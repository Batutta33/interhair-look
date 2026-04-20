<?php

declare(strict_types=1);

namespace Interhair\Stripe\Application\AppService;

use Interhair\Stripe\Domain\Contract\StripeSettingsRepositoryInterface;
use Interhair\Stripe\Infra\Service\StripeGateway;
use Interhair\Sales\Domain\Contract\OrderRepositoryInterface;
use Interhair\Sales\Domain\ValueObject\OrderStatus;
use DomainException;
use InvalidArgumentException;

final class HandleWebhookAppService
{
    public function __construct(
        private readonly StripeSettingsRepositoryInterface $stripeSettingsRepo,
        private readonly OrderRepositoryInterface          $orderRepo,
        private readonly StripeGateway                     $gateway
    ) {}

    public function execute(string $rawPayload, string $signatureHeader): void
    {
        $settings = $this->stripeSettingsRepo->find();

        if ($settings === null || $settings->webhookSecret()->isEmpty()) {
            throw new DomainException('Webhook secret não configurado.');
        }

        $event = $this->gateway->constructWebhookEvent(
            payload:   $rawPayload,
            signature: $signatureHeader,
            secret:    $settings->webhookSecret()->value()
        );

        $this->processEvent($event);
    }

    private function processEvent(array $event): void
    {
        $type = $event['type'] ?? '';
        $data = $event['data']['object'] ?? [];

        match (true) {
            $type === 'checkout.session.completed'   => $this->onCheckoutCompleted($data),
            $type === 'checkout.session.expired'     => $this->onCheckoutExpired($data),
            $type === 'payment_intent.payment_failed'=> $this->onPaymentFailed($data),
            $type === 'charge.refunded'              => $this->onChargeRefunded($data),
            default                                  => null,
        };
    }

    private function onCheckoutCompleted(array $session): void
    {
        $stripeSessionId = $session['id'] ?? '';
        if ($stripeSessionId === '') return;

        $paymentIntent = $session['payment_intent'] ?? null;

        $order = $this->orderRepo->findByStripeSession($stripeSessionId);
        if ($order === null) return;

        $order->updateStatus(OrderStatus::confirmed());
        if ($paymentIntent) {
            $order->addNote("Stripe payment_intent: {$paymentIntent}");
        }
        $this->orderRepo->save($order);
    }

    private function onCheckoutExpired(array $session): void
    {
        $stripeSessionId = $session['id'] ?? '';
        if ($stripeSessionId === '') return;

        $order = $this->orderRepo->findByStripeSession($stripeSessionId);
        if ($order === null) return;

        if ($order->status()->value() === OrderStatus::PENDING) {
            $order->updateStatus(OrderStatus::cancelled());
            $order->addNote('Sessão Stripe expirou.');
            $this->orderRepo->save($order);
        }
    }

    private function onPaymentFailed(array $paymentIntent): void
    {
        // We match by metadata order_id if present
        $orderId = $paymentIntent['metadata']['order_id'] ?? null;
        if ($orderId === null) return;

        $order = $this->orderRepo->findById(\Interhair\Shared\Domain\ValueObject\Uuid::from($orderId));
        if ($order === null) return;

        if ($order->status()->value() === OrderStatus::PENDING) {
            $order->updateStatus(OrderStatus::cancelled());
            $order->addNote('Pagamento recusado pelo Stripe.');
            $this->orderRepo->save($order);
        }
    }

    private function onChargeRefunded(array $charge): void
    {
        $paymentIntent = $charge['payment_intent'] ?? null;
        if ($paymentIntent === null) return;

        $order = $this->orderRepo->findByPaymentIntent($paymentIntent);
        if ($order === null) return;

        $order->updateStatus(OrderStatus::from(OrderStatus::REFUNDED));
        $order->addNote('Reembolso processado pelo Stripe.');
        $this->orderRepo->save($order);
    }
}
