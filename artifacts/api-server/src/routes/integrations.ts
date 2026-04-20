import { Router, type IRouter } from "express";
import Stripe from "stripe";
import { getSecret, writeSecret, deleteSecret } from "../lib/secrets";
import { resetStripeSync } from "../stripeClient";

const router: IRouter = Router();

router.get("/admin/integrations/status", async (req, res): Promise<void> => {
  const stripeKey = await getSecret("STRIPE_SECRET_KEY");
  const stripeConnected = !!stripeKey && stripeKey.startsWith("sk_");

  const stripeKeyPreview = stripeKey
    ? `${stripeKey.substring(0, 8)}${"•".repeat(20)}${stripeKey.slice(-4)}`
    : null;

  res.json({
    stripe: {
      connected: stripeConnected,
      keyPreview: stripeKeyPreview,
      mode: stripeKey?.startsWith("sk_live") ? "live" : stripeKey?.startsWith("sk_test") ? "test" : null,
    },
  });
});

router.post("/admin/integrations/stripe", async (req, res): Promise<void> => {
  const { key } = req.body as { key?: string };

  if (!key || typeof key !== "string" || key.trim() === "") {
    res.status(400).json({ error: "Chave inválida" });
    return;
  }

  const trimmed = key.trim();

  if (!trimmed.startsWith("sk_")) {
    res.status(400).json({ error: "A chave deve começar com sk_live_ ou sk_test_" });
    return;
  }

  try {
    const testStripe = new Stripe(trimmed);
    await testStripe.balance.retrieve();
  } catch (err: any) {
    if (err?.type === "StripeAuthenticationError") {
      res.status(400).json({ error: "Chave inválida ou sem permissões. Verifique e tente novamente." });
      return;
    }
  }

  await writeSecret("STRIPE_SECRET_KEY", trimmed);
  resetStripeSync();

  res.json({ ok: true, mode: trimmed.startsWith("sk_live") ? "live" : "test" });
});

router.delete("/admin/integrations/stripe", async (req, res): Promise<void> => {
  await deleteSecret("STRIPE_SECRET_KEY");
  resetStripeSync();
  res.json({ ok: true });
});

export default router;
