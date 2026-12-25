import type Stripe from "stripe";
import { getSupabaseServer } from "@/lib/supabase";
import { supabaseConfigured } from "@/lib/supabase-env";
import { getStripe } from "@/lib/stripe";
import { sendPaidBookingEmails } from "@/lib/booking-email";
import { isLocale } from "@/i18n/routing";

/**
 * Everything that moves a booking's payment along. Stripe is the source of
 * truth: a booking is only marked paid from a Checkout Session fetched from, or
 * signed by, Stripe.
 */

/** Lets Stripe's Dashboard compare this checkout flow with later versions. */
const INTEGRATION_ID = "vgt_web_booking_qkzmwtrb";

export type CheckoutSource = "web" | "admin";

/** Stripe's shortest allowed session life; the database holds the cars for 35. */
const WEB_EXPIRY_MS = 30 * 60 * 1000 + 30 * 1000;
/** Payment links sent to a guest by hand live as long as Stripe allows. */
const LINK_EXPIRY_MS = 23.5 * 60 * 60 * 1000;

export type CheckoutInput = {
  bookingId: string;
  email: string;
  guests: number;
  amountCents: number;
  /** e.g. "Silver tour, 1 hour" in the guest's language */
  productName: string;
  /** e.g. "Saturday, 5 December 2026, 11:00" */
  productDescription: string;
  locale: string;
  source: CheckoutSource;
  successUrl: string;
  cancelUrl: string;
};

export async function createCheckout(input: CheckoutInput): Promise<Stripe.Checkout.Session> {
  // Show "€39 × 3" when it divides evenly, otherwise one line with the total.
  const perGuest = input.amountCents / input.guests;
  const even = Number.isInteger(perGuest);
  const metadata = { booking_id: input.bookingId, source: input.source };

  // payment_method_types is left out on purpose: Stripe then offers whatever is
  // enabled in the Dashboard and suits the guest (cards, Apple Pay, EPS…).
  return getStripe().checkout.sessions.create({
      mode: "payment",
      submit_type: "book",
      locale: isLocale(input.locale) ? input.locale : "auto",
      customer_email: input.email,
      client_reference_id: input.bookingId,
      integration_identifier: INTEGRATION_ID,
      metadata,
      payment_intent_data: { metadata, description: `${input.productName} · ${input.productDescription}` },
      line_items: [
        {
          quantity: even ? input.guests : 1,
          price_data: {
            currency: "eur",
            unit_amount: even ? perGuest : input.amountCents,
            product_data: { name: input.productName, description: input.productDescription },
          },
        },
      ],
      expires_at: Math.floor(
        (Date.now() + (input.source === "web" ? WEB_EXPIRY_MS : LINK_EXPIRY_MS)) / 1000,
      ),
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
  });
}

export type ConfirmResult =
  | { state: "confirmed"; bookingId: string; already: boolean }
  | { state: "processing"; bookingId: string }
  | { state: "unpaid"; bookingId: string | null }
  | { state: "not_found"; bookingId: string | null }
  | { state: "error"; message: string };

function idOf(value: string | { id: string } | null | undefined): string | null {
  return typeof value === "string" ? value : (value?.id ?? null);
}

/**
 * Settle a booking from its Checkout Session. Called by the webhook and by the
 * guest's return page, in any order and any number of times: only the call that
 * sets `paid_at` sends the emails.
 *
 * `paid_at` (not the status) is what makes this safe to repeat. A guest who
 * reopens the success page after a refund still has a session marked "paid",
 * and must not bring the cancelled booking back to life.
 */
export async function settleSession(session: Stripe.Checkout.Session): Promise<ConfirmResult> {
  const bookingId = session.client_reference_id ?? session.metadata?.booking_id ?? null;
  if (!bookingId) return { state: "not_found", bookingId: null };

  const supabase = supabaseConfigured() ? getSupabaseServer() : null;
  if (!supabase) return { state: "error", message: "Supabase is not configured" };

  if (session.payment_status === "unpaid") {
    if (session.status !== "complete") return { state: "unpaid", bookingId };
    // Bank debits and transfers: checkout is done, the money is still on its way.
    const { error } = await supabase
      .from("bookings")
      .update({ payment_status: "processing" })
      .eq("id", bookingId)
      .is("paid_at", null);
    if (error) return { state: "error", message: error.message };
    return { state: "processing", bookingId };
  }

  const { data: flipped, error } = await supabase
    .from("bookings")
    .update({
      status: "confirmed",
      payment_status: "paid",
      paid_at: new Date().toISOString(),
      amount_cents: session.amount_total,
      stripe_checkout_session_id: session.id,
      stripe_payment_intent_id: idOf(session.payment_intent),
    })
    .eq("id", bookingId)
    .is("paid_at", null)
    .select("id");

  if (error) return { state: "error", message: error.message };

  if (flipped?.length) {
    // Awaited: on Workers, work left running after the response is cut off.
    await sendPaidBookingEmails(bookingId);
    return { state: "confirmed", bookingId, already: false };
  }

  const { data: existing } = await supabase
    .from("bookings")
    .select("id")
    .eq("id", bookingId)
    .maybeSingle();
  if (existing) return { state: "confirmed", bookingId, already: true };

  console.error(`[payments] paid session ${session.id} has no booking ${bookingId}`);
  return { state: "not_found", bookingId };
}

/** The guest never paid: give the cars back. Payment links don't cancel anything. */
export async function releaseSession(session: Stripe.Checkout.Session): Promise<void> {
  const bookingId = session.client_reference_id;
  const supabase = supabaseConfigured() ? getSupabaseServer() : null;
  if (!bookingId || !supabase || session.metadata?.source === "admin") return;

  const { error } = await supabase
    .from("bookings")
    .update({ status: "cancelled", payment_status: "unpaid" })
    .eq("id", bookingId)
    .eq("stripe_checkout_session_id", session.id)
    .eq("status", "awaiting_payment")
    .is("paid_at", null);
  if (error) throw new Error(error.message);
}

/** Record a refund, whether it was started in /admin or in the Stripe Dashboard. */
export async function recordRefund(
  paymentIntentId: string,
  refundedCents: number,
  totalCents: number,
): Promise<void> {
  const supabase = supabaseConfigured() ? getSupabaseServer() : null;
  if (!supabase) return;

  const full = refundedCents >= totalCents;
  const { error } = await supabase
    .from("bookings")
    .update({
      refunded_cents: refundedCents,
      payment_status: full ? "refunded" : "partially_refunded",
    })
    .eq("stripe_payment_intent_id", paymentIntentId);
  if (error) throw new Error(error.message);

  if (full) {
    // A tour that already ran stays on the books as completed.
    await supabase
      .from("bookings")
      .update({ status: "cancelled" })
      .eq("stripe_payment_intent_id", paymentIntentId)
      .neq("status", "completed");
  }
}

/**
 * Close an unpaid checkout so it can no longer be paid. Returns false when it
 * turned out to be paid already, in which case the booking must not be dropped.
 */
export async function closeCheckout(sessionId: string): Promise<boolean> {
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.status === "complete") return false;
  if (session.status === "open") await stripe.checkout.sessions.expire(sessionId);
  return true;
}
