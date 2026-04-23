<?php

declare(strict_types=1);

namespace Interhair\Content\Interface\Http;

use Interhair\Auth\Domain\ValueObject\Permission;
use Interhair\Content\Application\AppService\CreateVideoAppService;
use Interhair\Content\Application\AppService\GetVideoStreamAppService;
use Interhair\Content\Application\AppService\ListVideosAppService;
use Interhair\Content\Application\AppService\UpdateVideoAppService;
use Interhair\Content\Application\DTO\VideoOutput;
use Interhair\Content\Domain\Contract\VideoRepositoryInterface;
use Interhair\Shared\Domain\Exception\NotFoundException;
use Interhair\Shared\Domain\ValueObject\Uuid;
use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Infra\Http\Request;
use DomainException;

final class VideoController
{
    private const PUBLIC_CACHE_CONTROL = 'public, max-age=120, stale-while-revalidate=600';

    public function __construct(
        private readonly CreateVideoAppService     $createAppService,
        private readonly UpdateVideoAppService     $updateAppService,
        private readonly ListVideosAppService      $listAppService,
        private readonly GetVideoStreamAppService  $streamAppService,
        private readonly VideoRepositoryInterface  $repository,
    ) {}

    /**
     * Public listing - all active videos.
     * Exclusive ones are returned with locked=true and embedUrl=null
     * unless the caller is authenticated with videos:exclusive permission.
     */
    public function publicIndex(Request $request): JsonResponse
    {
        $authorized = false;

        if ($request->isAuthenticated()) {
            $perms      = $request->authUser()['permissions'] ?? [];
            $authorized = in_array(Permission::VIDEOS_EXCLUSIVE, $perms, true);
        }

        $videos = $this->repository->findAll(onlyActive: true);
        $output = array_values(array_map(
            fn ($v) => VideoOutput::fromAggregatePublic($v, $authorized),
            $videos
        ));

        return JsonResponse::ok($output)
            ->withHeader('Cache-Control', self::PUBLIC_CACHE_CONTROL);
    }

    /**
     * Exclusive video stream endpoint.
     * Returns embedUrl only if authenticated + has videos:exclusive permission.
     * Free videos are accessible to everyone (no auth needed).
     */
    public function stream(Request $request, string $id): JsonResponse
    {
        $authorized = false;

        if ($request->isAuthenticated()) {
            $perms      = $request->authUser()['permissions'] ?? [];
            $authorized = in_array(Permission::VIDEOS_EXCLUSIVE, $perms, true);
        }

        try {
            $data = $this->streamAppService->execute($id, $authorized);
            return JsonResponse::ok($data);
        } catch (NotFoundException $e) {
            return JsonResponse::notFound(['message' => $e->getMessage()]);
        } catch (DomainException $e) {
            return JsonResponse::forbidden(['message' => $e->getMessage()]);
        } catch (\InvalidArgumentException $e) {
            return JsonResponse::badRequest(['message' => $e->getMessage()]);
        }
    }

    public function index(Request $request): JsonResponse
    {
        if (!$request->isAuthenticated()) {
            return JsonResponse::unauthorized(['message' => 'Nao autenticado.']);
        }
        if (!$this->canManageVideos($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissao para gerenciar videos.']);
        }

        $videos = $this->listAppService->execute(onlyActive: false);

        return JsonResponse::ok($videos);
    }

    public function store(Request $request): JsonResponse
    {
        if (!$request->isAuthenticated()) {
            return JsonResponse::unauthorized(['message' => 'Nao autenticado.']);
        }
        if (!$this->canManageVideos($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissao para gerenciar videos.']);
        }

        $body = $request->json();
        $user = $request->authUser();

        try {
            $output = $this->createAppService->execute(
                title:       $body['title']       ?? '',
                youtubeId:   $body['youtubeId']   ?? '',
                description: $body['description'] ?? '',
                accessLevel: $body['accessLevel'] ?? 'free',
                sortOrder:   (int) ($body['sortOrder'] ?? 0),
                userId:      $user['sub']      ?? null,
                userEmail:   $user['email']    ?? null,
                userName:    $user['fullName'] ?? null,
            );

            return JsonResponse::created(['data' => $output]);
        } catch (\InvalidArgumentException $e) {
            return JsonResponse::unprocessable(['message' => $e->getMessage()]);
        }
    }

    public function update(Request $request, string $id): JsonResponse
    {
        if (!$request->isAuthenticated()) {
            return JsonResponse::unauthorized(['message' => 'Nao autenticado.']);
        }
        if (!$this->canManageVideos($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissao para gerenciar videos.']);
        }

        $body = $request->json();
        $user = $request->authUser();

        try {
            $output = $this->updateAppService->execute(
                id:        $id,
                fields:    $body,
                userId:    $user['sub']      ?? null,
                userEmail: $user['email']    ?? null,
                userName:  $user['fullName'] ?? null,
            );

            return JsonResponse::ok($output);
        } catch (\RuntimeException $e) {
            $code = $e->getCode();
            return match ($code) {
                404     => JsonResponse::notFound(['message' => $e->getMessage()]),
                default => JsonResponse::unprocessable(['message' => $e->getMessage()]),
            };
        } catch (\InvalidArgumentException $e) {
            return JsonResponse::unprocessable(['message' => $e->getMessage()]);
        }
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        if (!$request->isAuthenticated()) {
            return JsonResponse::unauthorized(['message' => 'Nao autenticado.']);
        }
        if (!$this->canManageVideos($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissao para gerenciar videos.']);
        }

        try {
            $uuid = Uuid::from($id);
            $this->repository->delete($uuid);

            return JsonResponse::noContent();
        } catch (\InvalidArgumentException $e) {
            return JsonResponse::badRequest(['message' => $e->getMessage()]);
        }
    }

    private function canManageVideos(Request $request): bool
    {
        $permissions = $request->authUser()['permissions'] ?? [];

        return in_array(Permission::VIDEOS_MANAGE, $permissions, true)
            || in_array(Permission::SETTINGS_MANAGE, $permissions, true);
    }
}
