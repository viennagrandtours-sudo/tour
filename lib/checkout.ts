import type Stripe from "stripe";
import { getTranslations } from "next-intl/server";
import { isLocale } from "@/i18n/routing";
import { createCheckout, type CheckoutSource } from "@/lib/payments";
import { getSupabaseServer } from "@/lib/supabase";
import { tourTierKey, type TourType } from "@/lib/tours";
import { formatTourDate } from "@/lib/format-date";

export type CheckoutBooking = {
  id: string;
  email: string;
  tour_type: TourType;
  date: string;
  time: string;
  guest_count: number;
  amount_cents: number;
  locale?: string | null;
};

/**
 * Open a Stripe Checkout page for a stored booking and remember its session.
 * If the session can't be stored it is closed again: a payment we could not
 * match to a booking is worse than no payment.
 */
export async function startCheckout(
  booking: CheckoutBooking,
  opts: { origin: string; source: CheckoutSource; test?: boolean },
): Promise<Stripe.Checkout.Session & { url: string }> {
  const locale = isLocale(booking.locale ?? "") ? (booking.locale as string) : "en";
  const t = await getTranslations({ locale, namespace: "tours" });
  const tier = tourTierKey(booking.tour_type);

  const back = new URLSearchParams({
    tour: booking.tour_type,
    date: booking.date,
    time: booking.time,
    guests: String(booking.guest_count),
    unpaid: booking.id,
    ...(opts.test ? { test: "1" } : {}),
  });

  const session = await createCheckout({
    bookingId: booking.id,
    email: booking.email,
    guests: opts.test ? 1 : booking.guest_count,
    amountCents: booking.amount_cents,
    productName: `${opts.test ? "TEST: " : ""}Vienna Grand Tours ${t(`tiers.${tier}.name`)} (${t(`tiers.${tier}.duration`)})`,
    productDescription: `${formatTourDate(booking.date, locale)}, ${booking.time}`,
    locale,
    source: opts.source,
    successUrl: `${opts.origin}/${locale}/book/complete?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl:
      opts.source === "web" ? `${opts.origin}/${locale}/book?${back}` : `${opts.origin}/${locale}`,
  });
  if (!session.url) throw new Error("Stripe returned no checkout URL");

  const { error } = await getSupabaseServer()!
    .from("bookings")
    .update({ stripe_checkout_session_id: session.id })
    .eq("id", booking.id);
  if (error) {
    const { getStripe } = await import("@/lib/stripe");
    await getStripe().checkout.sessions.expire(session.id).catch(() => {});
    throw new Error(`Could not store the checkout session: ${error.message}`);
  }

  return session as Stripe.Checkout.Session & { url: string };
}
