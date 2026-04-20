<?php

declare(strict_types=1);

namespace Interhair\Shared\Infra\Http;

final class Request
{
    private ?array $jsonBody = null;
    private ?array $authUser = null;

    public function __construct(
        private readonly string $method,
        private readonly string $path,
        private readonly array  $queryParams,
        private readonly array  $headers,
        private readonly string $rawBody
    ) {}

    public static function fromGlobals(): self
    {
        $headers = [];
        foreach ($_SERVER as $key => $value) {
            if (str_starts_with($key, 'HTTP_')) {
                $name           = str_replace('_', '-', strtolower(substr($key, 5)));
                $headers[$name] = $value;
            }
        }

        if (isset($_SERVER['CONTENT_TYPE'])) {
            $headers['content-type'] = $_SERVER['CONTENT_TYPE'];
        }

        return new self(
            method:      strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET'),
            path:        parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?? '/',
            queryParams: $_GET,
            headers:     $headers,
            rawBody:     file_get_contents('php://input') ?: ''
        );
    }

    public function method(): string { return $this->method; }
    public function path(): string   { return $this->path; }

    public function query(string $key, mixed $default = null): mixed
    {
        return $this->queryParams[$key] ?? $default;
    }

    public function header(string $name): ?string
    {
        return $this->headers[strtolower($name)] ?? null;
    }

    public function bearerToken(): ?string
    {
        $auth = $this->header('authorization');
        if ($auth && str_starts_with($auth, 'Bearer ')) {
            return substr($auth, 7);
        }

        return null;
    }

    public function json(): array
    {
        if ($this->jsonBody === null) {
            $this->jsonBody = json_decode($this->rawBody, true) ?? [];
        }

        return $this->jsonBody;
    }

    public function setAuthUser(array $claims): void
    {
        $this->authUser = $claims;
    }

    public function authUser(): ?array
    {
        return $this->authUser;
    }

    public function rawBody(): string
    {
        return $this->rawBody;
    }

    public function isAuthenticated(): bool
    {
        return $this->authUser !== null;
    }

    /**
     * Returns the real client IP, respecting common reverse-proxy headers
     * (X-Forwarded-For, X-Real-IP) while guarding against simple spoofing:
     * only the FIRST address in X-Forwarded-For is used (the original client).
     */
    public function clientIp(): string
    {
        // X-Forwarded-For may contain a chain: "client, proxy1, proxy2"
        $xff = $this->header('x-forwarded-for');
        if ($xff) {
            $first = trim(explode(',', $xff)[0]);
            if (filter_var($first, FILTER_VALIDATE_IP)) {
                return $first;
            }
        }

        $xri = $this->header('x-real-ip');
        if ($xri && filter_var($xri, FILTER_VALIDATE_IP)) {
            return $xri;
        }

        return $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    }
}
