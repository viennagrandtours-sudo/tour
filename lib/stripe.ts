import Stripe from "stripe";

/**
 * Stripe client. Server-only.
 *
 *   STRIPE_SECRET_KEY      a restricted key (rk_…): Checkout Sessions write,
 *                          Charges and Refunds write, PaymentIntents read
 *   STRIPE_WEBHOOK_SECRET  signing secret (whsec_…) of the /api/stripe/webhook endpoint
 */

function env(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return !value || /your_|_here$|\.\.\.|…/i.test(value) ? undefined : value;
}

export function stripeConfigured(): boolean {
  return Boolean(env("STRIPE_SECRET_KEY"));
}

export function stripeWebhookSecret(): string | undefined {
  return env("STRIPE_WEBHOOK_SECRET");
}

/** True while the site uses a sandbox key, so no real money moves. */
export function stripeTestMode(): boolean {
  return /^(sk|rk)_test_/.test(env("STRIPE_SECRET_KEY") ?? "");
}

let cached: { key: string; client: Stripe } | null = null;

export function getStripe(): Stripe {
  const key = env("STRIPE_SECRET_KEY");
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  if (cached?.key !== key) {
    cached = {
      key,
      // Cloudflare Workers have no Node http stack; fetch works everywhere.
      client: new Stripe(key, {
        httpClient: Stripe.createFetchHttpClient(),
        maxNetworkRetries: 2,
        timeout: 15_000,
      }),
    };
  }
  return cached.client;
}

const webCrypto = Stripe.createSubtleCryptoProvider();

/** Throws unless the payload really was signed by Stripe. */
export function verifyWebhook(body: string, signature: string, secret: string): Promise<Stripe.Event> {
  return Stripe.webhooks.constructEventAsync(body, signature, secret, undefined, webCrypto);
}
