<?php

declare(strict_types=1);

namespace Interhair\Stripe\Application\AppService;

use Interhair\Stripe\Application\DTO\CheckoutSessionInput;
use Interhair\Stripe\Application\DTO\CheckoutSessionOutput;
use Interhair\Stripe\Domain\Contract\StripeSettingsRepositoryInterface;
use Interhair\Stripe\Infra\Service\StripeGateway;
use Interhair\Sales\Domain\Aggregate\Order;
use Interhair\Sales\Domain\Contract\OrderRepositoryInterface;
use Interhair\Sales\Domain\ValueObject\OrderItem;
use Interhair\Shared\Domain\ValueObject\Email;
use Interhair\Shared\Domain\ValueObject\Money;
use DomainException;

final class CreateCheckoutSessionAppService
{
    public function __construct(
        private readonly StripeSettingsRepositoryInterface $stripeSettingsRepo,
        private readonly OrderRepositoryInterface          $orderRepo,
        private readonly StripeGateway                     $gateway
    ) {}

    public function execute(CheckoutSessionInput $input): CheckoutSessionOutput
    {
        $settings = $this->stripeSettingsRepo->find();

        if ($settings === null || !$settings->isConfigured()) {
            throw new DomainException('Pagamento via Stripe não está configurado ou habilitado.');
        }

        if (empty($input->items)) {
            throw new DomainException('Nenhum item informado para o checkout.');
        }

        // Build Sales Order items
        $orderItems = [];
        foreach ($input->items as $item) {
            $orderItems[] = OrderItem::of(
                productId:   \Interhair\Shared\Domain\ValueObject\Uuid::from($item->productId),
                productName: $item->productName,
                unitPrice:   \Interhair\Shared\Domain\ValueObject\Money::from($item->unitAmountCents),
                quantity:    $item->quantity
            );
        }

        // Create pending order in Sales BC
        $order = Order::create(
            customerEmail: Email::from($input->customerEmail),
            customerName:  $input->customerName,
            customerPhone: $input->customerPhone,
            items:         $orderItems,
            notes:         'Pagamento via Stripe'
        );

        $this->orderRepo->save($order);

        // Build Stripe line items
        $lineItems = [];
        foreach ($input->items as $item) {
            $li = [
                'price_data' => [
                    'currency'     => 'brl',
                    'unit_amount'  => $item->unitAmountCents,
                    'product_data' => ['name' => $item->productName],
                ],
                'quantity' => $item->quantity,
            ];

            if ($item->imageUrl !== null && filter_var($item->imageUrl, FILTER_VALIDATE_URL)) {
                $li['price_data']['product_data']['images'] = [$item->imageUrl];
            }

            $lineItems[] = $li;
        }

        // Append order ID to success URL for reference
        $successUrl = $input->successUrl . (str_contains($input->successUrl, '?') ? '&' : '?')
            . 'session_id={CHECKOUT_SESSION_ID}'
            . '&order_id=' . $order->id()->value();

        $session = $this->gateway->createCheckoutSession(
            lineItems:     $lineItems,
            successUrl:    $successUrl,
            cancelUrl:     $input->cancelUrl,
            customerEmail: $input->customerEmail,
            orderId:       $order->id()->value(),
            secretKey:     $settings->secretKey()->value()
        );

        // Persist the stripe_session_id on the order record
        $this->orderRepo->linkStripeSession($order->id()->value(), $session['id']);

        return new CheckoutSessionOutput(
            sessionId: $session['id'],
            url:       $session['url'],
            orderId:   $order->id()->value()
        );
    }
}
