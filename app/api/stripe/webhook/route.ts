import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { recordRefund, releaseSession, settleSession } from "@/lib/payments";
import { stripeWebhookSecret, verifyWebhook } from "@/lib/stripe";

/**
 * Stripe → site. This, not the guest's return page, is what confirms a booking:
 * guests close the tab, lose signal or never come back.
 *
 * Endpoint: https://viennagrandtours.com/api/stripe/webhook
 * Events: checkout.session.completed, checkout.session.async_payment_succeeded,
 *         checkout.session.async_payment_failed, checkout.session.expired,
 *         charge.refunded
 */
export async function POST(req: NextRequest) {
  const secret = stripeWebhookSecret();
  if (!secret) {
    console.error("[stripe] webhook received but STRIPE_WEBHOOK_SECRET is not set");
    return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
  }

  let event: Stripe.Event;
  try {
    event = await verifyWebhook(await req.text(), req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  // Anything but a 2xx makes Stripe retry for up to three days, so a database
  // hiccup here never loses a payment.
  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const result = await settleSession(event.data.object);
        if (result.state === "error") throw new Error(result.message);
        break;
      }
      case "checkout.session.async_payment_failed":
      case "checkout.session.expired":
        await releaseSession(event.data.object);
        break;
      case "charge.refunded": {
        const charge = event.data.object;
        const intent =
          typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
        if (intent) await recordRefund(intent, charge.amount_refunded, charge.amount);
        break;
      }
    }
  } catch (err) {
    console.error(`[stripe] ${event.type} ${event.id} failed:`, err);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
