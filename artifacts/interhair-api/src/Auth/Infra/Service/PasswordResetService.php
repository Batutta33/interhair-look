<?php

declare(strict_types=1);

namespace Interhair\Auth\Infra\Service;

use DateTimeImmutable;
use DomainException;
use Interhair\Auth\Domain\Contract\UserRepositoryInterface;
use Interhair\Auth\Domain\ValueObject\HashedPassword;
use Interhair\Contact\Infra\Service\MailerService;
use Interhair\Shared\Application\Contract\AuditLoggerInterface;
use Interhair\Shared\Domain\ValueObject\Email;
use Interhair\Shared\Domain\ValueObject\Uuid;
use InvalidArgumentException;
use PDO;
use Throwable;

final class PasswordResetService
{
    private const TOKEN_TTL_MINUTES = 60;

    public function __construct(
        private readonly PDO $pdo,
        private readonly UserRepositoryInterface $userRepository,
        private readonly AuditLoggerInterface $auditLogger,
        private readonly string $frontendUrl,
    ) {}

    public function requestReset(Email $email, string $clientIp, ?string $origin = null): void
    {
        $user = $this->userRepository->findByEmail($email);
        if ($user === null || !$user->isActive() || !$user->hasCredentialsEnabled()) {
            return;
        }

        $settings = $this->loadMailSettings();
        $mailer = MailerService::fromSettings($settings);

        if (!$mailer->isConfigured()) {
            error_log('[PasswordResetService] SMTP not configured; password reset email not sent.');
            return;
        }

        $plainToken = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $plainToken);
        $expiresAt = (new DateTimeImmutable(sprintf('+%d minutes', self::TOKEN_TTL_MINUTES)))
            ->format('Y-m-d H:i:s');

        $this->pdo->prepare(
            'UPDATE password_reset_tokens
                SET used_at = NOW()
              WHERE user_id = :user_id
                AND used_at IS NULL'
        )->execute(['user_id' => $user->id()->value()]);

        $stmt = $this->pdo->prepare(
            'INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, requested_ip)
             VALUES (:user_id, :token_hash, :expires_at, :requested_ip)'
        );
        $stmt->execute([
            'user_id'      => $user->id()->value(),
            'token_hash'   => $tokenHash,
            'expires_at'   => $expiresAt,
            'requested_ip' => $clientIp,
        ]);

        $companyName = trim((string) ($settings['company.name'] ?? 'Interhair Look')) ?: 'Interhair Look';
        $resetUrl = $this->buildResetUrl($plainToken, $origin);
        $subject = 'Recuperacao de senha - ' . $companyName;
        $html = $this->buildEmailHtml($companyName, $user->fullName()->value(), $resetUrl);
        $text = "Ola, {$user->fullName()->value()}.\n\n"
            . "Recebemos uma solicitacao para redefinir sua senha em {$companyName}.\n"
            . "Acesse este link em ate " . self::TOKEN_TTL_MINUTES . " minutos:\n{$resetUrl}\n\n"
            . "Se voce nao solicitou essa alteracao, ignore este e-mail.";

        $result = $mailer->send(
            $user->email()->value(),
            $user->fullName()->value(),
            $subject,
            $html,
            $text,
        );

        if (!$result['sent']) {
            $this->revokeToken($tokenHash);
            error_log('[PasswordResetService] Failed to send reset email: ' . $result['error']);
            return;
        }

        $this->auditLogger->log(
            action: 'password_reset_requested',
            resource: 'auth',
            resourceId: $user->id()->value(),
            meta: ['ip' => $clientIp, 'email_sent' => true],
            userId: $user->id()->value(),
            userEmail: $user->email()->value(),
            userName: $user->fullName()->value(),
        );
    }

    public function resetPassword(string $plainToken, string $newPassword, string $confirmPassword, string $clientIp): void
    {
        $token = trim($plainToken);
        if ($token === '' || !preg_match('/^[a-f0-9]{64}$/i', $token)) {
            throw new InvalidArgumentException('Link de recuperacao invalido ou expirado.');
        }

        if ($newPassword === '' || $confirmPassword === '') {
            throw new InvalidArgumentException('Informe e confirme a nova senha.');
        }

        if ($newPassword !== $confirmPassword) {
            throw new InvalidArgumentException('A nova senha e a confirmacao nao coincidem.');
        }

        $this->enforceStrengthPolicy($newPassword);

        $row = $this->findValidToken(hash('sha256', $token));
        if ($row === null) {
            throw new InvalidArgumentException('Link de recuperacao invalido ou expirado.');
        }

        $userId = (string) $row['user_id'];
        $user = $this->userRepository->findById(Uuid::from($userId));
        if ($user === null || !$user->isActive() || !$user->hasCredentialsEnabled()) {
            throw new InvalidArgumentException('Link de recuperacao invalido ou expirado.');
        }

        if ($user->password()->verify($newPassword)) {
            throw new DomainException('A nova senha nao pode ser igual a senha atual.');
        }

        $user->changePassword(HashedPassword::fromHash(password_hash($newPassword, PASSWORD_BCRYPT, ['cost' => 12])));
        $this->userRepository->save($user);

        $this->pdo->prepare(
            'UPDATE password_reset_tokens
                SET used_at = NOW()
              WHERE id = :id'
        )->execute(['id' => (int) $row['id']]);

        $this->pdo->prepare(
            'UPDATE password_reset_tokens
                SET used_at = NOW()
              WHERE user_id = :user_id
                AND used_at IS NULL'
        )->execute(['user_id' => $userId]);

        $this->auditLogger->log(
            action: 'password_reset_completed',
            resource: 'User',
            resourceId: $userId,
            meta: ['ip' => $clientIp],
            userId: $userId,
            userEmail: $user->email()->value(),
            userName: $user->fullName()->value(),
        );
    }

    private function revokeToken(string $tokenHash): void
    {
        $this->pdo->prepare(
            'UPDATE password_reset_tokens
                SET used_at = NOW()
              WHERE token_hash = :token_hash
                AND used_at IS NULL'
        )->execute(['token_hash' => $tokenHash]);
    }

    /**
     * @return array<string, string>
     */
    private function loadMailSettings(): array
    {
        try {
            $rows = $this->pdo
                ->query("SELECT key, value FROM site_settings WHERE key LIKE 'smtp.%' OR key = 'company.name'")
                ->fetchAll(PDO::FETCH_KEY_PAIR);

            return is_array($rows) ? $rows : [];
        } catch (Throwable $e) {
            error_log('[PasswordResetService] Failed to load SMTP settings: ' . $e->getMessage());
            return [];
        }
    }

    /**
     * @return array<string, mixed>|null
     */
    private function findValidToken(string $tokenHash): ?array
    {
        $stmt = $this->pdo->prepare(
            'SELECT id, user_id
               FROM password_reset_tokens
              WHERE token_hash = :token_hash
                AND used_at IS NULL
                AND expires_at > NOW()
              LIMIT 1'
        );
        $stmt->execute(['token_hash' => $tokenHash]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return is_array($row) ? $row : null;
    }

    private function buildResetUrl(string $token, ?string $origin): string
    {
        $base = trim($this->frontendUrl) !== '' ? trim($this->frontendUrl) : trim((string) $origin);
        if ($base === '') {
            $base = '/';
        }

        $base = rtrim($base, '/');

        return $base . '/reset-password?token=' . rawurlencode($token);
    }

    private function buildEmailHtml(string $companyName, string $fullName, string $resetUrl): string
    {
        $company = htmlspecialchars($companyName, ENT_QUOTES, 'UTF-8');
        $name = htmlspecialchars($fullName, ENT_QUOTES, 'UTF-8');
        $url = htmlspecialchars($resetUrl, ENT_QUOTES, 'UTF-8');
        $ttl = self::TOKEN_TTL_MINUTES;

        return <<<HTML
<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:Arial,sans-serif;">
  <div style="max-width:600px;margin:24px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08)">
    <div style="background:#111;padding:28px 32px;text-align:center;">
      <strong style="color:#d4af37;font-size:20px;">$company</strong>
    </div>
    <div style="padding:32px;color:#333;">
      <p style="font-size:15px;line-height:1.6;margin:0 0 16px;">Ola, <strong>$name</strong>.</p>
      <p style="font-size:15px;line-height:1.6;margin:0 0 24px;">Recebemos uma solicitacao para redefinir sua senha. O link abaixo expira em $ttl minutos.</p>
      <p style="text-align:center;margin:30px 0;">
        <a href="$url" style="display:inline-block;background:#c9a227;color:#111;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:8px;">Redefinir senha</a>
      </p>
      <p style="font-size:12px;line-height:1.6;color:#777;margin:24px 0 0;">Se o botao nao abrir, copie e cole este link no navegador:<br><span style="word-break:break-all;">$url</span></p>
      <p style="font-size:12px;line-height:1.6;color:#777;margin:18px 0 0;">Se voce nao solicitou essa alteracao, ignore este e-mail.</p>
    </div>
  </div>
</body>
</html>
HTML;
    }

    private function enforceStrengthPolicy(string $password): void
    {
        if (strlen($password) < 8) {
            throw new InvalidArgumentException('A nova senha deve ter no minimo 8 caracteres.');
        }
        if (!preg_match('/[A-Z]/', $password)) {
            throw new InvalidArgumentException('A nova senha deve conter pelo menos uma letra maiuscula.');
        }
        if (!preg_match('/[0-9]/', $password)) {
            throw new InvalidArgumentException('A nova senha deve conter pelo menos um numero.');
        }
    }
}
