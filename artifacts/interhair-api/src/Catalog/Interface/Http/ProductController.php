<?php

declare(strict_types=1);

namespace Interhair\Catalog\Interface\Http;

use Interhair\Catalog\Application\AppService\CreateProductAppService;
use Interhair\Catalog\Application\AppService\DeleteProductAppService;
use Interhair\Catalog\Application\AppService\ListProductsAppService;
use Interhair\Catalog\Application\AppService\UpdateProductAppService;
use Interhair\Catalog\Application\DTO\CreateProductInput;
use Interhair\Catalog\Application\DTO\ProductOutput;
use Interhair\Catalog\Application\DTO\UpdateProductInput;
use Interhair\Catalog\Domain\Contract\ProductRepositoryInterface;
use Interhair\Catalog\Domain\Aggregate\Product;
use Interhair\Auth\Domain\ValueObject\Permission;
use Interhair\Shared\Domain\Exception\NotFoundException;
use Interhair\Shared\Domain\ValueObject\Uuid;
use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Infra\Http\Request;
use DomainException;
use InvalidArgumentException;

final class ProductController
{
    private const LIST_CACHE_CONTROL = 'public, max-age=60, stale-while-revalidate=300';
    private const ITEM_CACHE_CONTROL = 'public, max-age=120, stale-while-revalidate=600';

    public function __construct(
        private readonly CreateProductAppService    $createService,
        private readonly ListProductsAppService     $listService,
        private readonly UpdateProductAppService    $updateService,
        private readonly DeleteProductAppService    $deleteService,
        private readonly ProductRepositoryInterface $productRepository
    ) {}

    public function index(Request $request): JsonResponse
    {
        $category   = $request->query('category');
        $onlyActive = $request->query('active') === 'true';
        $limit      = max(1, min(200, (int) ($request->query('limit', '100'))));
        $offset     = max(0, (int) $request->query('offset', '0'));

        try {
            $result = $this->listService->execute($category, $onlyActive, $limit, $offset);

            $response = JsonResponse::ok($result);
            if ($onlyActive) {
                $response = $response->withHeader('Cache-Control', self::LIST_CACHE_CONTROL);
            }

            return $response;
        } catch (InvalidArgumentException $e) {
            return JsonResponse::badRequest(['message' => $e->getMessage()]);
        }
    }

    public function show(Request $request, string $id): JsonResponse
    {
        try {
            $product = $this->productRepository->findById(Uuid::from($id));

            if ($product === null) {
                return JsonResponse::notFound(['message' => "Produto '{$id}' não encontrado."]);
            }

            return JsonResponse::ok(ProductOutput::fromAggregate($product))
                ->withHeader('Cache-Control', self::ITEM_CACHE_CONTROL);
        } catch (InvalidArgumentException $e) {
            return JsonResponse::badRequest(['message' => $e->getMessage()]);
        }
    }

    public function showBySlug(Request $request, string $slug): JsonResponse
    {
        $product = $this->productRepository->findBySlug($slug);

        if ($product === null) {
            return JsonResponse::notFound(['message' => "Produto '{$slug}' não encontrado."]);
        }

        return JsonResponse::ok(ProductOutput::fromAggregate($product))
            ->withHeader('Cache-Control', self::ITEM_CACHE_CONTROL);
    }

    public function store(Request $request): JsonResponse
    {
        $this->requirePermission($request, Permission::PRODUCTS_MANAGE);

        $body = $request->json();

        try {
            $user   = $request->authUser();
            $output = $this->createService->execute(
                new CreateProductInput(
                    name:          $body['name']          ?? '',
                    description:   $body['description']   ?? '',
                    price:         (float) ($body['price'] ?? 0),
                    originalPrice: isset($body['originalPrice']) ? (float) $body['originalPrice'] : null,
                    category:      $body['category']      ?? '',
                    stock:         (int) ($body['stock']  ?? 0),
                    images:        $body['images']        ?? []
                ),
                userId:    $user['sub']      ?? null,
                userEmail: $user['email']    ?? null,
                userName:  $user['fullName'] ?? null,
            );

            return JsonResponse::created($output);
        } catch (DomainException | InvalidArgumentException $e) {
            return JsonResponse::unprocessable(['message' => $e->getMessage()]);
        }
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $this->requirePermission($request, Permission::PRODUCTS_MANAGE);

        $body = $request->json();

        try {
            $product = $this->productRepository->findById(Uuid::from($id));

            if ($product === null) {
                return JsonResponse::notFound(['message' => "Produto '{$id}' não encontrado."]);
            }

            $user   = $request->authUser();
            $output = $this->updateService->execute(
                $id,
                new UpdateProductInput(
                    name:          $body['name']          ?? $product->name()->value(),
                    description:   $body['description']   ?? $product->description(),
                    price:         (float) ($body['price'] ?? $product->price()->decimal()),
                    originalPrice: array_key_exists('originalPrice', $body) ? ($body['originalPrice'] !== null ? (float) $body['originalPrice'] : null) : $product->originalPrice()?->decimal(),
                    category:      $body['category']      ?? $product->category()->value(),
                    stock:         (int) ($body['stock']  ?? $product->stock()),
                    images:        $body['images']        ?? $product->images(),
                    active:        array_key_exists('active', $body) ? (bool) $body['active'] : null
                ),
                userId:    $user['sub']      ?? null,
                userEmail: $user['email']    ?? null,
                userName:  $user['fullName'] ?? null,
            );

            return JsonResponse::ok($output);
        } catch (DomainException | InvalidArgumentException | NotFoundException $e) {
            return JsonResponse::unprocessable(['message' => $e->getMessage()]);
        }
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $this->requirePermission($request, Permission::PRODUCTS_MANAGE);

        $actor = $request->authUser();

        try {
            $this->deleteService->execute(
                productId:  $id,
                actorId:    $actor['sub']      ?? null,
                actorEmail: $actor['email']    ?? null,
                actorName:  $actor['fullName'] ?? null,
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
