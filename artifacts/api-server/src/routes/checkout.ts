import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, ordersTable, productsTable } from "@workspace/db";
import { CreateCheckoutSessionBody, ConfirmCheckoutParams } from "@workspace/api-zod";
import { getUncachableStripeClient } from "../stripeClient";
import { logger } from "../lib/logger";

const router: IRouter = Router();

type CheckoutItemInput = {
  productId: number;
  productName: string;
  productImage: string;
  price: number;
  quantity: number;
};

function mapOrder(o: typeof ordersTable.$inferSelect) {
  return {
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
  };
}

router.post("/checkout/session", async (req, res): Promise<void> => {
  const parsed = CreateCheckoutSessionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { customerName, customerEmail, customerPhone, customerAddress, items, notes } = parsed.data;
  const checkoutItems = items as CheckoutItemInput[];

  const subtotal = checkoutItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const total = subtotal;

  let stripe: Awaited<ReturnType<typeof getUncachableStripeClient>> | null = null;
  let stripeSessionId: string | null = null;
  let checkoutUrl: string | null = null;

  try {
    stripe = await getUncachableStripeClient();

    const lineItems = await Promise.all(
      checkoutItems.map(async (item) => {
        const [product] = await db
          .select()
          .from(productsTable)
          .where(eq(productsTable.id, item.productId));

        if (product?.stripePriceId) {
          return { price: product.stripePriceId, quantity: item.quantity };
        }

        return {
          price_data: {
            currency: "brl",
            unit_amount: Math.round(item.price * 100),
            product_data: {
              name: item.productName,
              images: item.productImage ? [item.productImage] : [],
            },
          },
          quantity: item.quantity,
        };
      })
    );

    const baseUrl = `https://${process.env.REPLIT_DOMAINS?.split(",")[0]}`;

    const [order] = await db
      .insert(ordersTable)
      .values({
        customerName,
        customerEmail,
        customerPhone: customerPhone ?? null,
        customerAddress: customerAddress ?? null,
        items: checkoutItems as any,
        subtotal: String(subtotal),
        total: String(total),
        status: "pendente",
        notes: notes ?? null,
      })
      .returning();

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: lineItems,
      mode: "payment",
      customer_email: customerEmail,
      success_url: `${baseUrl}/checkout/sucesso?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/checkout/cancelado`,
      metadata: { orderId: String(order.id) },
    });

    stripeSessionId = session.id;
    checkoutUrl = session.url;

    const [updatedOrder] = await db
      .update(ordersTable)
      .set({ stripeSessionId: session.id })
      .where(eq(ordersTable.id, order.id))
      .returning();

    res.json({
      url: session.url,
      orderId: updatedOrder.id,
      sessionId: session.id,
    });
    return;
  } catch (err) {
    req.log.warn({ err }, "Stripe not available, creating order without payment");
  }

  const [order] = await db
    .insert(ordersTable)
    .values({
      customerName,
      customerEmail,
      customerPhone: customerPhone ?? null,
      customerAddress: customerAddress ?? null,
      items: checkoutItems as any,
      subtotal: String(subtotal),
      total: String(total),
      status: "pendente",
      notes: notes ?? null,
    })
    .returning();

  res.json({
    url: null,
    orderId: order.id,
    sessionId: "",
  });
});

router.get("/checkout/confirm/:sessionId", async (req, res): Promise<void> => {
  const params = ConfirmCheckoutParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const { sessionId } = params.data;

  const [order] = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.stripeSessionId, sessionId));

  if (order) {
    if (order.status === "pendente") {
      const [updated] = await db
        .update(ordersTable)
        .set({ status: "pago" })
        .where(eq(ordersTable.id, order.id))
        .returning();
      res.json(mapOrder(updated));
      return;
    }
    res.json(mapOrder(order));
    return;
  }

  try {
    const stripe = await getUncachableStripeClient();
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const orderId = session.metadata?.orderId;

    if (orderId) {
      const [dbOrder] = await db
        .select()
        .from(ordersTable)
        .where(eq(ordersTable.id, parseInt(orderId, 10)));

      if (dbOrder) {
        const [updated] = await db
          .update(ordersTable)
          .set({
            status: "pago",
            stripePaymentIntentId: session.payment_intent as string | null,
          })
          .where(eq(ordersTable.id, dbOrder.id))
          .returning();
        res.json(mapOrder(updated));
        return;
      }
    }
  } catch (err) {
    req.log.warn({ err }, "Could not retrieve Stripe session");
  }

  res.status(404).json({ error: "Pedido não encontrado" });
});

export default router;
