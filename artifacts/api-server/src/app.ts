import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import "express-session";
import path from "path";
import { fileURLToPath } from "url";
import { createProxyMiddleware } from "http-proxy-middleware";
import { logger } from "./lib/logger";
import { WebhookHandlers } from "./webhookHandlers";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app: Express = express();

const isProduction = process.env.NODE_ENV === "production";
const phpApiUrl = process.env.PHP_API_URL ?? "http://127.0.0.1:8000";

// ── Logging ────────────────────────────────────────────────────────────────
app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return { id: req.id, method: req.method, url: req.url?.split("?")[0] };
      },
      res(res) {
        return { statusCode: res.statusCode };
      },
    },
  })
);

// ── CORS ──────────────────────────────────────────────────────────────────
app.use(cors({ origin: true, credentials: true }));

// ── Stripe webhook — raw body, handled locally before any proxy ───────────
// IMPORTANT: must be registered BEFORE express.json() and before the proxy
app.post(
  "/api-proxy/stripe/webhook",
  express.raw({ type: "application/json" }),
  async (req, res): Promise<void> => {
    const signature = req.headers["stripe-signature"];
    if (!signature) {
      res.status(400).json({ error: "Missing stripe-signature" });
      return;
    }
    try {
      const sig = Array.isArray(signature) ? signature[0] : signature;
      await WebhookHandlers.processWebhook(req.body as Buffer, sig);
      res.status(200).json({ received: true });
    } catch (error: any) {
      logger.error({ err: error }, "Webhook error");
      res.status(400).json({ error: "Webhook processing error" });
    }
  }
);

// ── Proxy: /api-proxy/* → PHP API /api/* ─────────────────────────────────
// CRITICAL: must be BEFORE express.json() so POST bodies are not consumed
// before being forwarded. ECONNRESET occurs when the body stream is exhausted.
// Express strips "/api-proxy" prefix; pathRewrite re-adds "/api".
// e.g. POST /api-proxy/auth/login → PHP receives POST /api/auth/login
app.use(
  "/api-proxy",
  createProxyMiddleware({
    target: phpApiUrl,
    changeOrigin: true,
    pathRewrite: (path) => `/api${path}`,
  })
);

// ── Proxy: /uploads/* → PHP server /uploads/* ────────────────────────────
// Also before body parsing — avoids stream consumption for multipart uploads
app.use(
  "/uploads",
  createProxyMiddleware({
    target: phpApiUrl,
    changeOrigin: true,
    pathRewrite: (path) => `/uploads${path}`,
  })
);

logger.info({ phpApiUrl }, "PHP API proxy configured (api-proxy → PHP /api)");

// ── Body parsing — only needed for routes below (none currently) ──────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Frontend React (static files) ─────────────────────────────────────────
const publicDir = path.resolve(__dirname, "..", "public");
app.use(
  express.static(publicDir, {
    etag: true,
    setHeaders: (res, filePath) => {
      if (filePath.endsWith(".html")) {
        res.setHeader("Cache-Control", "no-cache");
        return;
      }

      const hasFingerprint = /\.[a-f0-9]{8,}\./i.test(path.basename(filePath));
      if (hasFingerprint) {
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        return;
      }

      res.setHeader(
        "Cache-Control",
        isProduction ? "public, max-age=3600, stale-while-revalidate=86400" : "no-cache",
      );
    },
  })
);

// SPA fallback — all unmatched routes return index.html
app.get("/*splat", (_req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

logger.info({ publicDir }, "Serving React static files");

export default app;
