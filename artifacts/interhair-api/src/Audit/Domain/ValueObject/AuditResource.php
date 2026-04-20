<?php

declare(strict_types=1);

namespace Interhair\Audit\Domain\ValueObject;

enum AuditResource: string
{
    case Product  = 'product';
    case User     = 'user';
    case Order    = 'order';
    case Video    = 'video';
    case Upload   = 'upload';
    case Auth     = 'auth';
    case Category = 'category';
    case Payment  = 'payment';

    public function label(): string
    {
        return match ($this) {
            self::Product  => 'Produto',
            self::User     => 'Usuário',
            self::Order    => 'Pedido',
            self::Video    => 'Vídeo',
            self::Upload   => 'Upload',
            self::Auth     => 'Autenticação',
            self::Category => 'Categoria',
            self::Payment  => 'Pagamento',
        };
    }

    public static function category(): self { return self::Category; }
    public static function payment(): self  { return self::Payment; }
}
