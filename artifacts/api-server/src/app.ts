import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import session from "express-session";
import path from "path";
import { fileURLToPath } from "url";
import { createProxyMiddleware } from "http-proxy-middleware";
import router from "./routes";
import { logger } from "./lib/logger";
import { WebhookHandlers } from "./webhookHandlers";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app: Express = express();

const isProduction = process.env.NODE_ENV === "production";
const phpApiUrl = process.env.PHP_API_URL ?? "http://127.0.0.1:8000";

// ── Stripe webhook BEFORE express.json() ──────────────────────────────────
app.post(
  "/api/stripe/webhook",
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

// ── Logging ────────────────────────────────────────────────────────────────
app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  })
);

// ── Session ───────────────────────────────────────────────────────────────
app.use(
  session({
    secret: process.env.SESSION_SECRET ?? "capellahair-secret-2024",
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: isProduction,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    },
  })
);

// ── General middleware ─────────────────────────────────────────────────────
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Proxy para PHP API (/api-proxy → PHP /api, /uploads → PHP /uploads) ──
// Em desenvolvimento, o Vite dev server faz esse proxy automaticamente.
// Em produção (Hostinger), o api-server faz o proxy diretamente.
if (isProduction) {
  const phpProxy = createProxyMiddleware({
    target: phpApiUrl,
    changeOrigin: true,
    logger: console,
  });

  app.use(
    "/api-proxy",
    createProxyMiddleware({
      target: phpApiUrl,
      changeOrigin: true,
      pathRewrite: (path) => `/api${path}`,
      logger: console,
    })
  );

  app.use(
    "/uploads",
    createProxyMiddleware({
      target: phpApiUrl,
      changeOrigin: true,
      pathRewrite: (path) => `/uploads${path}`,
      logger: console,
    })
  );

  logger.info({ phpApiUrl }, "PHP API proxy configured");
}

// ── Node.js API routes ────────────────────────────────────────────────────
app.use("/api", router);

// ── Frontend React (apenas em produção) ───────────────────────────────────
// O build da Hostinger copia os arquivos do React para ./public/
if (isProduction) {
  const publicDir = path.resolve(__dirname, "..", "public");
  app.use(express.static(publicDir));

  // SPA fallback — qualquer rota não reconhecida retorna o index.html
  app.get("/*splat", (_req, res) => {
    res.sendFile(path.join(publicDir, "index.html"));
  });

  logger.info({ publicDir }, "Serving React static files");
}

export default app;
