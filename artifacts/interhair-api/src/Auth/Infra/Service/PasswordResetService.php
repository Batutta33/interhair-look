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
        $subject = 'Recuperação de senha - ' . $companyName;
        $logoUrl = $this->buildPublicAssetUrl((string) ($settings['site.logo_url'] ?? '/logo-interhair.jpeg'), $origin);
        $html = $this->buildEmailHtml($companyName, $user->fullName()->value(), $resetUrl, $logoUrl);
        $text = "Olá, {$user->fullName()->value()}.\n\n"
            . "Recebemos uma solicitação para redefinir sua senha em {$companyName}.\n"
            . "Acesse este link em até " . self::TOKEN_TTL_MINUTES . " minutos:\n{$resetUrl}\n\n"
            . "Se você não solicitou essa alteração, ignore este e-mail.";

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
                ->query("SELECT key, value FROM site_settings WHERE key LIKE 'smtp.%' OR key IN ('company.name', 'site.logo_url')")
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
        $base = $this->resolveFrontendBase($origin);
        return $base . '/reset-password?token=' . rawurlencode($token);
    }

    private function resolveFrontendBase(?string $origin): string
    {
        $base = trim($this->frontendUrl) !== '' ? trim($this->frontendUrl) : trim((string) $origin);
        if ($base === '') {
            $base = '/';
        }

        return rtrim($base, '/');
    }

    private function buildPublicAssetUrl(string $path, ?string $origin): string
    {
        $value = trim($path);
        if ($value === '') {
            return '';
        }

        if (preg_match('#^https?://#i', $value)) {
            return $value;
        }

        $base = $this->resolveFrontendBase($origin);
        if (str_starts_with($value, 'static:/')) {
            return $base . '/' . ltrim(substr($value, strlen('static:/')), '/');
        }

        if (str_starts_with($value, '/')) {
            return $base . $value;
        }

        return $base . '/' . ltrim($value, '/');
    }

    private function buildEmailHtml(string $companyName, string $fullName, string $resetUrl, string $logoUrl): string
    {
        $company = htmlspecialchars($companyName, ENT_QUOTES, 'UTF-8');
        $name = htmlspecialchars($fullName, ENT_QUOTES, 'UTF-8');
        $url = htmlspecialchars($resetUrl, ENT_QUOTES, 'UTF-8');
        $logo = htmlspecialchars($logoUrl, ENT_QUOTES, 'UTF-8');
        $ttl = self::TOKEN_TTL_MINUTES;
        $brand = $logo !== ''
            ? '<img src="' . $logo . '" width="92" alt="' . $company . '" style="display:block;width:92px;max-width:92px;height:auto;border:0;margin:0 auto 18px;">'
            : '<div style="font-size:24px;font-weight:800;color:#d9b24c;margin-bottom:16px;">' . $company . '</div>';

        return <<<HTML
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Redefinição de senha</title>
</head>
<body style="margin:0;padding:0;background:#f3f1ed;font-family:Arial,Helvetica,sans-serif;color:#1f2a24;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">Seu link de redefinição expira em $ttl minutos.</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f1ed;margin:0;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#ffffff;border:1px solid #e7dfd0;border-radius:18px;overflow:hidden;box-shadow:0 18px 50px rgba(31,42,36,.12);">
          <tr>
            <td style="background:#102419;padding:34px 28px 30px;text-align:center;">
              $brand
              <div style="display:inline-block;border:1px solid rgba(217,178,76,.42);border-radius:999px;padding:7px 13px;color:#f0d88a;font-size:12px;font-weight:700;">Acesso seguro</div>
              <h1 style="margin:20px 0 0;color:#ffffff;font-size:26px;line-height:1.25;font-weight:800;">Redefina sua senha</h1>
              <p style="margin:10px 0 0;color:#d7dfd7;font-size:14px;line-height:1.6;">Recebemos uma solicitação para proteger o acesso à sua conta $company.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:34px 34px 8px;">
              <p style="margin:0 0 16px;font-size:16px;line-height:1.7;color:#27362e;">Olá, <strong>$name</strong>.</p>
              <p style="margin:0;font-size:15px;line-height:1.7;color:#4b5b52;">Use o botão abaixo para criar uma nova senha. Por segurança, este link expira em <strong>$ttl minutos</strong>.</p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:26px 0 24px;background:#fbf8f0;border:1px solid #eadfbe;border-radius:14px;">
                <tr>
                  <td style="padding:18px 20px;">
                    <p style="margin:0 0 5px;color:#856411;font-size:12px;font-weight:800;text-transform:uppercase;">Solicitação de segurança</p>
                    <p style="margin:0;color:#425349;font-size:14px;line-height:1.6;">Se você não pediu a redefinição, nenhuma ação é necessária. Sua senha atual permanece ativa.</p>
                  </td>
                </tr>
              </table>
              <div style="text-align:center;margin:30px 0 28px;">
                <a href="$url" style="display:inline-block;background:#d8ae35;color:#122016;text-decoration:none;font-size:15px;font-weight:800;padding:15px 28px;border-radius:10px;box-shadow:0 10px 22px rgba(198,153,34,.28);">Redefinir senha</a>
              </div>
              <p style="margin:0 0 10px;color:#6c7a72;font-size:12px;line-height:1.6;">Se o botão não abrir, copie e cole este endereço no navegador:</p>
              <p style="margin:0;background:#f6f3ec;border:1px solid #e8deca;border-radius:10px;padding:12px;color:#57665e;font-size:12px;line-height:1.6;word-break:break-all;">$url</p>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 34px 32px;">
              <div style="height:1px;background:#ece5d7;margin:0 0 18px;"></div>
              <p style="margin:0;text-align:center;color:#7b887f;font-size:12px;line-height:1.6;">E-mail automático enviado por $company. Não responda esta mensagem.</p>
              <p style="margin:8px 0 0;text-align:center;color:#a09583;font-size:11px;line-height:1.5;">interhairlook.com.br</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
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
