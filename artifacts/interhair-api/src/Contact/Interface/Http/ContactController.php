<?php

declare(strict_types=1);

namespace Interhair\Contact\Interface\Http;

use Interhair\Contact\Infra\Service\MailerService;
use Interhair\Shared\Infra\Http\JsonResponse;
use Interhair\Shared\Infra\Http\Request;
use PDO;

final class ContactController
{
    private const VALID_STATUSES = ['unread', 'read', 'replied', 'archived'];

    public function __construct(private readonly PDO $pdo) {}

    /* ─────────── POST /api/contact/messages/{id}/reply ─────────────────── */
    public function reply(Request $request, string $id): JsonResponse
    {
        if (!$this->isAllowed($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissão.']);
        }

        $actor = $request->authUser();
        $body  = $request->json();
        $text  = trim((string) ($body['body'] ?? ''));

        if (strlen($text) < 3) {
            return JsonResponse::unprocessable(['errors' => ['body' => 'Resposta muito curta.']]);
        }

        // Fetch original message
        $msgStmt = $this->pdo->prepare(
            'SELECT id, name, email, subject, message FROM contact_messages WHERE id = :id'
        );
        $msgStmt->execute(['id' => (int) $id]);
        $msg = $msgStmt->fetch(PDO::FETCH_ASSOC);

        if (!$msg) return JsonResponse::notFound(['message' => 'Mensagem não encontrada.']);

        // Load SMTP settings
        $settingsRows = $this->pdo
            ->query("SELECT key, value FROM site_settings WHERE key LIKE 'smtp.%' OR key IN ('company.name', 'notify.email')")
            ->fetchAll(PDO::FETCH_KEY_PAIR);

        $mailer = MailerService::fromSettings($settingsRows);

        $emailSent  = false;
        $emailError = '';

        if ($mailer->isConfigured()) {
            $adminName   = $actor['full_name'] ?? $actor['email'] ?? 'Equipe Interhair Look';
            $companyName = $settingsRows['company.name'] ?? 'Interhair Look';
            $subject     = 'Re: ' . ($msg['subject'] ?: 'Sua mensagem para ' . $companyName);

            $html = MailerService::buildReplyHtml(
                fromName:        $adminName,
                body:            $text,
                originalName:    $msg['name'],
                originalMessage: $msg['message'],
                companyName:     $companyName,
            );

            $result     = $mailer->send($msg['email'], $msg['name'], $subject, $html, $text);
            $emailSent  = $result['sent'];
            $emailError = $result['error'];
        }

        // Save reply to database
        $adminName = $actor['full_name'] ?? $actor['email'] ?? 'Admin';
        $replyStmt = $this->pdo->prepare(
            'INSERT INTO contact_replies (message_id, admin_name, body, email_sent, email_error)
             VALUES (:message_id, :admin_name, :body, :email_sent, :email_error)
             RETURNING id, sent_at'
        );
        $replyStmt->execute([
            'message_id'  => (int) $id,
            'admin_name'  => $adminName,
            'body'        => $text,
            'email_sent'  => $emailSent ? 'true' : 'false',
            'email_error' => $emailError,
        ]);
        $reply = $replyStmt->fetch(PDO::FETCH_ASSOC);

        // Auto-mark original message as replied
        $this->pdo->prepare(
            "UPDATE contact_messages SET status = 'replied', updated_at = NOW() WHERE id = :id"
        )->execute(['id' => (int) $id]);

        return JsonResponse::created([
            'id'          => (int) $reply['id'],
            'admin_name'  => $adminName,
            'body'        => $text,
            'email_sent'  => $emailSent,
            'email_error' => $emailError,
            'sent_at'     => $reply['sent_at'],
            'smtp_configured' => $mailer->isConfigured(),
        ]);
    }

    /* ───── POST /api/contact/test-smtp ─────────────────────────────────── */
    public function testSmtp(Request $request): JsonResponse
    {
        if (!$this->isAllowed($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissão.']);
        }

        $settingsRows = $this->pdo
            ->query("SELECT key, value FROM site_settings WHERE key LIKE 'smtp.%' OR key = 'company.name'")
            ->fetchAll(PDO::FETCH_KEY_PAIR);

        $mailer = MailerService::fromSettings($settingsRows);

        if (!$mailer->isConfigured()) {
            return JsonResponse::unprocessable(['sent' => false, 'error' => 'SMTP não configurado. Preencha Host, Usuário e E-mail Remetente.']);
        }

        $toEmail = trim((string) ($settingsRows['notify.email'] ?? ''))
            ?: trim((string) ($settingsRows['smtp.username'] ?? ''))
            ?: trim((string) ($settingsRows['smtp.from_email'] ?? ''));
        $company = $settingsRows['company.name'] ?? 'Interhair Look';

        $html = <<<HTML
<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;padding:24px;background:#f4f4f4">
<div style="max-width:480px;margin:0 auto;background:#fff;border-radius:12px;padding:32px;text-align:center">
  <div style="font-size:48px;margin-bottom:16px">✅</div>
  <h2 style="color:#1a3a2a;margin:0 0 12px">SMTP Funcionando!</h2>
  <p style="color:#555">As configurações de e-mail do painel <strong>$company</strong> estão corretas.</p>
  <p style="color:#888;font-size:12px;margin-top:24px">Este é um e-mail de teste automático.</p>
</div></body></html>
HTML;

        $result = $mailer->send($toEmail, $company, "✅ Teste SMTP — $company", $html, "SMTP funcionando! Este é um teste automático do painel $company.");

        if ($result['sent']) {
            return JsonResponse::ok(['sent' => true, 'message' => "E-mail de teste enviado para $toEmail!"]);
        }

        return JsonResponse::unprocessable(['sent' => false, 'error' => $result['error']]);
    }

    /* ───── GET /api/contact/messages/{id}/replies ───────────────────────── */
    public function replies(Request $request, string $id): JsonResponse
    {
        if (!$this->isAllowed($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissão.']);
        }

        $stmt = $this->pdo->prepare(
            'SELECT id, admin_name, body, email_sent, email_error, sent_at
               FROM contact_replies
              WHERE message_id = :id
              ORDER BY sent_at ASC'
        );
        $stmt->execute(['id' => (int) $id]);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

        foreach ($rows as &$r) {
            $r['id']         = (int) $r['id'];
            $r['email_sent'] = (bool) $r['email_sent'];
        }

        return JsonResponse::ok($rows);
    }

    /* ────────────────────────────────────── POST /api/contact ──────────── */
    /** Public — no auth required */
    public function submit(Request $request): JsonResponse
    {
        $body = $request->json();

        $name    = trim((string) ($body['name']    ?? ''));
        $email   = trim((string) ($body['email']   ?? ''));
        $phone   = trim((string) ($body['phone']   ?? ''));
        $subject = trim((string) ($body['subject'] ?? ''));
        $message = trim((string) ($body['message'] ?? ''));

        $errors = [];
        if (strlen($name)    < 2)                                  $errors['name']    = 'Nome deve ter pelo menos 2 caracteres.';
        if (!filter_var($email, FILTER_VALIDATE_EMAIL))            $errors['email']   = 'E-mail inválido.';
        if (strlen($message) < 10)                                 $errors['message'] = 'Mensagem deve ter pelo menos 10 caracteres.';

        if (!empty($errors)) {
            return JsonResponse::unprocessable(['errors' => $errors]);
        }

        $ip = $request->clientIp();

        // Rate limiting: max 3 from same IP in 10 minutes
        $rateSql  = "SELECT COUNT(*) FROM contact_messages WHERE ip_address = :ip AND created_at > NOW() - INTERVAL '10 minutes'";
        $rateStmt = $this->pdo->prepare($rateSql);
        $rateStmt->execute(['ip' => $ip]);
        if ((int) $rateStmt->fetchColumn() >= 3) {
            return JsonResponse::unprocessable(['errors' => ['_' => 'Muitas mensagens enviadas. Tente novamente em alguns minutos.']]);
        }

        $stmt = $this->pdo->prepare(
            'INSERT INTO contact_messages (name, email, phone, subject, message, ip_address)
             VALUES (:name, :email, :phone, :subject, :message, :ip)
             RETURNING id, created_at'
        );
        $stmt->execute([
            'name'    => $name,
            'email'   => $email,
            'phone'   => $phone,
            'subject' => $subject ?: 'Sem assunto',
            'message' => $message,
            'ip'      => $ip,
        ]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return JsonResponse::created([
            'id'         => (int) $row['id'],
            'created_at' => $row['created_at'],
            'message'    => 'Mensagem enviada com sucesso! Entraremos em contato em breve.',
        ]);
    }

    /* ──────────────────────── GET /api/contact/messages ────────────────── */
    public function index(Request $request): JsonResponse
    {
        if (!$this->isAllowed($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissão.']);
        }

        $status = $_GET['status'] ?? 'all';
        $page   = max(1, (int) ($_GET['page'] ?? 1));
        $limit  = 20;
        $offset = ($page - 1) * $limit;

        $where  = in_array($status, self::VALID_STATUSES, true) ? 'WHERE status = :status' : '';
        $params = $where ? ['status' => $status] : [];

        // Counts per status
        $countsRows = $this->pdo->query(
            "SELECT status, COUNT(*) AS cnt FROM contact_messages GROUP BY status"
        )->fetchAll(PDO::FETCH_ASSOC);

        $counts = array_fill_keys(self::VALID_STATUSES, 0);
        $counts['all'] = 0;
        foreach ($countsRows as $r) {
            $counts[$r['status']] = (int) $r['cnt'];
            $counts['all'] += (int) $r['cnt'];
        }

        $totalStmt = $this->pdo->prepare("SELECT COUNT(*) FROM contact_messages $where");
        $totalStmt->execute($params);
        $total = (int) $totalStmt->fetchColumn();

        $stmt = $this->pdo->prepare(
            "SELECT id, name, email, phone, subject, message, status, created_at, updated_at
               FROM contact_messages
               $where
              ORDER BY CASE WHEN status = 'unread' THEN 0 ELSE 1 END, created_at DESC
              LIMIT :limit OFFSET :offset"
        );
        foreach ($params as $k => $v) $stmt->bindValue(":$k", $v);
        $stmt->bindValue(':limit',  $limit,  PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $messages = $stmt->fetchAll(PDO::FETCH_ASSOC);
        foreach ($messages as &$msg) $msg['id'] = (int) $msg['id'];

        return JsonResponse::ok([
            'data'   => $messages,
            'counts' => $counts,
            'meta'   => [
                'total'     => $total,
                'page'      => $page,
                'per_page'  => $limit,
                'last_page' => max(1, (int) ceil($total / $limit)),
            ],
        ]);
    }

    /* ─────────────────── GET /api/contact/messages/{id} ────────────────── */
    public function show(Request $request, string $id): JsonResponse
    {
        if (!$this->isAllowed($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissão.']);
        }

        $stmt = $this->pdo->prepare(
            'SELECT id, name, email, phone, subject, message, status, ip_address, created_at, updated_at
               FROM contact_messages WHERE id = :id'
        );
        $stmt->execute(['id' => (int) $id]);
        $msg = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$msg) return JsonResponse::notFound(['message' => 'Mensagem não encontrada.']);

        if ($msg['status'] === 'unread') {
            $this->pdo->prepare(
                "UPDATE contact_messages SET status = 'read', updated_at = NOW() WHERE id = :id"
            )->execute(['id' => (int) $id]);
            $msg['status'] = 'read';
        }

        $msg['id'] = (int) $msg['id'];
        return JsonResponse::ok($msg);
    }

    /* ──────────── PATCH /api/contact/messages/{id}/status ──────────────── */
    public function updateStatus(Request $request, string $id): JsonResponse
    {
        if (!$this->isAllowed($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissão.']);
        }

        $body   = $request->json();
        $status = (string) ($body['status'] ?? '');

        if (!in_array($status, self::VALID_STATUSES, true)) {
            return JsonResponse::unprocessable(['errors' => ['status' => 'Status inválido.']]);
        }

        $stmt = $this->pdo->prepare(
            "UPDATE contact_messages SET status = :status, updated_at = NOW()
              WHERE id = :id RETURNING id, status"
        );
        $stmt->execute(['status' => $status, 'id' => (int) $id]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$row) return JsonResponse::notFound(['message' => 'Mensagem não encontrada.']);

        return JsonResponse::ok(['id' => (int) $row['id'], 'status' => $row['status']]);
    }

    /* ──────────────── DELETE /api/contact/messages/{id} ────────────────── */
    public function destroy(Request $request, string $id): JsonResponse
    {
        if (!$this->isAllowed($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissão.']);
        }

        $stmt = $this->pdo->prepare('DELETE FROM contact_messages WHERE id = :id RETURNING id');
        $stmt->execute(['id' => (int) $id]);

        if (!$stmt->fetch()) return JsonResponse::notFound(['message' => 'Mensagem não encontrada.']);

        return JsonResponse::noContent();
    }

    /* ─────────────── GET /api/contact/unread-count ──────────────────────── */
    public function unreadCount(Request $request): JsonResponse
    {
        if (!$this->isAllowed($request)) {
            return JsonResponse::forbidden(['message' => 'Sem permissão.']);
        }

        $count = (int) $this->pdo->query(
            "SELECT COUNT(*) FROM contact_messages WHERE status = 'unread'"
        )->fetchColumn();

        return JsonResponse::ok(['count' => $count]);
    }

    /* ─────────────────────────────────────────────────────────── helpers ─ */
    private function isAllowed(Request $request): bool
    {
        $actor = $request->authUser();
        if (!$actor) return false;

        $perms = $actor['permissions'] ?? [];
        $role  = $actor['role']        ?? '';

        return in_array($role, ['super_admin', 'admin', 'manager'], true)
            || in_array('messages:view', $perms, true);
    }
}
