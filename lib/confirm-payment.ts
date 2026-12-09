import { getSupabaseServer } from "@/lib/supabase";
import { supabaseConfigured } from "@/lib/supabase-env";
import { findCheckoutsByReference, getCheckout, isCheckoutPaid, sumupConfigured } from "@/lib/sumup";
import { sendPaidBookingEmails } from "@/lib/booking-email";

/**
 * Confirm a booking after SumUp reports PAID, and email the guest and the owner.
 * Idempotent: already-confirmed bookings stay confirmed, and only the call
 * that actually flips the status sends the emails — so the
 * webhook and the /book/complete page racing each other can't send it twice.
 */
export async function confirmBookingAfterPayment(opts: {
  bookingId: string;
  checkoutId?: string;
  /** Guest's site locale, if the caller knows it — picks the email language. */
  locale?: string;
}): Promise<{ ok: true; status: string; already?: boolean } | { ok: false; error: string }> {
  if (!sumupConfigured()) {
    return { ok: false, error: "SumUp is not configured" };
  }

  const supabase = supabaseConfigured() ? getSupabaseServer() : null;

  let checkoutId = opts.checkoutId?.trim();
  if (!checkoutId && supabase) {
    const { data } = await supabase
      .from("bookings")
      .select("sumup_checkout_id")
      .eq("id", opts.bookingId)
      .maybeSingle();
    checkoutId = data?.sumup_checkout_id ?? undefined;
  }

  // No checkout id on our side (guest never returned to /book/complete, or the
  // id was never saved): ask SumUp for the checkouts made for this booking.
  if (!checkoutId) {
    try {
      const found = await findCheckoutsByReference(opts.bookingId);
      const pick = found.find(isCheckoutPaid) ?? found[0];
      checkoutId = pick?.id;
      if (checkoutId && supabase) {
        await supabase
          .from("bookings")
          .update({ sumup_checkout_id: checkoutId })
          .eq("id", opts.bookingId)
          .then(({ error }) => {
            if (error) console.warn("Could not store sumup_checkout_id:", error.message);
          });
      }
    } catch (err) {
      console.warn("SumUp lookup by checkout_reference failed:", err);
    }
  }

  if (!checkoutId) {
    return { ok: false, error: "No SumUp payment found for this booking" };
  }

  let checkout;
  try {
    checkout = await getCheckout(checkoutId);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not verify payment",
    };
  }

  if (!isCheckoutPaid(checkout)) {
    return {
      ok: false,
      error: `Payment not complete (status: ${checkout.status || "unknown"})`,
    };
  }

  if (
    checkout.checkout_reference &&
    checkout.checkout_reference !== opts.bookingId &&
    !opts.bookingId.startsWith(checkout.checkout_reference) &&
    !checkout.checkout_reference.startsWith(opts.bookingId.slice(0, 64))
  ) {
    return { ok: false, error: "Checkout does not match this booking" };
  }

  if (!supabase) {
    return { ok: true, status: "confirmed" };
  }

  const { data: existing, error: readError } = await supabase
    .from("bookings")
    .select("id, status")
    .eq("id", opts.bookingId)
    .maybeSingle();

  if (readError || !existing) {
    return { ok: false, error: "Booking not found" };
  }

  if (existing.status === "confirmed" || existing.status === "completed") {
    return { ok: true, status: existing.status, already: true };
  }

  // Conditional update: only one concurrent caller gets the row back.
  const { data: flipped, error: updateError } = await supabase
    .from("bookings")
    .update({ status: "confirmed" })
    .eq("id", opts.bookingId)
    .not("status", "in", "(confirmed,completed)")
    .select("id");

  if (updateError) {
    console.error("Failed to confirm booking after SumUp payment:", updateError);
    return { ok: false, error: "Could not update booking" };
  }

  if (!flipped?.length) {
    return { ok: true, status: "confirmed", already: true };
  }

  // Awaited rather than fire-and-forget: on serverless hosts work left
  // running after the response is sent may be frozen and never finish.
  await sendPaidBookingEmails(opts.bookingId, { locale: opts.locale });

  return { ok: true, status: "confirmed" };
}
