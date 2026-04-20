<?php

declare(strict_types=1);

namespace Interhair\Audit\Interface\Http;

use Interhair\Audit\Application\AppService\ListAuditLogsAppService;
use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Infra\Http\Request;

final class AuditLogController
{
    public function __construct(
        private readonly ListAuditLogsAppService $listAppService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        if (!$request->isAuthenticated()) {
            return JsonResponse::unauthorized(['message' => 'Não autenticado.']);
        }

        $permissions = $request->authUser()['permissions'] ?? [];
        if (!in_array('reports:view', $permissions, true) && !in_array('settings:manage', $permissions, true)) {
            return JsonResponse::forbidden(['message' => 'Sem permissão.']);
        }

        $action   = $request->query('action') ?: null;
        $resource = $request->query('resource') ?: null;
        $limit    = max(1, min(100, (int) ($request->query('limit', 50))));
        $offset   = max(0, (int) ($request->query('offset', 0)));

        try {
            $result = $this->listAppService->execute(
                action:   $action,
                resource: $resource,
                limit:    $limit,
                offset:   $offset,
            );

            return JsonResponse::ok($result);
        } catch (\ValueError $e) {
            return JsonResponse::badRequest(['message' => 'Filtro inválido: ' . $e->getMessage()]);
        }
    }
}
