import type { AdminBooking } from "./types";

export type Tone = "good" | "wait" | "action" | "off";

/** What the owner needs to know about a booking in one phrase. */
export function bookingState(b: AdminBooking, now = Date.now()): { label: string; tone: Tone } {
  if (b.payment_status === "refunded") return { label: "Refunded", tone: "off" };
  if (b.status === "cancelled") return { label: "Cancelled", tone: "off" };
  if (b.payment_status === "processing") return { label: "Payment on its way", tone: "wait" };
  if (b.payment_status === "partially_refunded") return { label: "Partly refunded", tone: "good" };
  if (b.payment_status === "paid") return { label: "Paid", tone: "good" };
  if (b.status === "confirmed" || b.status === "completed") return { label: "Confirmed, not paid", tone: "action" };
  if (b.status === "awaiting_payment" && isPayingNow(b, now)) return { label: "Paying now", tone: "wait" };
  return { label: "Not paid", tone: "action" };
}

/** An open checkout holds its cars for 35 minutes (create_booking_hold). */
export function isPayingNow(b: AdminBooking, now = Date.now()): boolean {
  return b.status === "awaiting_payment" && now - Date.parse(b.created_at) < 35 * 60_000;
}

/** Counts towards the cars on the road. */
export function holdsCars(b: AdminBooking, now = Date.now()): boolean {
  if (b.status === "cancelled") return false;
  return b.status !== "awaiting_payment" || b.payment_status === "processing" || isPayingNow(b, now);
}

/** Someone has to follow up: no money yet, tour still ahead, nobody at the checkout. */
export function needsAction(b: AdminBooking, today: string, now = Date.now()): boolean {
  return b.date >= today && b.status !== "cancelled" && bookingState(b, now).tone === "action";
}

