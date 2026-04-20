<?php

declare(strict_types=1);

namespace Interhair\Admin\Interface\Http;

use Interhair\Admin\Application\QueryService\DashboardQueryService;
use Interhair\Auth\Domain\ValueObject\Permission;
use Interhair\Shared\Domain\Exception\UnauthorizedException;
use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Infra\Http\Request;

final class DashboardController
{
    public function __construct(
        private readonly DashboardQueryService $dashboardQueryService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->requirePermission($request, Permission::REPORTS_VIEW);

        $metrics = $this->dashboardQueryService->execute();

        return JsonResponse::ok($metrics);
    }

    private function requirePermission(Request $request, string $permission): void
    {
        $perms = $request->authUser()['permissions'] ?? [];

        if (!in_array($permission, $perms, true)) {
            throw new UnauthorizedException("Permissão insuficiente: {$permission}");
        }
    }
}
