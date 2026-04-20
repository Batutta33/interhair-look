<?php

declare(strict_types=1);

namespace Interhair\Sales\Interface\Http;

use Interhair\Sales\Application\AppService\ListOrdersAppService;
use Interhair\Sales\Application\AppService\UpdateOrderStatusAppService;
use Interhair\Sales\Application\DTO\OrderOutput;
use Interhair\Sales\Domain\Contract\OrderRepositoryInterface;
use Interhair\Auth\Domain\ValueObject\Permission;
use Interhair\Shared\Domain\Exception\NotFoundException;
use Interhair\Shared\Domain\ValueObject\Uuid;
use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Infra\Http\Request;
use InvalidArgumentException;

final class OrderController
{
    public function __construct(
        private readonly ListOrdersAppService         $listService,
        private readonly UpdateOrderStatusAppService  $updateStatusService,
        private readonly OrderRepositoryInterface     $orderRepository
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->requirePermission($request, Permission::ORDERS_VIEW);

        $status = $request->query('status');
        $limit  = max(1, min(200, (int) ($request->query('limit', '50'))));
        $offset = max(0, (int) $request->query('offset', '0'));

        $result = $this->listService->execute($status ?: null, $limit, $offset);

        return JsonResponse::ok($result);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $this->requirePermission($request, Permission::ORDERS_VIEW);

        try {
            $order = $this->orderRepository->findById(Uuid::from($id));

            if ($order === null) {
                return JsonResponse::notFound(['message' => "Pedido '{$id}' não encontrado."]);
            }

            return JsonResponse::ok(OrderOutput::fromAggregate($order));
        } catch (InvalidArgumentException $e) {
            return JsonResponse::badRequest(['message' => $e->getMessage()]);
        }
    }

    public function updateStatus(Request $request, string $id): JsonResponse
    {
        $this->requirePermission($request, Permission::ORDERS_MANAGE);

        $body  = $request->json();
        $actor = $request->authUser();

        try {
            $output = $this->updateStatusService->execute(
                orderId:    $id,
                newStatus:  $body['status'] ?? '',
                notes:      isset($body['notes']) ? (string) $body['notes'] : null,
                actorId:    $actor['sub']      ?? null,
                actorEmail: $actor['email']    ?? null,
                actorName:  $actor['fullName'] ?? null,
            );

            return JsonResponse::ok($output);
        } catch (NotFoundException $e) {
            return JsonResponse::notFound(['message' => $e->getMessage()]);
        } catch (InvalidArgumentException $e) {
            return JsonResponse::unprocessable(['message' => $e->getMessage()]);
        }
    }

    public function customers(Request $request): JsonResponse
    {
        $this->requirePermission($request, Permission::CUSTOMERS_VIEW);

        $limit  = max(1, min(200, (int) ($request->query('limit', '50'))));
        $offset = max(0, (int) $request->query('offset', '0'));

        $customers = $this->orderRepository->customers($limit, $offset);

        return JsonResponse::ok([
            'data'  => $customers,
            'total' => count($customers),
        ]);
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
