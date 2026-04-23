import express, { Router, type Request, type Response, type NextFunction } from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import nodemailer from "nodemailer";
import pg from "pg";
import { logger } from "../lib/logger";

const { Pool } = pg;

const PASSWORD_RESET_TTL_MINUTES = 60;

const SETTINGS_KEYS = [
  "company.name", "company.email", "company.phone", "company.address", "company.hours",
  "contact.whatsapp", "contact.whatsapp_message",
  "social.instagram", "social.facebook", "social.youtube", "social.tiktok", "social.linkedin",
  "seo.title", "seo.description", "seo.keywords", "seo.og_image",
  "map.embed_url",
  "smtp.host", "smtp.port", "smtp.username", "smtp.password", "smtp.from_name", "smtp.from_email", "smtp.encryption",
  "notify.enabled", "notify.email", "notify.min_level",
  "site.logo_url", "site.favicon_url",
  "site.maintenance_mode", "site.maintenance_message", "site.maintenance_end_time", "site.maintenance_bypass_token",
  "site.site_status", "site.dev_message",
  "home.hero_image_url", "home.hero_badge", "home.hero_title", "home.hero_subtitle",
  "home.hero_cta_primary_text", "home.hero_cta_primary_href",
  "home.hero_cta_secondary_text", "home.hero_cta_secondary_href", "home.social_proof_text",
] as const;

const DEFAULT_SETTINGS: Record<string, string> = {
  "company.name": "Interhair Look",
  "company.email": "contato@interhairlook.com.br",
  "company.phone": "(11) 9 9999-9999",
  "company.address": "Sao Paulo, SP - Brasil",
  "company.hours": "Seg - Sex, das 9h as 18h",
  "contact.whatsapp": "5511999999999",
  "contact.whatsapp_message": "Ola! Gostaria de saber mais sobre as proteses capilares Interhair Look.",
  "social.instagram": "",
  "social.facebook": "",
  "social.youtube": "",
  "social.tiktok": "",
  "social.linkedin": "",
  "seo.title": "Interhair Look - Proteses Capilares Premium",
  "seo.description": "Proteses capilares de alta qualidade para devolver sua confianca e naturalidade.",
  "seo.keywords": "protese capilar, peruca, cabelo, naturalidade, Sao Paulo",
  "seo.og_image": "",
  "map.embed_url": "",
  "smtp.host": "",
  "smtp.port": "587",
  "smtp.username": "",
  "smtp.password": "",
  "smtp.from_name": "Interhair Look",
  "smtp.from_email": "",
  "smtp.encryption": "tls",
  "notify.enabled": "false",
  "notify.email": "",
  "notify.min_level": "error",
  "site.logo_url": "",
  "site.favicon_url": "",
  "site.maintenance_mode": "false",
  "site.maintenance_message": "Estamos aprimorando nossa plataforma para oferecer uma experiencia ainda melhor. Voltamos em breve!",
  "site.maintenance_end_time": "",
  "site.maintenance_bypass_token": "",
  "site.site_status": "online",
  "site.dev_message": "Estamos construindo algo incrivel. Novas funcionalidades chegando em breve!",
  "home.hero_image_url": "static:/images/hero-main.png",
  "home.hero_badge": "Proteses Capilares Premium",
  "home.hero_title": "Recupere sua confianca e naturalidade",
  "home.hero_subtitle": "Proteses capilares de alta qualidade, feitas para se adaptar perfeitamente ao seu estilo de vida.",
  "home.hero_cta_primary_text": "Ver Produtos",
  "home.hero_cta_primary_href": "/produtos",
  "home.hero_cta_secondary_text": "Saiba Mais",
  "home.hero_cta_secondary_href": "/sobre",
  "home.social_proof_text": "+800 clientes satisfeitos",
};

type AuthClaims = {
  sub?: string;
  email?: string;
  fullName?: string;
  role?: string;
  permissions?: string[];
};

type SmtpSettings = {
  host: string;
  port: number;
  username: string;
  password: string;
  fromEmail: string;
  fromName: string;
  encryption: string;
};

let pool: pg.Pool | null = null;

function getPool(): pg.Pool {
  if (pool) return pool;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL nao configurado no Node API.");
  }

  pool = new Pool({
    connectionString,
    ssl: { rejectUnauthorized: true },
  });

  return pool;
}

function jsonError(res: Response, status: number, message: string): void {
  res.status(status).json({ message });
}

function base64UrlJson(input: string): unknown {
  return JSON.parse(Buffer.from(input, "base64url").toString("utf8"));
}

function timingSafeEqualString(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function verifyJwt(token: string): AuthClaims {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET nao configurado no Node API.");
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Token invalido ou expirado.");
  }

  const [encodedHeader, encodedPayload, signature] = parts;
  const header = base64UrlJson(encodedHeader ?? "") as { alg?: string };
  if (header.alg !== "HS256") {
    throw new Error("Token invalido ou expirado.");
  }

  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest("base64url");

  if (!timingSafeEqualString(signature ?? "", expectedSignature)) {
    throw new Error("Token invalido ou expirado.");
  }

  const claims = base64UrlJson(encodedPayload ?? "") as AuthClaims & { exp?: number };
  if (typeof claims.exp === "number" && claims.exp <= Math.floor(Date.now() / 1000)) {
    throw new Error("Token invalido ou expirado.");
  }

  return {
    sub: claims.sub,
    email: claims.email,
    fullName: claims.fullName,
    role: claims.role,
    permissions: Array.isArray(claims.permissions) ? claims.permissions : [],
  };
}

async function verifyWithPhpApi(token: string): Promise<AuthClaims> {
  const phpApiUrl = process.env.PHP_API_URL;
  if (!phpApiUrl) {
    throw new Error("JWT_SECRET ou PHP_API_URL precisa estar configurado no Node API.");
  }

  const response = await fetch(`${phpApiUrl.replace(/\/$/, "")}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10_000),
  });

  const data = await response.json().catch(() => ({})) as AuthClaims & { message?: string };
  if (!response.ok) {
    throw new Error(data.message || "Token invalido ou expirado.");
  }

  return {
    sub: data.sub,
    email: data.email,
    fullName: data.fullName,
    role: data.role,
    permissions: Array.isArray(data.permissions) ? data.permissions : [],
  };
}

async function resolveAuthClaims(token: string): Promise<AuthClaims> {
  if (process.env.JWT_SECRET) {
    return verifyJwt(token);
  }

  return verifyWithPhpApi(token);
}

async function requireSettingsManage(req: Request, res: Response, next: NextFunction): Promise<void> {
  const auth = req.headers.authorization;
  const token = typeof auth === "string" && auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) {
    jsonError(res, 401, "Nao autenticado.");
    return;
  }

  try {
    const claims = await resolveAuthClaims(token);
    const permissions = claims.permissions ?? [];
    if (!permissions.includes("settings:manage")) {
      jsonError(res, 403, "Sem permissao para editar configuracoes.");
      return;
    }

    res.locals.authUser = claims;
    next();
  } catch (error) {
    logger.warn({ err: error }, "Failed to authorize Node settings fallback");
    jsonError(res, 401, error instanceof Error ? error.message : "Token invalido ou expirado.");
  }
}

async function fetchSettings(keys = SETTINGS_KEYS): Promise<Record<string, string>> {
  const result = await getPool().query(
    "SELECT key, value FROM site_settings WHERE key = ANY($1::text[])",
    [keys],
  );
  const saved = Object.fromEntries(result.rows.map((row: { key: string; value: string }) => [row.key, row.value]));
  const defaults = Object.fromEntries(keys.map((key) => [key, DEFAULT_SETTINGS[key] ?? ""]));

  return { ...defaults, ...saved };
}

function getSmtpSettings(settings: Record<string, string>): SmtpSettings {
  return {
    host: settings["smtp.host"] ?? "",
    port: Number.parseInt(settings["smtp.port"] ?? "587", 10) || 587,
    username: settings["smtp.username"] ?? "",
    password: settings["smtp.password"] ?? "",
    fromEmail: settings["smtp.from_email"] ?? "",
    fromName: settings["smtp.from_name"] || "Interhair Look",
    encryption: settings["smtp.encryption"] || "tls",
  };
}

function isSmtpConfigured(settings: SmtpSettings): boolean {
  return settings.host !== "" && settings.username !== "" && settings.fromEmail !== "";
}

function createTransport(settings: SmtpSettings) {
  const secure = settings.encryption === "ssl" || settings.port === 465;

  return nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure,
    auth: {
      user: settings.username,
      pass: settings.password,
    },
    requireTLS: !secure && settings.encryption === "tls",
  });
}

function resolveFrontendUrl(req: Request): string {
  const configured = process.env.FRONTEND_URL || process.env.APP_URL || "";
  if (configured.trim() !== "") return configured.replace(/\/$/, "");

  const origin = req.headers.origin;
  if (typeof origin === "string" && origin.trim() !== "") {
    return origin.replace(/\/$/, "");
  }

  const proto = req.headers["x-forwarded-proto"] ?? req.protocol;
  const host = req.headers["x-forwarded-host"] ?? req.headers.host;
  return `${Array.isArray(proto) ? proto[0] : proto}://${Array.isArray(host) ? host[0] : host}`;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function buildResetEmail(companyName: string, fullName: string, resetUrl: string): { html: string; text: string } {
  const text = `Ola, ${fullName}.\n\nRecebemos uma solicitacao para redefinir sua senha em ${companyName}.\nAcesse este link em ate ${PASSWORD_RESET_TTL_MINUTES} minutos:\n${resetUrl}\n\nSe voce nao solicitou essa alteracao, ignore este e-mail.`;
  const safeCompanyName = escapeHtml(companyName);
  const safeFullName = escapeHtml(fullName);
  const safeResetUrl = escapeHtml(resetUrl);

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<body style="margin:0;padding:0;background:#f4f4f4;font-family:Arial,sans-serif;">
  <div style="max-width:600px;margin:24px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08)">
    <div style="background:#111;padding:28px 32px;text-align:center;">
      <strong style="color:#d4af37;font-size:20px;">${safeCompanyName}</strong>
    </div>
    <div style="padding:32px;color:#333;">
      <p style="font-size:15px;line-height:1.6;margin:0 0 16px;">Ola, <strong>${safeFullName}</strong>.</p>
      <p style="font-size:15px;line-height:1.6;margin:0 0 24px;">Recebemos uma solicitacao para redefinir sua senha. O link abaixo expira em ${PASSWORD_RESET_TTL_MINUTES} minutos.</p>
      <p style="text-align:center;margin:30px 0;">
        <a href="${safeResetUrl}" style="display:inline-block;background:#c9a227;color:#111;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:8px;">Redefinir senha</a>
      </p>
      <p style="font-size:12px;line-height:1.6;color:#777;margin:24px 0 0;">Se o botao nao abrir, copie e cole este link no navegador:<br><span style="word-break:break-all;">${safeResetUrl}</span></p>
      <p style="font-size:12px;line-height:1.6;color:#777;margin:18px 0 0;">Se voce nao solicitou essa alteracao, ignore este e-mail.</p>
    </div>
  </div>
</body>
</html>`;

  return { html, text };
}

function enforcePasswordPolicy(password: string, confirmPassword: string): string | null {
  if (!password || !confirmPassword) return "Informe e confirme a nova senha.";
  if (password !== confirmPassword) return "A nova senha e a confirmacao nao coincidem.";
  if (password.length < 8) return "A nova senha deve ter no minimo 8 caracteres.";
  if (!/[A-Z]/.test(password)) return "A nova senha deve conter pelo menos uma letra maiuscula.";
  if (!/[0-9]/.test(password)) return "A nova senha deve conter pelo menos um numero.";
  return null;
}

export function createPhpApiFallbackRouter(onSettingsChanged: () => void): Router {
  const router = Router();

  router.get("/api-proxy/admin/settings", requireSettingsManage, async (_req, res, next) => {
    try {
      res.setHeader("Cache-Control", "private, no-store");
      res.json(await fetchSettings());
    } catch (error) {
      next(error);
    }
  });

  router.patch("/api-proxy/settings", expressJson(), requireSettingsManage, async (req, res, next) => {
    try {
      const payload = req.body as Record<string, unknown>;
      const allowed = new Set<string>(SETTINGS_KEYS);
      const entries = Object.entries(payload).filter(([key]) => allowed.has(key));

      if (entries.length === 0) {
        jsonError(res, 422, "Nenhuma chave valida enviada.");
        return;
      }

      const client = await getPool().connect();
      try {
        await client.query("BEGIN");
        for (const [key, value] of entries) {
          await client.query(
            `INSERT INTO site_settings (key, value, updated_at)
             VALUES ($1, $2, NOW())
             ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
            [key, String(value ?? "")],
          );
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }

      onSettingsChanged();
      res.json({ saved: Object.fromEntries(entries.map(([key, value]) => [key, String(value ?? "")])), count: entries.length });
    } catch (error) {
      next(error);
    }
  });

  router.post("/api-proxy/contact/test-smtp", expressJson(), requireSettingsManage, async (_req, res, next) => {
    try {
      const settings = await fetchSettings();
      const smtp = getSmtpSettings(settings);
      if (!isSmtpConfigured(smtp)) {
        res.status(422).json({ sent: false, error: "SMTP nao configurado. Preencha Host, Usuario e E-mail Remetente." });
        return;
      }

      const company = settings["company.name"] || "Interhair Look";
      const transport = createTransport(smtp);
      await transport.sendMail({
        from: { address: smtp.fromEmail, name: smtp.fromName },
        to: smtp.fromEmail,
        subject: `Teste SMTP - ${company}`,
        text: `SMTP funcionando! Este e um teste automatico do painel ${company}.`,
        html: `<p>SMTP funcionando!</p><p>As configuracoes de e-mail do painel <strong>${company}</strong> estao corretas.</p>`,
      });

      res.json({ sent: true, message: `E-mail de teste enviado para ${smtp.fromEmail}!` });
    } catch (error) {
      logger.warn({ err: error }, "SMTP test failed in Node fallback");
      res.status(422).json({ sent: false, error: error instanceof Error ? error.message : "Falha no envio SMTP." });
    }
  });

  router.post("/api-proxy/auth/forgot-password", expressJson(), async (req, res, next) => {
    try {
      const email = String(req.body?.email ?? "").trim().toLowerCase();
      if (!email || !email.includes("@")) {
        jsonError(res, 422, "Informe um e-mail valido.");
        return;
      }

      const neutral = "Se o e-mail existir, enviaremos o link de recuperacao em instantes.";
      const userResult = await getPool().query(
        `SELECT uuid, email, full_name
           FROM users
          WHERE email = $1
            AND status = 'active'
            AND credential_access_status = 'ENABLED'
          LIMIT 1`,
        [email],
      );

      if (userResult.rowCount === 0) {
        res.json({ message: neutral });
        return;
      }

      const settings = await fetchSettings();
      const smtp = getSmtpSettings(settings);
      if (!isSmtpConfigured(smtp)) {
        logger.warn("Password reset requested, but SMTP is not configured.");
        res.json({ message: neutral });
        return;
      }

      const user = userResult.rows[0] as { uuid: string; email: string; full_name: string };
      const token = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
      const client = await getPool().connect();
      try {
        await client.query("BEGIN");
        await client.query("UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL", [user.uuid]);
        await client.query(
          `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, requested_ip)
           VALUES ($1, $2, NOW() + ($3::text)::interval, $4)`,
          [user.uuid, tokenHash, `${PASSWORD_RESET_TTL_MINUTES} minutes`, req.ip],
        );
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }

      const resetUrl = `${resolveFrontendUrl(req)}/reset-password?token=${encodeURIComponent(token)}`;
      const company = settings["company.name"] || "Interhair Look";
      const emailBody = buildResetEmail(company, user.full_name, resetUrl);

      try {
        await createTransport(smtp).sendMail({
          from: { address: smtp.fromEmail, name: smtp.fromName },
          to: { address: user.email, name: user.full_name },
          subject: `Recuperacao de senha - ${company}`,
          text: emailBody.text,
          html: emailBody.html,
        });
      } catch (error) {
        await getPool().query("UPDATE password_reset_tokens SET used_at = NOW() WHERE token_hash = $1 AND used_at IS NULL", [tokenHash]);
        logger.warn({ err: error }, "Password reset email failed in Node fallback");
      }

      res.json({ message: neutral });
    } catch (error) {
      next(error);
    }
  });

  router.post("/api-proxy/auth/reset-password", expressJson(), async (req, res, next) => {
    try {
      const token = String(req.body?.token ?? "").trim();
      const newPassword = String(req.body?.newPassword ?? "");
      const confirmPassword = String(req.body?.confirmPassword ?? "");
      const policyError = enforcePasswordPolicy(newPassword, confirmPassword);

      if (!/^[a-f0-9]{64}$/i.test(token)) {
        jsonError(res, 422, "Link de recuperacao invalido ou expirado.");
        return;
      }
      if (policyError) {
        jsonError(res, 422, policyError);
        return;
      }

      const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
      const client = await getPool().connect();
      try {
        await client.query("BEGIN");
        const tokenResult = await client.query(
          `SELECT prt.id, prt.user_id, u.password_hash
             FROM password_reset_tokens prt
             JOIN users u ON u.uuid = prt.user_id
            WHERE prt.token_hash = $1
              AND prt.used_at IS NULL
              AND prt.expires_at > NOW()
              AND u.status = 'active'
              AND u.credential_access_status = 'ENABLED'
            LIMIT 1`,
          [tokenHash],
        );

        if (tokenResult.rowCount === 0) {
          await client.query("ROLLBACK");
          jsonError(res, 422, "Link de recuperacao invalido ou expirado.");
          return;
        }

        const row = tokenResult.rows[0] as { id: number; user_id: string; password_hash: string };
        if (await bcrypt.compare(newPassword, row.password_hash)) {
          await client.query("ROLLBACK");
          jsonError(res, 422, "A nova senha nao pode ser igual a senha atual.");
          return;
        }

        const passwordHash = await bcrypt.hash(newPassword, 12);
        await client.query("UPDATE users SET password_hash = $1, updated_at = NOW() WHERE uuid = $2", [passwordHash, row.user_id]);
        await client.query("UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1", [row.id]);
        await client.query("UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL", [row.user_id]);
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }

      res.json({ message: "Senha redefinida com sucesso." });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

function expressJson() {
  return express.json({ limit: "200kb" });
}
