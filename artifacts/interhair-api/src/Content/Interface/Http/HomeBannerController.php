<?php

declare(strict_types=1);

namespace Interhair\Content\Interface\Http;

use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Infra\Http\Request;
use PDO;

final class HomeBannerController
{
    private const PUBLIC_CACHE_CONTROL = 'public, max-age=120, stale-while-revalidate=600';

    public function __construct(private readonly PDO $pdo) {}

    /* ── Public: list active banners ──────────────────────────────────────── */

    public function publicIndex(): JsonResponse
    {
        $rows = $this->pdo
            ->query("SELECT * FROM home_banners WHERE active = true ORDER BY sort_order ASC, created_at ASC")
            ->fetchAll(PDO::FETCH_ASSOC);

        return JsonResponse::ok(['data' => array_map([$this, 'format'], $rows)])
            ->withHeader('Cache-Control', self::PUBLIC_CACHE_CONTROL);
    }

    /* ── Admin: list all banners ──────────────────────────────────────────── */

    public function index(Request $request): JsonResponse
    {
        $this->requirePermission($request);

        $rows = $this->pdo
            ->query("SELECT * FROM home_banners ORDER BY sort_order ASC, created_at ASC")
            ->fetchAll(PDO::FETCH_ASSOC);

        return JsonResponse::ok(['data' => array_map([$this, 'format'], $rows)]);
    }

    /* ── Admin: create banner ─────────────────────────────────────────────── */

    public function store(Request $request): JsonResponse
    {
        $this->requirePermission($request);

        $body = $request->json();
        $id   = \Ramsey\Uuid\Uuid::uuid4()->toString();
        $now  = date('Y-m-d H:i:s');

        $maxOrder = (int) $this->pdo->query("SELECT COALESCE(MAX(sort_order),0) FROM home_banners")->fetchColumn();

        $stmt = $this->pdo->prepare(
            'INSERT INTO home_banners (uuid, badge, title, subtitle, cta_text, cta_href, img_url, align, sort_order, active, created_at, updated_at)
             VALUES (:uuid,:badge,:title,:subtitle,:cta_text,:cta_href,:img_url,:align,:sort_order,:active,:now,:now)'
        );
        $stmt->execute([
            'uuid'       => $id,
            'badge'      => (string) ($body['badge']    ?? ''),
            'title'      => (string) ($body['title']    ?? ''),
            'subtitle'   => (string) ($body['subtitle'] ?? ''),
            'cta_text'   => (string) ($body['ctaText']  ?? ''),
            'cta_href'   => (string) ($body['ctaHref']  ?? '/'),
            'img_url'    => (string) ($body['imgUrl']   ?? ''),
            'align'      => in_array($body['align'] ?? 'left', ['left', 'right'], true) ? $body['align'] : 'left',
            'sort_order' => $maxOrder + 1,
            'active'     => isset($body['active']) && $body['active'] ? 'true' : 'true',
            'now'        => $now,
        ]);

        $row = $this->pdo->query("SELECT * FROM home_banners WHERE uuid = " . $this->pdo->quote($id))->fetch(PDO::FETCH_ASSOC);
        return JsonResponse::created($this->format($row));
    }

    /* ── Admin: update banner ─────────────────────────────────────────────── */

    public function update(Request $request, string $id): JsonResponse
    {
        $this->requirePermission($request);

        $body = $request->json();

        $fields = [];
        $params = ['uuid' => $id];

        $map = [
            'badge'     => 'badge',
            'title'     => 'title',
            'subtitle'  => 'subtitle',
            'ctaText'   => 'cta_text',
            'ctaHref'   => 'cta_href',
            'imgUrl'    => 'img_url',
            'align'     => 'align',
            'sortOrder' => 'sort_order',
            'active'    => 'active',
        ];

        foreach ($map as $jsonKey => $dbCol) {
            if (!array_key_exists($jsonKey, $body)) continue;
            $val = $body[$jsonKey];
            if ($dbCol === 'active') {
                $val = $val ? 'true' : 'false';
            } elseif ($dbCol === 'align') {
                $val = in_array($val, ['left', 'right'], true) ? $val : 'left';
            }
            $fields[] = "$dbCol = :$dbCol";
            $params[$dbCol] = $val;
        }

        if (empty($fields)) {
            return JsonResponse::unprocessable(['errors' => ['_' => 'Nenhum campo para atualizar.']]);
        }

        $fields[] = 'updated_at = NOW()';
        $this->pdo->prepare("UPDATE home_banners SET " . implode(', ', $fields) . " WHERE uuid = :uuid")->execute($params);

        $row = $this->pdo->query("SELECT * FROM home_banners WHERE uuid = " . $this->pdo->quote($id))->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            return JsonResponse::notFound(['message' => 'Banner não encontrado.']);
        }

        return JsonResponse::ok($this->format($row));
    }

    /* ── Admin: delete banner ─────────────────────────────────────────────── */

    public function destroy(Request $request, string $id): JsonResponse
    {
        $this->requirePermission($request);

        $affected = $this->pdo->prepare("DELETE FROM home_banners WHERE uuid = :uuid");
        $affected->execute(['uuid' => $id]);

        if ($affected->rowCount() === 0) {
            return JsonResponse::notFound(['message' => 'Banner não encontrado.']);
        }

        return JsonResponse::ok(['message' => 'Banner removido.']);
    }

    /* ── Admin: reorder banners ───────────────────────────────────────────── */

    public function reorder(Request $request): JsonResponse
    {
        $this->requirePermission($request);

        $body = $request->json();
        $ids  = $body['ids'] ?? [];

        if (!is_array($ids)) {
            return JsonResponse::badRequest(['message' => 'ids deve ser um array.']);
        }

        $stmt = $this->pdo->prepare("UPDATE home_banners SET sort_order = :order, updated_at = NOW() WHERE uuid = :uuid");
        foreach ($ids as $order => $id) {
            $stmt->execute(['order' => $order, 'uuid' => $id]);
        }

        return JsonResponse::ok(['message' => 'Ordem atualizada.']);
    }

    /* ── Helpers ──────────────────────────────────────────────────────────── */

    private function requirePermission(Request $request): void
    {
        $actor = $request->authUser();
        if (!$actor || !in_array('settings:manage', $actor['permissions'] ?? [], true)) {
            throw new \RuntimeException('Sem permissão.', 403);
        }
    }

    private function format(array $row): array
    {
        return [
            'id'        => $row['uuid'],
            'badge'     => $row['badge'],
            'title'     => $row['title'],
            'subtitle'  => $row['subtitle'],
            'ctaText'   => $row['cta_text'],
            'ctaHref'   => $row['cta_href'],
            'imgUrl'    => $row['img_url'],
            'align'     => $row['align'],
            'sortOrder' => (int) $row['sort_order'],
            'active'    => (bool) ($row['active'] === 'true' || $row['active'] === true || $row['active'] === 1 || $row['active'] === 't'),
            'createdAt' => $row['created_at'],
        ];
    }
}
