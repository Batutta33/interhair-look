import { StripeSync } from 'stripe-replit-sync';
import Stripe from 'stripe';
import { getSecret } from './lib/secrets';

let stripeSyncInstance: StripeSync | null = null;

export function resetStripeSync(): void {
  stripeSyncInstance = null;
}

export async function getStripeSync(): Promise<StripeSync> {
  if (stripeSyncInstance) return stripeSyncInstance;

  const stripeSecretKey = (await getSecret('STRIPE_SECRET_KEY')) ?? '';
  const databaseUrl = process.env['DATABASE_URL']!;

  stripeSyncInstance = new StripeSync({
    stripeSecretKey,
    databaseUrl,
    poolConfig: {
      connectionString: databaseUrl,
      max: 5,
    },
  });

  return stripeSyncInstance;
}

export async function getUncachableStripeClient(): Promise<Stripe> {
  const sync = await getStripeSync();
  return sync.stripe;
}
