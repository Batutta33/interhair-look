<?php

declare(strict_types=1);

namespace Interhair\Stripe\Application\AppService;

use DomainException;
use Interhair\Catalog\Domain\Contract\ProductRepositoryInterface;
use Interhair\Sales\Domain\Aggregate\Order;
use Interhair\Sales\Domain\Contract\OrderRepositoryInterface;
use Interhair\Sales\Domain\ValueObject\OrderItem;
use Interhair\Shared\Domain\ValueObject\Email;
use Interhair\Shared\Domain\ValueObject\Money;
use Interhair\Shared\Domain\ValueObject\Uuid;
use Interhair\Stripe\Application\DTO\CheckoutSessionInput;
use Interhair\Stripe\Application\DTO\CheckoutSessionOutput;
use Interhair\Stripe\Domain\Contract\StripeSettingsRepositoryInterface;
use Interhair\Stripe\Infra\Service\StripeGateway;

final class CreateCheckoutSessionAppService
{
    private const DEFAULT_APP_URL = 'http://localhost';
    private const MAX_ITEMS = 50;
    private const MAX_QUANTITY_PER_ITEM = 20;

    public function __construct(
        private readonly StripeSettingsRepositoryInterface $stripeSettingsRepo,
        private readonly OrderRepositoryInterface $orderRepo,
        private readonly ProductRepositoryInterface $productRepo,
        private readonly StripeGateway $gateway
    ) {}

    public function execute(CheckoutSessionInput $input): CheckoutSessionOutput
    {
        $settings = $this->stripeSettingsRepo->find();

        if ($settings === null || !$settings->isConfigured()) {
            throw new DomainException('Pagamento via Stripe nao esta configurado ou habilitado.');
        }

        if (empty($input->items)) {
            throw new DomainException('Nenhum item informado para o checkout.');
        }

        if (count($input->items) > self::MAX_ITEMS) {
            throw new DomainException('Carrinho excede o limite de itens permitidos.');
        }

        $trustedItems = [];
        $orderItems = [];

        foreach ($input->items as $item) {
            $quantity = (int) $item->quantity;
            if ($quantity < 1 || $quantity > self::MAX_QUANTITY_PER_ITEM) {
                throw new DomainException('Quantidade invalida para um dos itens.');
            }

            $productId = Uuid::from($item->productId);
            $product = $this->productRepo->findById($productId);

            if ($product === null) {
                throw new DomainException('Produto nao encontrado para checkout.');
            }

            if (!$product->isActive()) {
                throw new DomainException('Produto indisponivel para checkout.');
            }

            if ($product->stock() < $quantity) {
                throw new DomainException("Estoque insuficiente para o produto '{$product->name()->value()}'.");
            }

            $unitAmountCents = $product->price()->amountInCents();
            if ($unitAmountCents < 1) {
                throw new DomainException('Produto com preco invalido para checkout.');
            }

            $productName = $product->name()->value();
            $imageUrl = $this->resolveProductImage($product->images()[0] ?? null);

            $trustedItems[] = [
                'productId' => $productId,
                'productName' => $productName,
                'unitAmountCents' => $unitAmountCents,
                'quantity' => $quantity,
                'imageUrl' => $imageUrl,
            ];

            $orderItems[] = OrderItem::of(
                productId: $productId,
                productName: $productName,
                unitPrice: Money::from($unitAmountCents),
                quantity: $quantity
            );
        }

        $order = Order::create(
            customerEmail: Email::from($input->customerEmail),
            customerName: $input->customerName,
            customerPhone: $input->customerPhone,
            items: $orderItems,
            notes: 'Pagamento via Stripe'
        );

        $this->orderRepo->save($order);

        $lineItems = [];
        foreach ($trustedItems as $trustedItem) {
            $lineItem = [
                'price_data' => [
                    'currency' => 'brl',
                    'unit_amount' => $trustedItem['unitAmountCents'],
                    'product_data' => ['name' => $trustedItem['productName']],
                ],
                'quantity' => $trustedItem['quantity'],
            ];

            if ($trustedItem['imageUrl'] !== null && filter_var($trustedItem['imageUrl'], FILTER_VALIDATE_URL)) {
                $lineItem['price_data']['product_data']['images'] = [$trustedItem['imageUrl']];
            }

            $lineItems[] = $lineItem;
        }

        [$safeSuccessUrl, $safeCancelUrl] = $this->resolveReturnUrls($input->successUrl, $input->cancelUrl);

        $successUrl = $safeSuccessUrl . (str_contains($safeSuccessUrl, '?') ? '&' : '?')
            . 'session_id={CHECKOUT_SESSION_ID}'
            . '&order_id=' . rawurlencode($order->id()->value());

        $session = $this->gateway->createCheckoutSession(
            lineItems: $lineItems,
            successUrl: $successUrl,
            cancelUrl: $safeCancelUrl,
            customerEmail: $input->customerEmail,
            orderId: $order->id()->value(),
            secretKey: $settings->secretKey()->value()
        );

        $this->orderRepo->linkStripeSession($order->id()->value(), $session['id']);

        return new CheckoutSessionOutput(
            sessionId: $session['id'],
            url: $session['url'],
            orderId: $order->id()->value()
        );
    }

    /** @return array{0: string, 1: string} */
    private function resolveReturnUrls(string $successUrl, string $cancelUrl): array
    {
        $baseUrl = $this->baseAppUrl();
        $defaultSuccess = $baseUrl . '/pagamento/sucesso';
        $defaultCancel = $baseUrl . '/pagamento/cancelado';

        $allowedOrigins = $this->allowedOrigins($baseUrl);

        return [
            $this->sanitizeReturnUrl($successUrl, $defaultSuccess, $allowedOrigins),
            $this->sanitizeReturnUrl($cancelUrl, $defaultCancel, $allowedOrigins),
        ];
    }

    private function sanitizeReturnUrl(string $candidate, string $fallback, array $allowedOrigins): string
    {
        $url = trim($candidate);
        if ($url === '' || !filter_var($url, FILTER_VALIDATE_URL)) {
            return $fallback;
        }

        $origin = $this->extractOrigin($url);
        if ($origin === null || !in_array($origin, $allowedOrigins, true)) {
            return $fallback;
        }

        return $url;
    }

    /** @return string[] */
    private function allowedOrigins(string $baseUrl): array
    {
        $origins = [];

        $baseOrigin = $this->extractOrigin($baseUrl);
        if ($baseOrigin !== null) {
            $origins[$baseOrigin] = true;
        }

        $corsOrigin = (string) ($_ENV['CORS_ORIGIN'] ?? getenv('CORS_ORIGIN') ?: '');
        foreach (explode(',', $corsOrigin) as $origin) {
            $normalized = $this->extractOrigin(trim($origin));
            if ($normalized !== null) {
                $origins[$normalized] = true;
            }
        }

        return array_keys($origins);
    }

    private function resolveProductImage(?string $image): ?string
    {
        if ($image === null) {
            return null;
        }

        $value = trim($image);
        if ($value === '') {
            return null;
        }

        if (filter_var($value, FILTER_VALIDATE_URL)) {
            return $value;
        }

        if (!str_starts_with($value, '/')) {
            return null;
        }

        return $this->baseAppUrl() . $value;
    }

    private function baseAppUrl(): string
    {
        $appUrl = trim((string) ($_ENV['APP_URL'] ?? getenv('APP_URL') ?: ''));
        if ($appUrl === '' || $this->extractOrigin($appUrl) === null) {
            return self::DEFAULT_APP_URL;
        }

        return rtrim($appUrl, '/');
    }

    private function extractOrigin(string $url): ?string
    {
        $value = trim($url);
        if ($value === '' || $value === '*') {
            return null;
        }

        $parts = parse_url($value);
        if (!is_array($parts)) {
            return null;
        }

        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = strtolower((string) ($parts['host'] ?? ''));

        if (($scheme !== 'http' && $scheme !== 'https') || $host === '') {
            return null;
        }

        $port = isset($parts['port']) ? ':' . (int) $parts['port'] : '';

        return $scheme . '://' . $host . $port;
    }
}
