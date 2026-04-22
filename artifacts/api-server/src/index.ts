import app from "./app";
import { logger } from "./lib/logger";
import { ensurePerformanceIndexes } from "./lib/performance-bootstrap";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

// Initialize Stripe migrations only if Stripe connector is available
async function initStripe(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    logger.warn("DATABASE_URL not set, skipping Stripe initialization");
    return;
  }

  const stripeKey = process.env['STRIPE_SECRET_KEY'];
  if (!stripeKey) {
    logger.info("STRIPE_SECRET_KEY not set — skipping Stripe initialization");
    return;
  }

  try {
    const { runMigrations } = await import("stripe-replit-sync");
    await runMigrations({ databaseUrl });
    logger.info("Stripe schema ready");
  } catch (err) {
    logger.error({ err }, "Failed to run Stripe migrations");
  }
}

await initStripe();
await ensurePerformanceIndexes();

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
});
