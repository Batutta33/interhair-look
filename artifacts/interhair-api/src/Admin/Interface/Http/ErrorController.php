<?php

declare(strict_types=1);

namespace Interhair\Admin\Interface\Http;

use Interhair\Admin\Infra\Logger\ErrorLoggerService;
use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Infra\Http\Request;
use PDO;

final class ErrorController
{
    private const PER_PAGE = 30;

    public function __construct(
        private readonly PDO              $pdo,
        private readonly ErrorLoggerService $logger,
    ) {}

    /* ─── GET /api/errors ────────────────────────────────────────────────── */
    public function index(Request $request): JsonResponse
    {
        if (!$this->isAllowed($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissão.']);
        }

        $body   = $request->json();
        $params = $_GET;

        $level  = $params['level']  ?? '';
        $source = $params['source'] ?? '';
        $search = $params['search'] ?? '';
        $page   = max(1, (int) ($params['page'] ?? 1));

        $where  = ['1=1'];
        $bind   = [];

        if ($level)  { $where[] = 'level = :level';             $bind['level']  = $level; }
        if ($source) { $where[] = 'source ILIKE :source';       $bind['source'] = "%$source%"; }
        if ($search) {
            $where[] = '(message ILIKE :search OR source ILIKE :search2)';
            $bind['search']  = "%$search%";
            $bind['search2'] = "%$search%";
        }

        $whereSQL = implode(' AND ', $where);
        $offset   = ($page - 1) * self::PER_PAGE;

        // Total count
        $countStmt = $this->pdo->prepare("SELECT COUNT(*) FROM system_errors WHERE $whereSQL");
        $countStmt->execute($bind);
        $total = (int) $countStmt->fetchColumn();

        // Stats by level
        $statsRows = $this->pdo->query(
            "SELECT level, COUNT(*) as cnt FROM system_errors GROUP BY level"
        )->fetchAll(PDO::FETCH_ASSOC);
        $stats = ['critical' => 0, 'error' => 0, 'warning' => 0, 'info' => 0, 'total' => $total];
        foreach ($statsRows as $r) {
            $stats[$r['level']] = (int) $r['cnt'];
        }

        // Count new (last 24h)
        $newCount = (int) $this->pdo
            ->query("SELECT COUNT(*) FROM system_errors WHERE created_at > NOW() - INTERVAL '24 hours'")
            ->fetchColumn();
        $stats['new_24h'] = $newCount;

        // Rows
        $dataStmt = $this->pdo->prepare(
            "SELECT id, level, source, message, request_uri, request_method, ip, created_at
               FROM system_errors WHERE $whereSQL
              ORDER BY created_at DESC
              LIMIT :limit OFFSET :offset"
        );
        $dataStmt->bindValue(':limit',  self::PER_PAGE, PDO::PARAM_INT);
        $dataStmt->bindValue(':offset', $offset,        PDO::PARAM_INT);
        foreach ($bind as $k => $v) $dataStmt->bindValue(":$k", $v);
        $dataStmt->execute();

        $rows = $dataStmt->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as &$r) $r['id'] = (int) $r['id'];

        return JsonResponse::ok([
            'data'  => $rows,
            'stats' => $stats,
            'meta'  => [
                'page'      => $page,
                'per_page'  => self::PER_PAGE,
                'total'     => $total,
                'last_page' => max(1, (int) ceil($total / self::PER_PAGE)),
            ],
        ]);
    }

    /* ─── GET /api/errors/{id} ───────────────────────────────────────────── */
    public function show(Request $request, string $id): JsonResponse
    {
        if (!$this->isAllowed($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissão.']);
        }

        $stmt = $this->pdo->prepare('SELECT * FROM system_errors WHERE id = :id');
        $stmt->execute(['id' => (int) $id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$row) return JsonResponse::notFound(['message' => 'Erro não encontrado.']);

        $row['id']      = (int) $row['id'];
        $row['context'] = json_decode($row['context'] ?? '{}', true) ?? [];

        return JsonResponse::ok($row);
    }

    /* ─── DELETE /api/errors ─────────────────────────────────────────────── */
    public function destroy(Request $request): JsonResponse
    {
        if (!$this->isAllowed($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissão.']);
        }

        $body  = $request->json();
        $ids   = $body['ids']  ?? [];
        $level = $body['level'] ?? '';

        if (!empty($ids) && is_array($ids)) {
            $placeholders = implode(',', array_fill(0, count($ids), '?'));
            $stmt = $this->pdo->prepare("DELETE FROM system_errors WHERE id IN ($placeholders)");
            $stmt->execute(array_values($ids));
            $deleted = $stmt->rowCount();
        } elseif ($level) {
            $stmt = $this->pdo->prepare('DELETE FROM system_errors WHERE level = :level');
            $stmt->execute(['level' => $level]);
            $deleted = $stmt->rowCount();
        } else {
            $deleted = (int) $this->pdo->exec('DELETE FROM system_errors');
        }

        return JsonResponse::ok(['deleted' => $deleted]);
    }

    /* ─── DELETE /api/errors/{id} ────────────────────────────────────────── */
    public function destroyOne(Request $request, string $id): JsonResponse
    {
        if (!$this->isAllowed($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissão.']);
        }

        $stmt = $this->pdo->prepare('DELETE FROM system_errors WHERE id = :id');
        $stmt->execute(['id' => (int) $id]);

        return JsonResponse::ok(['deleted' => $stmt->rowCount()]);
    }

    /* ─── POST /api/errors/report (public — frontend JS errors) ─────────── */
    public function report(Request $request): JsonResponse
    {
        $body = $request->json();

        $message   = trim((string) ($body['message']   ?? ''));
        $source    = trim((string) ($body['source']    ?? 'frontend'));
        $stack     = trim((string) ($body['stack']     ?? ''));
        $context   = is_array($body['context'] ?? null) ? $body['context'] : [];
        $level     = in_array($body['level'] ?? '', ['error','warning','info','critical'], true)
                     ? $body['level'] : 'error';

        if (!$message) return JsonResponse::unprocessable(['message' => 'Mensagem obrigatória.']);

        $this->logger->log(
            level:         $level,
            source:        $source ?: 'frontend',
            message:       $message,
            context:       $context,
            stackTrace:    $stack,
            requestUri:    $_SERVER['REQUEST_URI']    ?? '',
            requestMethod: 'REPORT',
            ip:            $_SERVER['REMOTE_ADDR']    ?? '',
            userAgent:     $_SERVER['HTTP_USER_AGENT'] ?? '',
        );

        return JsonResponse::created(['logged' => true]);
    }

    /* ─── GET /api/errors/count (for sidebar badge) ─────────────────────── */
    public function count(Request $request): JsonResponse
    {
        if (!$this->isAllowed($request)) {
            return JsonResponse::ok(['count' => 0]);
        }

        $count = (int) $this->pdo
            ->query("SELECT COUNT(*) FROM system_errors WHERE level IN ('critical','error')")
            ->fetchColumn();

        return JsonResponse::ok(['count' => $count]);
    }

    // ─── helpers ─────────────────────────────────────────────────────────────

    private function isAllowed(Request $request): bool
    {
        $user = $request->authUser();
        if (!$user) return false;
        $perms = $user['permissions'] ?? [];
        return in_array('settings:manage', $perms, true)
            || in_array('reports:view', $perms, true)
            || ($user['role'] ?? '') === 'super_admin';
    }
}
