<?php

declare(strict_types=1);

namespace Interhair\Auth\Interface\Http;

use Interhair\Auth\Application\AppService\ActivateUserAppService;
use Interhair\Auth\Application\AppService\CreateUserAppService;
use Interhair\Auth\Application\AppService\DeactivateUserAppService;
use Interhair\Auth\Application\AppService\GrantUserPermissionAppService;
use Interhair\Auth\Application\AppService\ListUsersAppService;
use Interhair\Auth\Application\AppService\UpdateUserAppService;
use Interhair\Auth\Application\DTO\CreateUserInput;
use Interhair\Auth\Domain\Contract\UserRepositoryInterface;
use Interhair\Auth\Domain\ValueObject\Permission;
use Interhair\Shared\Domain\Exception\NotFoundException;
use Interhair\Shared\Domain\ValueObject\Uuid;
use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Infra\Http\Request;
use DomainException;
use InvalidArgumentException;

final class UserController
{
    public function __construct(
        private readonly CreateUserAppService         $createUserService,
        private readonly ListUsersAppService          $listUsersService,
        private readonly ActivateUserAppService       $activateUserService,
        private readonly DeactivateUserAppService     $deactivateUserService,
        private readonly UpdateUserAppService         $updateUserService,
        private readonly GrantUserPermissionAppService $grantPermissionService,
        private readonly UserRepositoryInterface      $userRepository
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->requirePermission($request, Permission::USERS_VIEW);

        $limit  = max(1, min(100, (int) ($request->query('limit', '50'))));
        $offset = max(0, (int) $request->query('offset', '0'));

        $result = $this->listUsersService->execute($limit, $offset);

        return JsonResponse::ok($result);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $this->requirePermission($request, Permission::USERS_VIEW);

        try {
            $uuid = Uuid::from($id);
        } catch (InvalidArgumentException) {
            return JsonResponse::badRequest(['message' => 'ID inválido.']);
        }

        $user = $this->userRepository->findById($uuid);

        if ($user === null) {
            return JsonResponse::notFound(['message' => 'Usuário não encontrado.']);
        }

        return JsonResponse::ok(\Interhair\Auth\Application\DTO\UserOutput::fromEntity($user));
    }

    public function store(Request $request): JsonResponse
    {
        $this->requirePermission($request, Permission::USERS_MANAGE);

        $body = $request->json();

        try {
            $creator = $request->authUser();
            $output  = $this->createUserService->execute(
                new CreateUserInput(
                    email:    $body['email']    ?? '',
                    fullName: $body['fullName'] ?? '',
                    password: $body['password'] ?? '',
                    role:     $body['role']     ?? 'viewer'
                ),
                creatorId:    $creator['sub']      ?? null,
                creatorEmail: $creator['email']    ?? null,
                creatorName:  $creator['fullName'] ?? null,
            );

            return JsonResponse::created($output);
        } catch (DomainException | InvalidArgumentException $e) {
            return JsonResponse::unprocessable(['message' => $e->getMessage()]);
        }
    }

    public function activate(Request $request, string $id): JsonResponse
    {
        $this->requirePermission($request, Permission::USERS_MANAGE);

        $actor = $request->authUser();

        try {
            $output = $this->activateUserService->execute(
                userId:     $id,
                actorId:    $actor['sub']      ?? null,
                actorEmail: $actor['email']    ?? null,
                actorName:  $actor['fullName'] ?? null,
            );

            return JsonResponse::ok($output);
        } catch (NotFoundException $e) {
            return JsonResponse::notFound(['message' => $e->getMessage()]);
        } catch (DomainException | InvalidArgumentException $e) {
            return JsonResponse::unprocessable(['message' => $e->getMessage()]);
        }
    }

    public function deactivate(Request $request, string $id): JsonResponse
    {
        $this->requirePermission($request, Permission::USERS_MANAGE);

        $actor = $request->authUser();

        try {
            $output = $this->deactivateUserService->execute(
                userId:     $id,
                actorId:    $actor['sub']      ?? null,
                actorEmail: $actor['email']    ?? null,
                actorName:  $actor['fullName'] ?? null,
            );

            return JsonResponse::ok($output);
        } catch (NotFoundException $e) {
            return JsonResponse::notFound(['message' => $e->getMessage()]);
        } catch (DomainException | InvalidArgumentException $e) {
            return JsonResponse::unprocessable(['message' => $e->getMessage()]);
        }
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $this->requirePermission($request, Permission::USERS_MANAGE);

        $actor = $request->authUser();
        $body  = $request->json();

        try {
            $output = $this->updateUserService->execute(
                userId:     $id,
                fullName:   isset($body['fullName'])  ? (string) $body['fullName']  : null,
                email:      isset($body['email'])     ? (string) $body['email']     : null,
                password:   isset($body['password'])  && $body['password'] !== '' ? (string) $body['password'] : null,
                role:       isset($body['role'])      ? (string) $body['role']      : null,
                actorId:    $actor['sub']      ?? '',
                actorEmail: $actor['email']    ?? '',
                actorName:  $actor['fullName'] ?? null,
                actorRole:  $actor['role']     ?? '',
            );

            return JsonResponse::ok($output);
        } catch (NotFoundException $e) {
            return JsonResponse::notFound(['message' => $e->getMessage()]);
        } catch (DomainException | InvalidArgumentException $e) {
            return JsonResponse::unprocessable(['message' => $e->getMessage()]);
        }
    }

    /**
     * PATCH /api/users/{id}/permissions/{permission}
     * Body: { "grant": true|false }
     */
    public function togglePermission(Request $request, string $userId, string $permission): JsonResponse
    {
        if (!$request->isAuthenticated()) {
            return JsonResponse::unauthorized(['message' => 'Não autenticado.']);
        }

        $actor      = $request->authUser();
        $body       = $request->json();
        $permission = urldecode($permission); // handles %3A → : if client URL-encodes the colon

        if (!isset($body['grant']) || !is_bool($body['grant'])) {
            return JsonResponse::badRequest(['message' => 'O campo "grant" (boolean) é obrigatório.']);
        }

        try {
            $output = $this->grantPermissionService->execute(
                targetUserId: $userId,
                permission:   $permission,
                grant:        (bool) $body['grant'],
                actorId:      $actor['sub']      ?? '',
                actorRole:    $actor['role']     ?? '',
                actorEmail:   $actor['email']    ?? null,
                actorName:    $actor['fullName'] ?? null,
            );

            return JsonResponse::ok($output);
        } catch (NotFoundException $e) {
            return JsonResponse::notFound(['message' => $e->getMessage()]);
        } catch (DomainException | InvalidArgumentException $e) {
            return JsonResponse::unprocessable(['message' => $e->getMessage()]);
        }
    }

    /** Returns the list of individually grantable permissions. */
    public function grantablePermissions(Request $request): JsonResponse
    {
        if (!$request->isAuthenticated()) {
            return JsonResponse::unauthorized(['message' => 'Não autenticado.']);
        }

        $this->requirePermission($request, Permission::USERS_MANAGE);

        return JsonResponse::ok([
            'permissions' => GrantUserPermissionAppService::grantable(),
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
