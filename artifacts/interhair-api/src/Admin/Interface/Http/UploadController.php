<?php

declare(strict_types=1);

namespace Interhair\Admin\Interface\Http;

use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Infra\Http\Request;
use PDO;

final class UploadController
{
    private const IMAGE_TYPES  = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    private const FAVICON_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/x-icon', 'image/vnd.microsoft.icon', 'image/svg+xml'];
    private const MAX_SIZE     = 5 * 1024 * 1024; // 5 MB
    private const UPLOAD_DIR   = __DIR__ . '/../../../../public/uploads/';

    public function __construct(private readonly PDO $pdo) {}

    /* ─── Generic Image Upload ───────────────────────────────────────────── */

    public function upload(Request $request): JsonResponse
    {
        if (!$request->isAuthenticated()) {
            return JsonResponse::unauthorized(['message' => 'Não autenticado.']);
        }

        return $this->saveFile('image', self::IMAGE_TYPES, null);
    }

    /* ─── Logo Upload ────────────────────────────────────────────────────── */

    public function logo(Request $request): JsonResponse
    {
        if (!$request->isAuthenticated()) {
            return JsonResponse::unauthorized(['message' => 'Não autenticado.']);
        }

        $result = $this->saveFile('file', self::IMAGE_TYPES, 'logo');
        if ($result->statusCode() === 200) {
            $data = $result->data();
            $this->saveSetting('site.logo_url', $data['url']);
        }
        return $result;
    }

    /* ─── Favicon Upload ─────────────────────────────────────────────────── */

    public function favicon(Request $request): JsonResponse
    {
        if (!$request->isAuthenticated()) {
            return JsonResponse::unauthorized(['message' => 'Não autenticado.']);
        }

        $result = $this->saveFile('file', self::FAVICON_TYPES, 'favicon');
        if ($result->statusCode() === 200) {
            $data = $result->data();
            $this->saveSetting('site.favicon_url', $data['url']);
        }
        return $result;
    }

    /* ─── Delete Logo / Favicon ──────────────────────────────────────────── */

    public function deleteLogo(Request $request): JsonResponse
    {
        if (!$request->isAuthenticated()) {
            return JsonResponse::unauthorized(['message' => 'Não autenticado.']);
        }
        $this->deleteUploadedFile('site.logo_url');
        return JsonResponse::ok(['message' => 'Logo removida.']);
    }

    public function deleteFavicon(Request $request): JsonResponse
    {
        if (!$request->isAuthenticated()) {
            return JsonResponse::unauthorized(['message' => 'Não autenticado.']);
        }
        $this->deleteUploadedFile('site.favicon_url');
        return JsonResponse::ok(['message' => 'Favicon removido.']);
    }

    /* ─── Hero Image Upload ───────────────────────────────────────────────── */

    public function heroImage(Request $request): JsonResponse
    {
        if (!$request->isAuthenticated()) {
            return JsonResponse::unauthorized(['message' => 'Não autenticado.']);
        }

        $result = $this->saveFile('image', self::IMAGE_TYPES, 'hero');
        if ($result->statusCode() === 200) {
            $data = $result->data();
            $this->saveSetting('home.hero_image_url', $data['url']);
        }
        return $result;
    }

    public function deleteHeroImage(Request $request): JsonResponse
    {
        if (!$request->isAuthenticated()) {
            return JsonResponse::unauthorized(['message' => 'Não autenticado.']);
        }
        $this->deleteUploadedFile('home.hero_image_url');
        return JsonResponse::ok(['message' => 'Foto do hero removida.']);
    }

    /* ─── Banner Image Upload ─────────────────────────────────────────────── */

    public function bannerImage(Request $request, string $bannerId): JsonResponse
    {
        if (!$request->isAuthenticated()) {
            return JsonResponse::unauthorized(['message' => 'Não autenticado.']);
        }

        $safe   = preg_replace('/[^a-zA-Z0-9\-]/', '', $bannerId);
        $result = $this->saveFile('image', self::IMAGE_TYPES, 'banner-' . $safe);
        if ($result->statusCode() === 200) {
            $data = $result->data();
            $url  = $data['url'];
            // persist the img_url in the home_banners table
            $stmt = $this->pdo->prepare(
                "UPDATE home_banners SET img_url = :url, updated_at = NOW() WHERE uuid = :uuid"
            );
            $stmt->execute(['url' => $url, 'uuid' => $bannerId]);
        }
        return $result;
    }

    public function deleteBannerImage(Request $request, string $bannerId): JsonResponse
    {
        if (!$request->isAuthenticated()) {
            return JsonResponse::unauthorized(['message' => 'Não autenticado.']);
        }

        // Get current img_url from banner
        $row = $this->pdo->prepare("SELECT img_url FROM home_banners WHERE uuid = :uuid");
        $row->execute(['uuid' => $bannerId]);
        $banner = $row->fetch(\PDO::FETCH_ASSOC);

        if ($banner && $banner['img_url']) {
            $path = parse_url($banner['img_url'], PHP_URL_PATH);
            $file = self::UPLOAD_DIR . basename((string) $path);
            if (file_exists($file)) @unlink($file);
        }

        $this->pdo->prepare("UPDATE home_banners SET img_url = '', updated_at = NOW() WHERE uuid = :uuid")->execute(['uuid' => $bannerId]);
        return JsonResponse::ok(['message' => 'Imagem do banner removida.']);
    }

    /* ─── Helpers ────────────────────────────────────────────────────────── */

    private function saveFile(string $field, array $allowedTypes, ?string $fixedBasename): JsonResponse
    {
        if (empty($_FILES[$field])) {
            return JsonResponse::badRequest(['message' => 'Nenhum arquivo enviado.']);
        }

        $file = $_FILES[$field];

        if ($file['error'] !== UPLOAD_ERR_OK) {
            return JsonResponse::badRequest(['message' => 'Erro no upload: código ' . $file['error']]);
        }

        if ($file['size'] > self::MAX_SIZE) {
            return JsonResponse::unprocessable(['message' => 'Arquivo muito grande. Máximo: 5 MB.']);
        }

        // Detect MIME with finfo; allow SVG by extension if needed
        $finfo    = new \finfo(FILEINFO_MIME_TYPE);
        $mimeType = $finfo->file($file['tmp_name']);

        // Fallback: some SVGs are detected as text/html or text/plain
        if (!in_array($mimeType, $allowedTypes, true)) {
            $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
            if ($ext === 'svg') {
                $mimeType = 'image/svg+xml';
            }
        }

        if (!in_array($mimeType, $allowedTypes, true)) {
            return JsonResponse::unprocessable(['message' => 'Tipo de arquivo não permitido.']);
        }

        $extension = match ($mimeType) {
            'image/jpeg'                      => 'jpg',
            'image/png'                       => 'png',
            'image/webp'                      => 'webp',
            'image/gif'                       => 'gif',
            'image/svg+xml'                   => 'svg',
            'image/x-icon',
            'image/vnd.microsoft.icon'        => 'ico',
            default                           => 'png',
        };

        if (!is_dir(self::UPLOAD_DIR)) {
            mkdir(self::UPLOAD_DIR, 0755, true);
        }

        // If fixedBasename is set, delete any previous file with that base name
        if ($fixedBasename !== null) {
            foreach (glob(self::UPLOAD_DIR . $fixedBasename . '.*') ?: [] as $old) {
                @unlink($old);
            }
            $filename = $fixedBasename . '.' . $extension;
        } else {
            $filename = bin2hex(random_bytes(16)) . '.' . $extension;
        }

        $destination = self::UPLOAD_DIR . $filename;

        if (!move_uploaded_file($file['tmp_name'], $destination)) {
            return JsonResponse::serverError(['message' => 'Falha ao salvar arquivo.']);
        }

        // Add cache-buster so browsers reload the file when it changes
        $url = '/uploads/' . $filename . '?v=' . time();

        return JsonResponse::ok([
            'url'      => $url,
            'filename' => $filename,
            'size'     => $file['size'],
            'mimeType' => $mimeType,
        ]);
    }

    private function saveSetting(string $key, string $value): void
    {
        $stmt = $this->pdo->prepare(
            'INSERT INTO site_settings (key, value, updated_at)
             VALUES (:key, :value, NOW())
             ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()'
        );
        $stmt->execute(['key' => $key, 'value' => $value]);
    }

    private function deleteUploadedFile(string $settingKey): void
    {
        $row = $this->pdo
            ->query("SELECT value FROM site_settings WHERE key = " . $this->pdo->quote($settingKey))
            ->fetch(PDO::FETCH_ASSOC);

        if ($row && $row['value']) {
            $path = parse_url($row['value'], PHP_URL_PATH);
            $file = self::UPLOAD_DIR . basename((string) $path);
            if (file_exists($file)) @unlink($file);
        }

        $this->saveSetting($settingKey, '');
    }
}
