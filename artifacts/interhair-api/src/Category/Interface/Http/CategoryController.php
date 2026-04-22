<?php

declare(strict_types=1);

namespace Interhair\Category\Interface\Http;

use Interhair\Category\Application\AppService\CreateCategoryAppService;
use Interhair\Category\Application\AppService\DeleteCategoryAppService;
use Interhair\Category\Application\AppService\ListCategoriesAppService;
use Interhair\Category\Application\AppService\UpdateCategoryAppService;
use Interhair\Category\Application\DTO\CategoryOutput;
use Interhair\Category\Application\DTO\CreateCategoryInput;
use Interhair\Category\Application\DTO\UpdateCategoryInput;
use Interhair\Category\Domain\Contract\CategoryRepositoryInterface;
use Interhair\Auth\Domain\ValueObject\Permission;
use Interhair\Shared\Domain\Exception\NotFoundException;
use Interhair\Shared\Domain\ValueObject\Uuid;
use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Infra\Http\Request;
use DomainException;
use InvalidArgumentException;

final class CategoryController
{
    private const PUBLIC_CACHE_CONTROL = 'public, max-age=300, stale-while-revalidate=900';

    public function __construct(
        private readonly CreateCategoryAppService    $createService,
        private readonly UpdateCategoryAppService    $updateService,
        private readonly ListCategoriesAppService    $listService,
        private readonly DeleteCategoryAppService    $deleteService,
        private readonly CategoryRepositoryInterface $repository
    ) {}

    /** GET /api/categories — public */
    public function publicIndex(Request $request): JsonResponse
    {
        $result = $this->listService->execute(onlyActive: true);

        return JsonResponse::ok($result)
            ->withHeader('Cache-Control', self::PUBLIC_CACHE_CONTROL);
    }

    /** GET /api/admin/categories — admin */
    public function index(Request $request): JsonResponse
    {
        $result = $this->listService->execute(onlyActive: false);

        return JsonResponse::ok($result);
    }

    /** POST /api/admin/categories */
    public function store(Request $request): JsonResponse
    {
        $this->requirePermission($request, Permission::PRODUCTS_MANAGE);

        $body = $request->json();
        $user = $request->authUser();

        try {
            $output = $this->createService->execute(new CreateCategoryInput(
                name:        (string) ($body['name']        ?? ''),
                slug:        isset($body['slug']) && $body['slug'] !== '' ? (string) $body['slug'] : null,
                description: (string) ($body['description'] ?? ''),
                sortOrder:   (int)    ($body['sortOrder']   ?? 0),
                userId:      $user['sub']      ?? null,
                userEmail:   $user['email']    ?? null,
                userName:    $user['fullName'] ?? null
            ));

            return JsonResponse::created(get_object_vars($output));
        } catch (DomainException | InvalidArgumentException $e) {
            return JsonResponse::unprocessable(['message' => $e->getMessage()]);
        }
    }

    /** PATCH /api/admin/categories/{id} */
    public function update(Request $request, string $id): JsonResponse
    {
        $this->requirePermission($request, Permission::PRODUCTS_MANAGE);

        $body = $request->json();
        $user = $request->authUser();

        try {
            $output = $this->updateService->execute(new UpdateCategoryInput(
                id:          $id,
                name:        isset($body['name'])        ? (string) $body['name']        : null,
                slug:        isset($body['slug'])        ? (string) $body['slug']        : null,
                description: isset($body['description']) ? (string) $body['description'] : null,
                sortOrder:   isset($body['sortOrder'])   ? (int)    $body['sortOrder']   : null,
                active:      array_key_exists('active', $body) ? (bool) $body['active'] : null,
                userId:      $user['sub']      ?? null,
                userEmail:   $user['email']    ?? null,
                userName:    $user['fullName'] ?? null
            ));

            return JsonResponse::ok(get_object_vars($output));
        } catch (NotFoundException $e) {
            return JsonResponse::notFound(['message' => $e->getMessage()]);
        } catch (DomainException | InvalidArgumentException $e) {
            return JsonResponse::unprocessable(['message' => $e->getMessage()]);
        }
    }

    /** DELETE /api/admin/categories/{id} */
    public function destroy(Request $request, string $id): JsonResponse
    {
        $this->requirePermission($request, Permission::PRODUCTS_MANAGE);

        $user = $request->authUser();

        try {
            $this->deleteService->execute(
                id:        $id,
                userId:    $user['sub']      ?? null,
                userEmail: $user['email']    ?? null,
                userName:  $user['fullName'] ?? null
            );

            return JsonResponse::noContent();
        } catch (NotFoundException $e) {
            return JsonResponse::notFound(['message' => $e->getMessage()]);
        } catch (InvalidArgumentException $e) {
            return JsonResponse::badRequest(['message' => $e->getMessage()]);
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
