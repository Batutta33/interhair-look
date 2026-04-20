<?php

declare(strict_types=1);

namespace Interhair\Stripe\Interface\Http;

use Interhair\Stripe\Application\AppService\CreateCheckoutSessionAppService;
use Interhair\Stripe\Application\AppService\GetStripeSettingsAppService;
use Interhair\Stripe\Application\AppService\HandleWebhookAppService;
use Interhair\Stripe\Application\AppService\SaveStripeSettingsAppService;
use Interhair\Stripe\Application\DTO\CheckoutItemInput;
use Interhair\Stripe\Application\DTO\CheckoutSessionInput;
use Interhair\Stripe\Application\DTO\SaveStripeSettingsInput;
use Interhair\Auth\Domain\ValueObject\Permission;
use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Infra\Http\Request;
use DomainException;
use InvalidArgumentException;

final class StripeController
{
    public function __construct(
        private readonly GetStripeSettingsAppService      $getSettings,
        private readonly SaveStripeSettingsAppService     $saveSettings,
        private readonly CreateCheckoutSessionAppService  $createCheckout,
        private readonly HandleWebhookAppService          $handleWebhook
    ) {}

    // ── Admin endpoints ─────────────────────────────────────────────────────

    /** GET /api/admin/stripe/settings */
    public function adminGetSettings(Request $request): JsonResponse
    {
        $this->requirePermission($request, Permission::SETTINGS_MANAGE);
        $output = $this->getSettings->execute();
        return JsonResponse::ok(get_object_vars($output));
    }

    /** PUT /api/admin/stripe/settings */
    public function adminSaveSettings(Request $request): JsonResponse
    {
        $this->requirePermission($request, Permission::SETTINGS_MANAGE);

        $body = $request->json();
        $user = $request->authUser();

        try {
            $output = $this->saveSettings->execute(new SaveStripeSettingsInput(
                publishableKey: trim((string) ($body['publishableKey'] ?? '')),
                secretKey:      trim((string) ($body['secretKey'] ?? '')),
                webhookSecret:  trim((string) ($body['webhookSecret'] ?? '')),
                mode:           trim((string) ($body['mode'] ?? 'test')),
                enabled:        (bool) ($body['enabled'] ?? false),
                userId:         $user['sub']      ?? null,
                userEmail:      $user['email']    ?? null,
                userName:       $user['fullName'] ?? null
            ));

            return JsonResponse::ok(get_object_vars($output));
        } catch (DomainException | InvalidArgumentException $e) {
            return JsonResponse::unprocessable(['message' => $e->getMessage()]);
        }
    }

    // ── Public endpoints ────────────────────────────────────────────────────

    /** GET /api/stripe/config — returns only publishable key */
    public function publicConfig(Request $request): JsonResponse
    {
        $output = $this->getSettings->execute();

        return JsonResponse::ok([
            'publishableKey' => $output->enabled ? $output->publishableKey : '',
            'enabled'        => $output->enabled && $output->isConfigured,
            'mode'           => $output->mode,
        ]);
    }

    /** POST /api/checkout/session — create Stripe Checkout Session */
    public function createSession(Request $request): JsonResponse
    {
        $body = $request->json();

        // Build CheckoutItemInput list from raw body items
        $rawItems = $body['items'] ?? [];
        if (!is_array($rawItems) || empty($rawItems)) {
            return JsonResponse::badRequest(['message' => 'Itens do carrinho são obrigatórios.']);
        }

        $items = [];
        foreach ($rawItems as $raw) {
            $items[] = new CheckoutItemInput(
                productId:       (string) ($raw['productId']   ?? ''),
                productName:     (string) ($raw['productName'] ?? ''),
                unitAmountCents: (int)    ($raw['unitAmount']  ?? 0),
                quantity:        max(1, (int) ($raw['quantity'] ?? 1)),
                imageUrl:        isset($raw['imageUrl']) ? (string) $raw['imageUrl'] : null
            );
        }

        $baseUrl    = $_ENV['APP_URL'] ?? getenv('APP_URL') ?? '';
        $successUrl = (string) ($body['successUrl'] ?? $baseUrl . '/pagamento/sucesso');
        $cancelUrl  = (string) ($body['cancelUrl']  ?? $baseUrl . '/pagamento/cancelado');

        try {
            $output = $this->createCheckout->execute(new CheckoutSessionInput(
                items:         $items,
                customerEmail: trim((string) ($body['customerEmail'] ?? '')),
                customerName:  trim((string) ($body['customerName']  ?? 'Cliente')),
                customerPhone: isset($body['customerPhone']) ? (string) $body['customerPhone'] : null,
                successUrl:    $successUrl,
                cancelUrl:     $cancelUrl
            ));

            return JsonResponse::created([
                'sessionId' => $output->sessionId,
                'url'       => $output->url,
                'orderId'   => $output->orderId,
            ]);
        } catch (DomainException | InvalidArgumentException $e) {
            return JsonResponse::unprocessable(['message' => $e->getMessage()]);
        }
    }

    /** POST /api/stripe/webhook — MUST receive raw body (no json() middleware) */
    public function webhook(Request $request): JsonResponse
    {
        $payload   = $request->rawBody();
        $signature = $request->header('Stripe-Signature') ?? '';

        if ($signature === '') {
            return JsonResponse::badRequest(['message' => 'Cabeçalho Stripe-Signature ausente.']);
        }

        try {
            $this->handleWebhook->execute($payload, $signature);
            return JsonResponse::ok(['received' => true]);
        } catch (DomainException $e) {
            $code = $e->getCode() === 400 ? 400 : 422;
            return new JsonResponse(['message' => $e->getMessage()], $code);
        }
    }

    private function requirePermission(Request $request, string $permission): void
    {
        $perms = $request->authUser()['permissions'] ?? [];

        if (!in_array($permission, $perms, true)) {
            throw new \Interhair\Shared\Domain\Exception\UnauthorizedException(
                "Permissão insuficiente: {$permission}"
            );
        }
    }
}
