import { pool } from "@workspace/db";
import { logger } from "./logger";

const ADVISORY_LOCK_KEY = 90321077;

const INDEX_STATEMENTS = [
  `CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_products_status_created_at
     ON products(status, created_at DESC)`,
  `CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_products_status_category_created_at
     ON products(status, category, created_at DESC)`,
  `CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_status_created_at
     ON orders(status, created_at DESC)`,
  `CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_customer_email_created_at
     ON orders(customer_email, created_at DESC)`,
  `CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_store_videos_status_sort_created_at
     ON store_videos(status, sort_order, created_at ASC)`,
  `CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_contact_messages_ip_created_at
     ON contact_messages(ip_address, created_at DESC)`,
  `CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_home_banners_active_sort_created_at
     ON home_banners(active, sort_order, created_at ASC)`,
] as const;

const ANALYZE_STATEMENTS = [
  "ANALYZE products",
  "ANALYZE orders",
  "ANALYZE store_videos",
  "ANALYZE contact_messages",
  "ANALYZE home_banners",
] as const;

async function runStatementSafely(sql: string): Promise<void> {
  try {
    await pool.query(sql);
  } catch (error) {
    logger.warn({ err: error, sql }, "Performance bootstrap statement failed");
  }
}

export async function ensurePerformanceIndexes(): Promise<void> {
  const enabled = process.env.PERF_INDEX_BOOTSTRAP !== "false";
  if (!enabled) {
    logger.info("PERF_INDEX_BOOTSTRAP=false, skipping index bootstrap");
    return;
  }

  let lockAcquired = false;
  try {
    const lockResult = await pool.query<{ locked: boolean }>(
      "SELECT pg_try_advisory_lock($1) AS locked",
      [ADVISORY_LOCK_KEY],
    );
    lockAcquired = lockResult.rows[0]?.locked === true;

    if (!lockAcquired) {
      logger.info("Performance bootstrap already running elsewhere, skipping");
      return;
    }

    logger.info("Starting performance index bootstrap");
    for (const sql of INDEX_STATEMENTS) {
      await runStatementSafely(sql);
    }
    for (const sql of ANALYZE_STATEMENTS) {
      await runStatementSafely(sql);
    }
    logger.info("Performance index bootstrap finished");
  } catch (error) {
    logger.error({ err: error }, "Failed to run performance index bootstrap");
  } finally {
    if (lockAcquired) {
      try {
        await pool.query("SELECT pg_advisory_unlock($1)", [ADVISORY_LOCK_KEY]);
      } catch (error) {
        logger.warn({ err: error }, "Failed to release performance bootstrap lock");
      }
    }
  }
}

