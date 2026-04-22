<?php

declare(strict_types=1);

namespace Interhair\Shared\Infra\Http;

final class JsonResponse
{
    private function __construct(
        private readonly mixed $data,
        private readonly int   $statusCode,
        private readonly array $headers = [],
    ) {}

    public static function ok(mixed $data): self        { return new self($data, 200); }
    public static function created(mixed $data): self   { return new self($data, 201); }
    public static function noContent(): self            { return new self(null, 204); }
    public static function badRequest(array $error): self   { return new self($error, 400); }
    public static function unauthorized(array $error): self { return new self($error, 401); }
    public static function forbidden(array $error): self    { return new self($error, 403); }
    public static function notFound(array $error): self     { return new self($error, 404); }
    public static function conflict(array $error): self     { return new self($error, 409); }
    public static function unprocessable(array $error): self  { return new self($error, 422); }
    public static function tooManyRequests(array $error): self{ return new self($error, 429); }
    public static function serverError(array $error): self    { return new self($error, 500); }
    public static function error(array $error): self          { return new self($error, 500); }

    public function withHeader(string $name, string $value): self
    {
        $headers = $this->headers;
        $headers[$name] = $value;

        return new self($this->data, $this->statusCode, $headers);
    }

    public function withHeaders(array $headers): self
    {
        return new self($this->data, $this->statusCode, array_merge($this->headers, $headers));
    }

    public function send(): void
    {
        http_response_code($this->statusCode);
        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
        foreach ($this->headers as $name => $value) {
            header($name . ': ' . $value);
        }

        if ($this->statusCode !== 204 && $this->data !== null) {
            echo json_encode($this->toArray(), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        }
    }

    public function statusCode(): int { return $this->statusCode; }
    public function data(): mixed     { return $this->data; }

    private function toArray(): mixed
    {
        if ($this->data instanceof \JsonSerializable) {
            return $this->data->jsonSerialize();
        }

        if (is_object($this->data)) {
            return $this->objectToArray($this->data);
        }

        if (is_array($this->data)) {
            return array_map(
                fn ($item) => is_object($item) ? $this->objectToArray($item) : $item,
                $this->data
            );
        }

        return $this->data;
    }

    private function objectToArray(object $obj): array
    {
        $result = [];
        foreach (get_object_vars($obj) as $key => $value) {
            $result[$key] = is_object($value) ? $this->objectToArray($value) : $value;
        }

        return $result;
    }
}
