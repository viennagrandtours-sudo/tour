import { NextRequest, NextResponse } from "next/server";
import { confirmBookingAfterPayment } from "@/lib/confirm-payment";
import { getCheckout, sumupConfigured } from "@/lib/sumup";

/**
 * SumUp can POST transaction status to return_url when configured on the checkout.
 * We also accept a generic JSON body with checkout id / reference.
 *
 * Configure this URL in the checkout create call as return_url, e.g.
 *   https://your-domain/api/sumup/webhook
 */
export async function POST(req: NextRequest) {
  if (!sumupConfigured()) {
    return NextResponse.json({ error: "SumUp not configured" }, { status: 503 });
  }

  // Optional shared-secret check: SumUp's callback carries no signature, but
  // the return_url we register with SumUp (app/api/bookings/route.ts) can
  // include this token, so a POST without it is very unlikely to be genuine.
  // Not required for correctness — confirmBookingAfterPayment always
  // re-verifies with SumUp's own API before trusting anything below — this
  // just cuts unnecessary SumUp lookups from probing/replayed requests.
  const webhookSecret = process.env.SUMUP_WEBHOOK_SECRET?.trim();
  if (webhookSecret && req.nextUrl.searchParams.get("token") !== webhookSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let payload: Record<string, unknown> = {};
  const contentType = req.headers.get("content-type") || "";

  try {
    if (contentType.includes("application/json")) {
      payload = await req.json();
    } else {
      const form = await req.formData();
      form.forEach((value, key) => {
        payload[key] = typeof value === "string" ? value : value.name;
      });
    }
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const checkoutId = String(
    payload.id ||
      payload.checkout_id ||
      payload.checkoutId ||
      payload.checkout ||
      ""
  ).trim();

  let bookingId = String(
    payload.checkout_reference ||
      payload.checkoutReference ||
      payload.reference ||
      payload.foreign_transaction_id ||
      ""
  ).trim();

  // SumUp's webhook body is just {"event_type":"CHECKOUT_STATUS_CHANGED",
  // "id":"<checkout id>"} — no booking reference. Ask SumUp which booking the
  // checkout belongs to (its checkout_reference is our booking id). Without
  // this, a guest who paid but never came back to /book/complete stayed
  // "Awaiting payment" forever.
  if (checkoutId && !bookingId) {
    try {
      bookingId = (await getCheckout(checkoutId)).checkout_reference?.trim() || "";
    } catch (err) {
      console.warn("SumUp webhook: could not look up checkout", checkoutId, err);
    }
  }

  if (!checkoutId || !bookingId) {
    // Acknowledge so SumUp doesn't retry forever on unexpected shapes.
    console.warn("SumUp webhook missing checkout/booking ids", payload);
    return NextResponse.json({ received: true, matched: false });
  }

  const result = await confirmBookingAfterPayment({ bookingId, checkoutId });
  if (!result.ok) {
    console.warn("SumUp webhook confirm failed:", result.error);
    return NextResponse.json({ received: true, confirmed: false, error: result.error });
  }

  return NextResponse.json({ received: true, confirmed: true, status: result.status });
}
