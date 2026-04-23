<?php

declare(strict_types=1);

namespace Interhair\Contact\Infra\Service;

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\SMTP;
use PHPMailer\PHPMailer\Exception as MailException;

final class MailerService
{
    public function __construct(
        private readonly string $host,
        private readonly int    $port,
        private readonly string $username,
        private readonly string $password,
        private readonly string $fromEmail,
        private readonly string $fromName,
        private readonly string $encryption = 'tls',
    ) {}

    public function isConfigured(): bool
    {
        return $this->host !== ''
            && $this->username !== ''
            && $this->password !== ''
            && $this->fromEmail !== '';
    }

    /**
     * @return array{sent: bool, error: string}
     */
    public function send(
        string $toEmail,
        string $toName,
        string $subject,
        string $bodyHtml,
        string $bodyText,
    ): array {
        if (!$this->isConfigured()) {
            return ['sent' => false, 'error' => 'SMTP não configurado.'];
        }

        $mail = new PHPMailer(true);

        try {
            $mail->isSMTP();
            $mail->Host       = $this->host;
            $mail->SMTPAuth   = true;
            $mail->Username   = $this->username;
            $mail->Password   = $this->password;
            $mail->Port       = $this->port;

            if ($this->encryption === 'ssl') {
                $mail->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;
            } else {
                $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
            }

            if (filter_var($this->username, FILTER_VALIDATE_EMAIL)) {
                $mail->Sender = $this->username;
            }

            $mail->setFrom($this->fromEmail, $this->fromName);
            $mail->addAddress($toEmail, $toName);
            $mail->addReplyTo($this->fromEmail, $this->fromName);

            $mail->isHTML(true);
            $mail->CharSet = PHPMailer::CHARSET_UTF8;
            $mail->Subject = $subject;
            $mail->Body    = $bodyHtml;
            $mail->AltBody = $bodyText;

            $mail->send();

            return ['sent' => true, 'error' => ''];
        } catch (MailException $e) {
            return ['sent' => false, 'error' => $mail->ErrorInfo];
        }
    }

    public static function fromSettings(array $settings): self
    {
        return new self(
            host:       $settings['smtp.host']       ?? '',
            port:       (int) ($settings['smtp.port'] ?? 587),
            username:   $settings['smtp.username']   ?? '',
            password:   $settings['smtp.password']   ?? '',
            fromEmail:  $settings['smtp.from_email'] ?? '',
            fromName:   $settings['smtp.from_name']  ?? 'Interhair Look',
            encryption: $settings['smtp.encryption'] ?? 'tls',
        );
    }

    public static function buildReplyHtml(
        string $fromName,
        string $body,
        string $originalName,
        string $originalMessage,
        string $companyName,
    ): string {
        $body    = nl2br(htmlspecialchars($body,    ENT_QUOTES, 'UTF-8'));
        $orig    = nl2br(htmlspecialchars($originalMessage, ENT_QUOTES, 'UTF-8'));
        $company = htmlspecialchars($companyName, ENT_QUOTES, 'UTF-8');
        $from    = htmlspecialchars($fromName, ENT_QUOTES, 'UTF-8');
        $toName  = htmlspecialchars($originalName, ENT_QUOTES, 'UTF-8');

        return <<<HTML
<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Resposta de $company</title></head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:Arial,sans-serif;">
  <div style="max-width:600px;margin:24px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.1)">
    <div style="background:linear-gradient(135deg,#1a3a2a,#2d5c42);padding:28px 32px;text-align:center;">
      <div style="display:inline-flex;align-items:center;gap:10px;">
        <div style="width:36px;height:36px;background:linear-gradient(135deg,#c9a227,#f0d060);border-radius:8px;display:flex;align-items:center;justify-content:center;font-weight:bold;color:#fff;font-size:14px;">IL</div>
        <span style="color:#c9a227;font-size:20px;font-weight:bold;">$company</span>
      </div>
    </div>
    <div style="padding:32px;">
      <p style="color:#555;font-size:15px;margin:0 0 8px;">Olá, <strong>$toName</strong>!</p>
      <div style="background:#f9f9f9;border-left:4px solid #c9a227;padding:16px 20px;border-radius:0 8px 8px 0;margin:20px 0;color:#333;font-size:15px;line-height:1.7;">
        $body
      </div>
      <hr style="border:none;border-top:1px solid #eee;margin:24px 0;">
      <p style="color:#999;font-size:12px;margin:0 0 6px;">Sua mensagem original:</p>
      <div style="color:#aaa;font-size:13px;font-style:italic;background:#fafafa;padding:12px 16px;border-radius:8px;line-height:1.6;">
        $orig
      </div>
    </div>
    <div style="background:#f9f9f9;padding:20px 32px;text-align:center;border-top:1px solid #eee;">
      <p style="color:#999;font-size:12px;margin:0;">$company — Todos os direitos reservados</p>
    </div>
  </div>
</body>
</html>
HTML;
    }
}
