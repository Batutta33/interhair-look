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
    private const REPORT_WINDOW_SECONDS = 300;
    private const REPORT_MAX_PER_WINDOW = 30;

    public function __construct(
        private readonly PDO $pdo,
        private readonly ErrorLoggerService $logger,
    ) {}

    public function index(Request $request): JsonResponse
    {
        if (!$this->isAllowed($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissao.']);
        }

        $params = $_GET;

        $level  = $params['level']  ?? '';
        $source = $params['source'] ?? '';
        $search = $params['search'] ?? '';
        $page   = max(1, (int) ($params['page'] ?? 1));

        $where  = ['1=1'];
        $bind   = [];

        if ($level) {
            $where[] = 'level = :level';
            $bind['level'] = $level;
        }
        if ($source) {
            $where[] = 'source ILIKE :source';
            $bind['source'] = "%$source%";
        }
        if ($search) {
            $where[] = '(message ILIKE :search OR source ILIKE :search2)';
            $bind['search'] = "%$search%";
            $bind['search2'] = "%$search%";
        }

        $whereSQL = implode(' AND ', $where);
        $offset = ($page - 1) * self::PER_PAGE;

        $countStmt = $this->pdo->prepare("SELECT COUNT(*) FROM system_errors WHERE $whereSQL");
        $countStmt->execute($bind);
        $total = (int) $countStmt->fetchColumn();

        $statsRows = $this->pdo
            ->query('SELECT level, COUNT(*) as cnt FROM system_errors GROUP BY level')
            ->fetchAll(PDO::FETCH_ASSOC);
        $stats = ['critical' => 0, 'error' => 0, 'warning' => 0, 'info' => 0, 'total' => $total];
        foreach ($statsRows as $row) {
            $stats[$row['level']] = (int) $row['cnt'];
        }

        $newCount = (int) $this->pdo
            ->query("SELECT COUNT(*) FROM system_errors WHERE created_at > NOW() - INTERVAL '24 hours'")
            ->fetchColumn();
        $stats['new_24h'] = $newCount;

        $dataStmt = $this->pdo->prepare(
            "SELECT id, level, source, message, request_uri, request_method, ip, created_at
               FROM system_errors WHERE $whereSQL
              ORDER BY created_at DESC
              LIMIT :limit OFFSET :offset"
        );
        $dataStmt->bindValue(':limit', self::PER_PAGE, PDO::PARAM_INT);
        $dataStmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        foreach ($bind as $k => $v) {
            $dataStmt->bindValue(":$k", $v);
        }
        $dataStmt->execute();

        $rows = $dataStmt->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as &$row) {
            $row['id'] = (int) $row['id'];
        }

        return JsonResponse::ok([
            'data' => $rows,
            'stats' => $stats,
            'meta' => [
                'page' => $page,
                'per_page' => self::PER_PAGE,
                'total' => $total,
                'last_page' => max(1, (int) ceil($total / self::PER_PAGE)),
            ],
        ]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        if (!$this->isAllowed($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissao.']);
        }

        $stmt = $this->pdo->prepare('SELECT * FROM system_errors WHERE id = :id');
        $stmt->execute(['id' => (int) $id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$row) {
            return JsonResponse::notFound(['message' => 'Erro nao encontrado.']);
        }

        $row['id'] = (int) $row['id'];
        $row['context'] = json_decode($row['context'] ?? '{}', true) ?? [];

        return JsonResponse::ok($row);
    }

    public function destroy(Request $request): JsonResponse
    {
        if (!$this->isAllowed($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissao.']);
        }

        $body  = $request->json();
        $ids   = $body['ids'] ?? [];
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

    public function destroyOne(Request $request, string $id): JsonResponse
    {
        if (!$this->isAllowed($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissao.']);
        }

        $stmt = $this->pdo->prepare('DELETE FROM system_errors WHERE id = :id');
        $stmt->execute(['id' => (int) $id]);

        return JsonResponse::ok(['deleted' => $stmt->rowCount()]);
    }

    public function report(Request $request): JsonResponse
    {
        $body = $request->json();

        $message  = mb_substr(trim((string) ($body['message'] ?? '')), 0, 2000);
        $source   = mb_substr(trim((string) ($body['source'] ?? 'frontend')), 0, 120);
        $stack    = mb_substr(trim((string) ($body['stack'] ?? '')), 0, 10000);
        $context  = is_array($body['context'] ?? null) ? $body['context'] : [];
        $level    = in_array($body['level'] ?? '', ['error', 'warning', 'info', 'critical'], true)
            ? $body['level']
            : 'error';
        $clientIp = $request->clientIp();

        if ($message === '') {
            return JsonResponse::unprocessable(['message' => 'Mensagem obrigatoria.']);
        }

        if ($this->isReportRateLimited($clientIp)) {
            header('Retry-After: 300');
            return JsonResponse::tooManyRequests([
                'message' => 'Muitos relatos de erro deste IP. Tente novamente em alguns minutos.',
            ]);
        }

        $this->logger->log(
            level: $level,
            source: $source !== '' ? $source : 'frontend',
            message: $message,
            context: $context,
            stackTrace: $stack,
            requestUri: $_SERVER['REQUEST_URI'] ?? '',
            requestMethod: 'REPORT',
            ip: $clientIp,
            userAgent: $_SERVER['HTTP_USER_AGENT'] ?? '',
        );

        return JsonResponse::created(['logged' => true]);
    }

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

    private function isAllowed(Request $request): bool
    {
        $user = $request->authUser();
        if (!$user) {
            return false;
        }

        $perms = $user['permissions'] ?? [];

        return in_array('settings:manage', $perms, true)
            || in_array('reports:view', $perms, true)
            || ($user['role'] ?? '') === 'super_admin';
    }

    private function isReportRateLimited(string $ip): bool
    {
        $stmt = $this->pdo->prepare(
            'SELECT COUNT(*) FROM system_errors
             WHERE source = :source
               AND ip = :ip
               AND created_at > NOW() - INTERVAL \'" . self::REPORT_WINDOW_SECONDS . " seconds\''
        );
        $stmt->execute([
            'source' => 'frontend',
            'ip' => $ip,
        ]);

        return (int) $stmt->fetchColumn() >= self::REPORT_MAX_PER_WINDOW;
    }
}
