<?php

declare(strict_types=1);

namespace Interhair\Audit\Domain\ValueObject;

enum AuditAction: string
{
    case Created     = 'created';
    case Updated     = 'updated';
    case Deleted     = 'deleted';
    case Activated   = 'activated';
    case Deactivated = 'deactivated';
    case LoginOk     = 'login_ok';
    case LoginFailed = 'login_failed';
    case Uploaded    = 'uploaded';

    public function label(): string
    {
        return match ($this) {
            self::Created     => 'Criado',
            self::Updated     => 'Atualizado',
            self::Deleted     => 'Excluído',
            self::Activated   => 'Ativado',
            self::Deactivated => 'Desativado',
            self::LoginOk     => 'Login realizado',
            self::LoginFailed => 'Login falhou',
            self::Uploaded    => 'Arquivo enviado',
        };
    }
}
