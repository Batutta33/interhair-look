import { Router, type IRouter } from "express";
import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { ListCustomersQueryParams } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/customers", async (req, res): Promise<void> => {
  const params = ListCustomersQueryParams.safeParse(req.query);
  const limit = params.success && params.data.limit ? params.data.limit : 50;
  const offset = params.success && params.data.offset ? params.data.offset : 0;

  const result = await db.execute(
    sql`
      SELECT
        customer_email as email,
        customer_name as name,
        customer_phone as phone,
        COUNT(*)::int as "totalOrders",
        SUM(total)::float as "totalSpent",
        MAX(created_at) as "lastOrderAt"
      FROM orders
      GROUP BY customer_email, customer_name, customer_phone
      ORDER BY MAX(created_at) DESC
      LIMIT ${limit} OFFSET ${offset}
    `
  );

  res.json(result.rows);
});

export default router;
