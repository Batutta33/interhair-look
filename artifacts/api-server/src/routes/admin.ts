import { Router, type IRouter } from "express";
import { desc, sql, asc, eq } from "drizzle-orm";
import { db, ordersTable, productsTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/admin/dashboard", async (req, res): Promise<void> => {
  const revenueRaw = await db.execute(
    sql`SELECT COALESCE(SUM(total), 0)::float as total FROM orders WHERE status = 'pago'`
  );
  const totalRevenue = Number((revenueRaw.rows[0] as any)?.total ?? 0);

  const ordersCountRaw = await db.execute(
    sql`SELECT COUNT(*)::int as total FROM orders`
  );
  const totalOrders = Number((ordersCountRaw.rows[0] as any)?.total ?? 0);

  const productsCountRaw = await db.execute(
    sql`SELECT COUNT(*)::int as total FROM products WHERE active = true`
  );
  const totalProducts = Number((productsCountRaw.rows[0] as any)?.total ?? 0);

  const customersCountRaw = await db.execute(
    sql`SELECT COUNT(DISTINCT customer_email)::int as total FROM orders`
  );
  const totalCustomers = Number((customersCountRaw.rows[0] as any)?.total ?? 0);

  const recentOrdersRaw = await db
    .select()
    .from(ordersTable)
    .orderBy(desc(ordersTable.createdAt))
    .limit(10);

  const recentOrders = recentOrdersRaw.map((o) => ({
    id: o.id,
    customerName: o.customerName,
    customerEmail: o.customerEmail,
    customerPhone: o.customerPhone ?? null,
    customerAddress: o.customerAddress ?? null,
    items: o.items as any[],
    subtotal: Number(o.subtotal),
    total: Number(o.total),
    status: o.status,
    stripeSessionId: o.stripeSessionId ?? null,
    stripePaymentIntentId: o.stripePaymentIntentId ?? null,
    notes: o.notes ?? null,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
  }));

  const revenueByMonthRaw = await db.execute(
    sql`
      SELECT
        TO_CHAR(created_at, 'YYYY-MM') as month,
        COALESCE(SUM(total), 0)::float as revenue,
        COUNT(*)::int as orders
      FROM orders
      WHERE status = 'pago'
        AND created_at >= NOW() - INTERVAL '12 months'
      GROUP BY TO_CHAR(created_at, 'YYYY-MM')
      ORDER BY month ASC
    `
  );

  const revenueByMonth = (revenueByMonthRaw.rows as any[]).map((r) => ({
    month: r.month,
    revenue: Number(r.revenue),
    orders: Number(r.orders),
  }));

  const ordersByStatusRaw = await db.execute(
    sql`
      SELECT status, COUNT(*)::int as count
      FROM orders
      GROUP BY status
    `
  );

  const ordersByStatus = (ordersByStatusRaw.rows as any[]).map((r) => ({
    status: r.status,
    count: Number(r.count),
  }));

  const topProductsRaw = await db.execute(
    sql`
      SELECT
        (item->>'productId')::int as "productId",
        item->>'productName' as "productName",
        SUM((item->>'quantity')::int)::int as "totalSold",
        SUM((item->>'price')::float * (item->>'quantity')::int)::float as "totalRevenue"
      FROM orders,
           jsonb_array_elements(items::jsonb) as item
      WHERE status = 'pago'
      GROUP BY (item->>'productId')::int, item->>'productName'
      ORDER BY "totalSold" DESC
      LIMIT 5
    `
  );

  const topProducts = (topProductsRaw.rows as any[]).map((r) => ({
    productId: r.productId,
    productName: r.productName,
    totalSold: Number(r.totalSold),
    totalRevenue: Number(r.totalRevenue),
  }));

  res.json({
    totalRevenue,
    totalOrders,
    totalProducts,
    totalCustomers,
    recentOrders,
    revenueByMonth,
    ordersByStatus,
    topProducts,
  });
});

router.get("/admin/inventory", async (req, res): Promise<void> => {
  const products = await db
    .select()
    .from(productsTable)
    .orderBy(productsTable.stock);

  const mapped = products.map((p) => ({
    id: p.id,
    name: p.name,
    type: p.type,
    color: p.color,
    gender: p.gender,
    images: p.images,
    price: Number(p.price),
    stock: p.stock,
    active: p.active,
    updatedAt: p.updatedAt.toISOString(),
  }));

  const critical = mapped.filter((p) => p.stock <= 3).length;
  const low = mapped.filter((p) => p.stock > 3 && p.stock <= 10).length;
  const ok = mapped.filter((p) => p.stock > 10).length;
  const totalStock = mapped.reduce((acc, p) => acc + p.stock, 0);

  res.json({
    products: mapped,
    summary: { critical, low, ok, total: mapped.length, totalStock },
  });
});

router.patch("/admin/inventory/:id/stock", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  const { stock } = req.body;

  if (isNaN(id) || typeof stock !== "number" || stock < 0) {
    res.status(400).json({ error: "Dados inválidos" });
    return;
  }

  const [product] = await db
    .update(productsTable)
    .set({ stock })
    .where(eq(productsTable.id, id))
    .returning();

  if (!product) {
    res.status(404).json({ error: "Produto não encontrado" });
    return;
  }

  res.json({ id: product.id, stock: product.stock });
});

export default router;
