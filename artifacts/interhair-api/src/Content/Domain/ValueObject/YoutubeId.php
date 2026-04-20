<?php

declare(strict_types=1);

namespace Interhair\Content\Domain\ValueObject;

use InvalidArgumentException;

final class YoutubeId
{
    private function __construct(
        private readonly string $value,
    ) {}

    public static function from(string $raw): self
    {
        $id = trim($raw);

        if ($id === '') {
            throw new InvalidArgumentException('YouTube ID não pode ser vazio.');
        }

        if (!preg_match('/^[a-zA-Z0-9_-]{11}$/', $id)) {
            throw new InvalidArgumentException("YouTube ID inválido: '{$id}'.");
        }

        return new self($id);
    }

    public function value(): string  { return $this->value; }
    public function embedUrl(): string { return "https://www.youtube.com/embed/{$this->value}"; }
    public function thumbUrl(): string { return "https://img.youtube.com/vi/{$this->value}/hqdefault.jpg"; }
}
