<?php

declare(strict_types=1);

namespace Interhair\Settings\Interface\Http;

use Interhair\Auth\Domain\ValueObject\Permission;
use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Infra\Http\Request;
use PDO;

final class SettingsController
{
    private const PUBLIC_CACHE_CONTROL = 'public, max-age=60, stale-while-revalidate=300';
    private const PRIVATE_CACHE_CONTROL = 'private, no-store';

    private const ALLOWED_KEYS = [
        'company.name', 'company.email', 'company.phone', 'company.address', 'company.hours',
        'contact.whatsapp', 'contact.whatsapp_message',
        'social.instagram', 'social.facebook', 'social.youtube', 'social.tiktok', 'social.linkedin',
        'seo.title', 'seo.description', 'seo.keywords', 'seo.og_image',
        'map.embed_url',
        'smtp.host', 'smtp.port', 'smtp.username', 'smtp.password',
        'smtp.from_name', 'smtp.from_email', 'smtp.encryption',
        'notify.enabled', 'notify.email', 'notify.min_level',
        'site.logo_url', 'site.favicon_url',
        'site.maintenance_mode',
        'site.maintenance_message',
        'site.maintenance_end_time',
        'site.maintenance_bypass_token',
        'site.site_status',
        'site.dev_message',
        'home.hero_image_url',
        'home.hero_badge',
        'home.hero_title',
        'home.hero_subtitle',
        'home.hero_cta_primary_text',
        'home.hero_cta_primary_href',
        'home.hero_cta_secondary_text',
        'home.hero_cta_secondary_href',
        'home.social_proof_text',
    ];

    private const PUBLIC_KEYS = [
        'company.name', 'company.email', 'company.phone', 'company.address', 'company.hours',
        'contact.whatsapp', 'contact.whatsapp_message',
        'social.instagram', 'social.facebook', 'social.youtube', 'social.tiktok', 'social.linkedin',
        'seo.title', 'seo.description', 'seo.keywords', 'seo.og_image',
        'map.embed_url',
        'site.logo_url', 'site.favicon_url',
        'site.maintenance_mode',
        'site.maintenance_message',
        'site.maintenance_end_time',
        'site.site_status',
        'site.dev_message',
        'home.hero_image_url',
        'home.hero_badge',
        'home.hero_title',
        'home.hero_subtitle',
        'home.hero_cta_primary_text',
        'home.hero_cta_primary_href',
        'home.hero_cta_secondary_text',
        'home.hero_cta_secondary_href',
        'home.social_proof_text',
    ];

    public function __construct(private readonly PDO $pdo) {}

    /** GET /api/settings - public, safe subset only */
    public function index(): JsonResponse
    {
        $rows = $this->fetchSettingsByKeys(self::PUBLIC_KEYS);

        return JsonResponse::ok($rows)
            ->withHeader('Cache-Control', self::PUBLIC_CACHE_CONTROL);
    }

    /** GET /api/admin/settings - admin only, full set */
    public function adminIndex(Request $request): JsonResponse
    {
        if (!$this->hasPermission($request, Permission::SETTINGS_MANAGE)) {
            return JsonResponse::forbidden(['message' => 'Sem permissao para visualizar configuracoes.']);
        }

        $rows = $this->fetchSettingsByKeys(self::ALLOWED_KEYS);

        return JsonResponse::ok($rows)
            ->withHeader('Cache-Control', self::PRIVATE_CACHE_CONTROL);
    }

    /** POST /api/settings/verify-bypass - public token check without leaking the stored token */
    public function verifyBypass(Request $request): JsonResponse
    {
        $body = $request->json();
        $token = trim((string) ($body['token'] ?? ''));

        if ($token === '' || strlen($token) < 16 || strlen($token) > 256) {
            return JsonResponse::ok(['valid' => false])
                ->withHeader('Cache-Control', self::PRIVATE_CACHE_CONTROL);
        }

        $stmt = $this->pdo->prepare('SELECT value FROM site_settings WHERE key = :key LIMIT 1');
        $stmt->execute(['key' => 'site.maintenance_bypass_token']);
        $expected = (string) ($stmt->fetchColumn() ?: '');

        if ($expected === '') {
            return JsonResponse::ok(['valid' => false])
                ->withHeader('Cache-Control', self::PRIVATE_CACHE_CONTROL);
        }

        return JsonResponse::ok(['valid' => hash_equals($expected, $token)])
            ->withHeader('Cache-Control', self::PRIVATE_CACHE_CONTROL);
    }

    /** PATCH /api/settings - admin only */
    public function update(Request $request): JsonResponse
    {
        if (!$this->hasPermission($request, Permission::SETTINGS_MANAGE)) {
            return JsonResponse::forbidden(['message' => 'Sem permissao para editar configuracoes.']);
        }

        $body = $request->json();
        if (!is_array($body) || empty($body)) {
            return JsonResponse::unprocessable(['errors' => ['_' => 'Nenhuma configuracao enviada.']]);
        }

        $stmt = $this->pdo->prepare(
            'INSERT INTO site_settings (key, value, updated_at)
             VALUES (:key, :value, NOW())
             ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()'
        );

        $saved = [];
        foreach ($body as $key => $value) {
            if (!in_array($key, self::ALLOWED_KEYS, true)) {
                continue;
            }

            $stmt->execute(['key' => $key, 'value' => (string) $value]);
            $saved[$key] = (string) $value;
        }

        if (empty($saved)) {
            return JsonResponse::unprocessable(['errors' => ['_' => 'Nenhuma chave valida enviada.']]);
        }

        return JsonResponse::ok(['saved' => $saved, 'count' => count($saved)]);
    }

    /** @param string[] $keys */
    private function fetchSettingsByKeys(array $keys): array
    {
        if ($keys === []) {
            return [];
        }

        $placeholders = implode(', ', array_fill(0, count($keys), '?'));
        $stmt = $this->pdo->prepare("SELECT key, value FROM site_settings WHERE key IN ({$placeholders}) ORDER BY key");
        $stmt->execute(array_values($keys));

        $rows = $stmt->fetchAll(PDO::FETCH_KEY_PAIR);

        return is_array($rows) ? $rows : [];
    }

    private function hasPermission(Request $request, string $permission): bool
    {
        $actor = $request->authUser();
        if ($actor === null) {
            return false;
        }

        return in_array($permission, $actor['permissions'] ?? [], true);
    }
}
