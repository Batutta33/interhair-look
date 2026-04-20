<?php

declare(strict_types=1);

namespace Interhair\Admin\Infra\Logger;

use Interhair\Contact\Infra\Service\MailerService;
use PDO;

final class ErrorLoggerService
{
    public const LEVEL_CRITICAL = 'critical';
    public const LEVEL_ERROR    = 'error';
    public const LEVEL_WARNING  = 'warning';
    public const LEVEL_INFO     = 'info';

    private const LEVEL_WEIGHT = [
        'info'     => 1,
        'warning'  => 2,
        'error'    => 3,
        'critical' => 4,
    ];

    public function __construct(private readonly PDO $pdo) {}

    /**
     * Log an error/event to the system_errors table and optionally send email.
     */
    public function log(
        string  $level,
        string  $source,
        string  $message,
        array   $context    = [],
        string  $stackTrace = '',
        string  $requestUri = '',
        string  $requestMethod = '',
        string  $ip         = '',
        string  $userAgent  = '',
    ): int {
        $stmt = $this->pdo->prepare(
            'INSERT INTO system_errors
                (level, source, message, context, stack_trace, request_uri, request_method, ip, user_agent)
             VALUES
                (:level, :source, :message, :context, :stack_trace, :request_uri, :request_method, :ip, :user_agent)
             RETURNING id'
        );

        $stmt->execute([
            'level'          => $level,
            'source'         => $source,
            'message'        => mb_substr($message, 0, 2000),
            'context'        => json_encode($context, JSON_UNESCAPED_UNICODE),
            'stack_trace'    => mb_substr($stackTrace, 0, 10000),
            'request_uri'    => mb_substr($requestUri, 0, 500),
            'request_method' => $requestMethod,
            'ip'             => mb_substr($ip, 0, 100),
            'user_agent'     => mb_substr($userAgent, 0, 500),
        ]);

        $id = (int) $stmt->fetchColumn();

        // Try to send email notification (non-blocking — ignore failures)
        try {
            $this->maybeNotify($id, $level, $source, $message, $context, $stackTrace, $requestUri);
        } catch (\Throwable) {
            // Never let notification failure break the application
        }

        return $id;
    }

    /**
     * Log an exception directly.
     */
    public function logException(\Throwable $e, string $source = 'php', array $extra = []): int
    {
        $level = match (true) {
            $e instanceof \Error       => self::LEVEL_CRITICAL,
            $e instanceof \RuntimeException,
            $e instanceof \LogicException => self::LEVEL_ERROR,
            default                    => self::LEVEL_ERROR,
        };

        return $this->log(
            level:         $level,
            source:        $source,
            message:       get_class($e) . ': ' . $e->getMessage(),
            context:       array_merge(['file' => $e->getFile(), 'line' => $e->getLine()], $extra),
            stackTrace:    $e->getTraceAsString(),
            requestUri:    $_SERVER['REQUEST_URI']    ?? '',
            requestMethod: $_SERVER['REQUEST_METHOD'] ?? '',
            ip:            $_SERVER['REMOTE_ADDR']    ?? '',
            userAgent:     $_SERVER['HTTP_USER_AGENT'] ?? '',
        );
    }

    // ─── Notify ──────────────────────────────────────────────────────────────

    private function maybeNotify(
        int    $errorId,
        string $level,
        string $source,
        string $message,
        array  $context,
        string $stackTrace,
        string $requestUri,
    ): void {
        // Load settings
        $settings = $this->pdo
            ->query("SELECT key, value FROM site_settings WHERE key LIKE 'smtp.%' OR key LIKE 'notify.%' OR key = 'company.name'")
            ->fetchAll(PDO::FETCH_KEY_PAIR);

        $notifyEnabled = ($settings['notify.enabled'] ?? 'false') === 'true';
        $notifyEmail   = trim($settings['notify.email']     ?? '');
        $minLevel      = $settings['notify.min_level'] ?? 'error';

        if (!$notifyEnabled || !$notifyEmail) return;
        if ((self::LEVEL_WEIGHT[$level] ?? 0) < (self::LEVEL_WEIGHT[$minLevel] ?? 3)) return;

        $mailer = MailerService::fromSettings($settings);
        if (!$mailer->isConfigured()) return;

        $company    = $settings['company.name'] ?? 'Interhair Look';
        $levelUpper = strtoupper($level);
        $levelColor = match ($level) {
            'critical' => '#dc2626',
            'error'    => '#ea580c',
            'warning'  => '#d97706',
            default    => '#2563eb',
        };

        $contextJson  = $context ? '<pre style="background:#f3f4f6;padding:12px;border-radius:6px;font-size:12px;overflow-x:auto;white-space:pre-wrap">' . htmlspecialchars(json_encode($context, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE)) . '</pre>' : '';
        $stackHtml    = $stackTrace ? '<pre style="background:#1e293b;color:#e2e8f0;padding:16px;border-radius:8px;font-size:11px;overflow-x:auto;white-space:pre-wrap;margin-top:8px">' . htmlspecialchars(mb_substr($stackTrace, 0, 3000)) . '</pre>' : '';
        $msgSafe      = htmlspecialchars($message);
        $sourceSafe   = htmlspecialchars($source);
        $uriSafe      = htmlspecialchars($requestUri);
        $now          = (new \DateTimeImmutable())->format('d/m/Y H:i:s');

        $html = <<<HTML
<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">
<title>[$levelUpper] Erro no Sistema — $company</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,sans-serif;">
<div style="max-width:680px;margin:24px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.12)">
  <div style="background:{$levelColor};padding:20px 28px;display:flex;align-items:center;gap:14px">
    <div style="font-size:32px">🚨</div>
    <div>
      <div style="color:#fff;font-size:18px;font-weight:bold">[$levelUpper] Erro no Sistema</div>
      <div style="color:rgba(255,255,255,.8);font-size:13px">$company · $now</div>
    </div>
  </div>
  <div style="padding:28px">
    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px">
      <tr><td style="padding:8px 12px;background:#f8fafc;width:110px;font-weight:bold;border:1px solid #e2e8f0;border-radius:4px">ID</td><td style="padding:8px 12px;border:1px solid #e2e8f0">#$errorId</td></tr>
      <tr><td style="padding:8px 12px;background:#f8fafc;font-weight:bold;border:1px solid #e2e8f0">Nível</td><td style="padding:8px 12px;border:1px solid #e2e8f0"><span style="background:{$levelColor};color:#fff;padding:2px 8px;border-radius:4px;font-size:12px">$levelUpper</span></td></tr>
      <tr><td style="padding:8px 12px;background:#f8fafc;font-weight:bold;border:1px solid #e2e8f0">Origem</td><td style="padding:8px 12px;border:1px solid #e2e8f0;font-family:monospace">$sourceSafe</td></tr>
      <tr><td style="padding:8px 12px;background:#f8fafc;font-weight:bold;border:1px solid #e2e8f0">URL</td><td style="padding:8px 12px;border:1px solid #e2e8f0;font-family:monospace;font-size:12px">$uriSafe</td></tr>
    </table>
    <h3 style="color:#1e293b;margin:0 0 8px;font-size:15px">Mensagem</h3>
    <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:14px;font-family:monospace;font-size:13px;color:#991b1b;margin-bottom:20px">$msgSafe</div>
    {$contextJson}
    {$stackHtml}
    <div style="margin-top:24px;text-align:center;border-top:1px solid #e2e8f0;padding-top:16px">
      <a href="#" style="background:{$levelColor};color:#fff;padding:10px 24px;border-radius:8px;text-decoration:none;font-size:13px;font-weight:bold">Ver no Painel Admin</a>
    </div>
  </div>
  <div style="background:#f8fafc;padding:14px 28px;text-align:center;border-top:1px solid #e2e8f0">
    <p style="color:#94a3b8;font-size:11px;margin:0">$company · Sistema de Monitoramento de Erros · ID #$errorId</p>
  </div>
</div></body></html>
HTML;

        $plain = "[$levelUpper] Erro #$errorId — $source\n\n$message\n\nURL: $requestUri\nHorário: $now";

        $mailer->send(
            toEmail: $notifyEmail,
            toName:  $company . ' Admin',
            subject: "🚨 [$levelUpper] Erro no Sistema — $company",
            bodyHtml: $html,
            bodyText: $plain,
        );
    }
}
