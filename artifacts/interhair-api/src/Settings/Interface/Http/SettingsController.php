<?php

declare(strict_types=1);

namespace Interhair\Settings\Interface\Http;

use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Infra\Http\Request;
use PDO;

final class SettingsController
{
    private const PUBLIC_CACHE_CONTROL = 'public, max-age=60, stale-while-revalidate=300';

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
        // Maintenance / dev mode
        'site.maintenance_mode',
        'site.maintenance_message',
        'site.maintenance_end_time',
        'site.maintenance_bypass_token',
        'site.site_status',
        'site.dev_message',
        // Homepage / Hero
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

    /** GET /api/settings — public, returns all settings as flat key→value object */
    public function index(): JsonResponse
    {
        $rows = $this->pdo
            ->query('SELECT key, value FROM site_settings ORDER BY key')
            ->fetchAll(PDO::FETCH_KEY_PAIR);

        return JsonResponse::ok($rows)
            ->withHeader('Cache-Control', self::PUBLIC_CACHE_CONTROL);
    }

    /** PATCH /api/settings — admin, requires settings:manage */
    public function update(Request $request): JsonResponse
    {
        $actor = $request->authUser();
        if (!$actor || !in_array('settings:manage', $actor['permissions'] ?? [], true)) {
            return JsonResponse::forbidden(['message' => 'Sem permissão para editar configurações.']);
        }

        $body = $request->json();
        if (!is_array($body) || empty($body)) {
            return JsonResponse::unprocessable(['errors' => ['_' => 'Nenhuma configuração enviada.']]);
        }

        $stmt = $this->pdo->prepare(
            'INSERT INTO site_settings (key, value, updated_at)
             VALUES (:key, :value, NOW())
             ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()'
        );

        $saved = [];
        foreach ($body as $key => $value) {
            if (!in_array($key, self::ALLOWED_KEYS, true)) continue;
            $stmt->execute(['key' => $key, 'value' => (string) $value]);
            $saved[$key] = (string) $value;
        }

        if (empty($saved)) {
            return JsonResponse::unprocessable(['errors' => ['_' => 'Nenhuma chave válida enviada.']]);
        }

        return JsonResponse::ok(['saved' => $saved, 'count' => count($saved)]);
    }
}
