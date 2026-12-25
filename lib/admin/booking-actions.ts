"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { sendBookingConfirmation, sendRefundEmail } from "@/lib/booking-email";
import { startCheckout } from "@/lib/checkout";
import { closeCheckout, recordRefund, settleSession } from "@/lib/payments";
import { getStripe, stripeConfigured } from "@/lib/stripe";
import { getResolvedTour } from "@/lib/tour-settings";
import { MAX_GUESTS, MIN_GUESTS, NARRATION_LANGUAGES, SITE_URL, TOURS, type TourType } from "@/lib/tours";
import type { SendResult } from "@/lib/email";
import { formatEur } from "./format";
import { bool, dbFailure, failure, num, requireAdmin, str, success } from "./guard";
import type { ActionResult } from "./types";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const HHMM = /^\d{2}:\d{2}$/;

/** Admin may record slightly larger walk-up / phone parties than the public form. */
const ADMIN_MAX_GUESTS = MAX_GUESTS + 7;

function refresh() {
  revalidatePath("/admin", "layout");
}

function validateCore(formData: FormData): string | null {
  const guests = num(formData, "guest_count");
  if (!ISO_DAY.test(str(formData, "date"))) return "Pick a date.";
  if (!HHMM.test(str(formData, "time"))) return "Pick a time.";
  if (!Number.isInteger(guests) || guests < MIN_GUESTS || guests > ADMIN_MAX_GUESTS) {
    return `Guests must be between ${MIN_GUESTS} and ${ADMIN_MAX_GUESTS}.`;
  }
  return null;
}

function emailNote(mail: SendResult, sent: string): string {
  if (mail.sent) return sent;
  return mail.reason === "not_configured"
    ? "No email went out: email sending is not set up yet (see Settings)."
    : "The email to the guest failed, so please write to them yourself.";
}

async function eurosToCents(tourType: string, guests: number): Promise<number> {
  const tour = await getResolvedTour(tourType as TourType);
  return Math.round((tour?.pricePerPerson ?? 0) * 100) * guests;
}

export async function createBookingAction(formData: FormData): Promise<ActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.result;

  const name = str(formData, "name");
  const email = str(formData, "email").toLowerCase();
  const phone = str(formData, "phone");
  const tourType = str(formData, "tour_type");
  const language = str(formData, "language");
  const payment = str(formData, "payment");
  const guests = num(formData, "guest_count");

  if (!name) return failure("Enter the guest's name.");
  if (!EMAIL.test(email)) return failure("Enter a valid email address.");
  if (!phone) return failure("Enter a phone number.");
  if (!TOURS.some((t) => t.id === tourType)) return failure("Choose a tour.");
  if (!(NARRATION_LANGUAGES as readonly string[]).includes(language)) return failure("Choose a language.");
  if (!["paid", "later", "link"].includes(payment)) return failure("Choose how they pay.");
  const invalid = validateCore(formData);
  if (invalid) return failure(invalid);

  const { data, error } = await gate.supabase
    .from("bookings")
    .insert({
      name,
      email,
      phone,
      tour_type: tourType,
      date: str(formData, "date"),
      time: str(formData, "time"),
      guest_count: guests,
      language,
      locale: language,
      notes: str(formData, "notes") || null,
      amount_cents: await eurosToCents(tourType, guests),
      // "pending" keeps the cars while the guest has a payment link open.
      status: payment === "link" ? "pending" : "confirmed",
      payment_status: payment === "paid" ? "paid" : "unpaid",
      paid_at: payment === "paid" ? new Date().toISOString() : null,
    })
    .select("id")
    .single();
  if (error) return dbFailure("Could not add the booking", error);

  refresh();
  if (payment === "link") return createPaymentLinkAction(data.id);
  if (!bool(formData, "send_email")) return success(`Booking for ${name} added.`);
  return success(
    `Booking for ${name} added. ${emailNote(await sendBookingConfirmation(data.id), "Confirmation sent to the guest.")}`,
  );
}

export async function updateBookingAction(formData: FormData): Promise<ActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.result;

  const id = str(formData, "id");
  if (!id) return failure("Missing booking id.");
  const invalid = validateCore(formData);
  if (invalid) return failure(invalid);
  const email = str(formData, "email").toLowerCase();
  if (!EMAIL.test(email)) return failure("Enter a valid email address.");

  const { data: before, error: readError } = await gate.supabase
    .from("bookings")
    .select("tour_type, guest_count, paid_at")
    .eq("id", id)
    .maybeSingle();
  if (readError || !before) return dbFailure("Could not open the booking", readError);

  const guests = num(formData, "guest_count");
  const { error } = await gate.supabase
    .from("bookings")
    .update({
      date: str(formData, "date"),
      time: str(formData, "time"),
      guest_count: guests,
      notes: str(formData, "notes") || null,
      phone: str(formData, "phone"),
      email,
      // What was already paid stays what was paid.
      ...(!before.paid_at && guests !== before.guest_count
        ? { amount_cents: await eurosToCents(before.tour_type, guests) }
        : {}),
    })
    .eq("id", id);
  if (error) return dbFailure("Could not save the booking", error);

  refresh();
  if (!bool(formData, "send_email")) return success("Changes saved.");
  return success(
    `Changes saved. ${emailNote(await sendBookingConfirmation(id), "The guest has the new details by email.")}`,
  );
}

/** Confirm without online payment: cash on the day, a transfer, a gift. */
export async function confirmBookingAction(id: string, paid: boolean): Promise<ActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.result;

  const closed = await closeOpenCheckout(gate.supabase, id);
  if (closed) return closed;

  const { error } = await gate.supabase
    .from("bookings")
    .update({
      status: "confirmed",
      ...(paid ? { payment_status: "paid", paid_at: new Date().toISOString() } : {}),
    })
    .eq("id", id);
  if (error) return dbFailure("Could not confirm the booking", error);

  refresh();
  return success(`Confirmed. ${emailNote(await sendBookingConfirmation(id), "Confirmation sent to the guest.")}`);
}

export async function markPaidAction(id: string): Promise<ActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.result;

  const closed = await closeOpenCheckout(gate.supabase, id);
  if (closed) return closed;

  const { error } = await gate.supabase
    .from("bookings")
    .update({ payment_status: "paid", paid_at: new Date().toISOString() })
    .eq("id", id)
    .is("paid_at", null);
  if (error) return dbFailure("Could not mark it as paid", error);
  refresh();
  return success("Marked as paid.");
}

export async function resendConfirmationAction(id: string): Promise<ActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.result;
  const mail = await sendBookingConfirmation(id);
  const message = emailNote(mail, "Confirmation sent to the guest.");
  return mail.sent ? success(message) : failure(message);
}

/** A Stripe page for this booking that the owner can send by WhatsApp or email. */
export async function createPaymentLinkAction(id: string): Promise<ActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.result;
  if (!stripeConfigured()) return failure("Stripe is not connected yet. See Settings.");

  const closed = await closeOpenCheckout(gate.supabase, id);
  if (closed) return closed;

  const { data, error } = await gate.supabase
    .from("bookings")
    .select("id, email, tour_type, date, time, guest_count, amount_cents, locale, language, paid_at, status")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return dbFailure("Could not open the booking", error);
  if (data.paid_at) return failure("This booking is already paid.");
  if (data.status === "cancelled") return failure("This booking is cancelled.");

  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host");
    const origin = host ? `${host.startsWith("localhost") ? "http" : "https"}://${host}` : SITE_URL;
    const session = await startCheckout(
      {
        ...data,
        amount_cents: data.amount_cents ?? (await eurosToCents(data.tour_type, data.guest_count)),
        locale: data.locale ?? data.language,
      },
      { origin, source: "admin" },
    );
    // Leaves "awaiting_payment" so the cars stay reserved while the link is open.
    await gate.supabase.from("bookings").update({ status: "pending" }).eq("id", id).eq("status", "awaiting_payment");
    refresh();
    return {
      ok: true,
      message: "Payment link ready. It works for 23 hours, and the booking confirms itself once it is paid.",
      url: session.url,
    };
  } catch (err) {
    console.error("[admin] payment link failed:", err);
    return failure(`Stripe did not create a link: ${(err as Error).message}`);
  }
}

/** Ask Stripe whether an unpaid booking was in fact paid. */
export async function checkBookingPaymentAction(id: string): Promise<ActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.result;

  const { data } = await gate.supabase
    .from("bookings")
    .select("stripe_checkout_session_id")
    .eq("id", id)
    .maybeSingle();
  if (!data?.stripe_checkout_session_id) return failure("This booking has no Stripe checkout.");

  try {
    const result = await settleSession(
      await getStripe().checkout.sessions.retrieve(data.stripe_checkout_session_id),
    );
    refresh();
    if (result.state === "confirmed") {
      return success(result.already ? "Already paid." : "Paid. The booking is confirmed and the guest has their email.");
    }
    if (result.state === "processing") return success("The guest has paid, and the money is still on its way.");
    if (result.state === "error") return failure(result.message);
    return failure("Stripe has no payment for this booking.");
  } catch (err) {
    return failure(`Could not reach Stripe: ${(err as Error).message}`);
  }
}

/** Cancel a booking nobody has paid online for. */
export async function cancelBookingAction(id: string): Promise<ActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.result;

  const closed = await closeOpenCheckout(gate.supabase, id);
  if (closed) return closed;

  const { error } = await gate.supabase.from("bookings").update({ status: "cancelled" }).eq("id", id);
  if (error) return dbFailure("Could not cancel the booking", error);
  refresh();
  return success("Cancelled. The guest was not emailed, so let them know yourself.");
}

/**
 * Refund through Stripe and email the guest. A full refund also cancels the
 * booking; a partial one leaves the tour on.
 */
export async function refundBookingAction(id: string, euros: number): Promise<ActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.result;
  if (!stripeConfigured()) return failure("Stripe is not connected yet. See Settings.");

  const { data, error } = await gate.supabase
    .from("bookings")
    .select("stripe_payment_intent_id, amount_cents, refunded_cents")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return dbFailure("Could not open the booking", error);
  if (!data.stripe_payment_intent_id || !data.amount_cents) return failure("This booking was not paid through Stripe.");

  const cents = Math.round(euros * 100);
  const left = data.amount_cents - data.refunded_cents;
  if (!Number.isFinite(cents) || cents < 1 || cents > left) {
    return failure(`Enter an amount between €0.01 and ${formatEur(left / 100, true)}.`);
  }

  try {
    await getStripe().refunds.create(
      { payment_intent: data.stripe_payment_intent_id, amount: cents, reason: "requested_by_customer" },
      // Two quick clicks must not refund twice.
      { idempotencyKey: `refund-${id}-${data.refunded_cents}-${cents}` },
    );
  } catch (err) {
    return failure(`Stripe did not refund: ${(err as Error).message}`);
  }

  // The charge.refunded webhook records this too; doing it here updates the
  // screen now. If it fails, the money is still refunded, so never retry it.
  try {
    await recordRefund(data.stripe_payment_intent_id, data.refunded_cents + cents, data.amount_cents);
  } catch (err) {
    console.error("[admin] refund made but not recorded yet:", err);
  }
  refresh();

  const amount = formatEur(cents / 100, true);
  if (cents < left) return success(`${amount} refunded. The tour is still on.`);
  return success(
    `${amount} refunded and the booking cancelled. ${emailNote(await sendRefundEmail(id, cents), "The guest has an email about it.")}`,
  );
}

export async function deleteBookingAction(id: string): Promise<ActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.result;

  const closed = await closeOpenCheckout(gate.supabase, id);
  if (closed) return closed;

  const { error } = await gate.supabase.from("bookings").delete().eq("id", id);
  if (error) return dbFailure("Could not delete the booking", error);
  refresh();
  return success("Booking deleted.");
}

/**
 * Before touching an unpaid booking, close its Stripe page so the guest can't
 * pay for something that no longer exists. Returns a result only when the
 * caller must stop, because the guest has paid in the meantime.
 */
async function closeOpenCheckout(
  supabase: Extract<Awaited<ReturnType<typeof requireAdmin>>, { ok: true }>["supabase"],
  id: string,
): Promise<ActionResult | null> {
  if (!id) return failure("Missing booking id.");
  if (!stripeConfigured()) return null;

  const { data } = await supabase
    .from("bookings")
    .select("stripe_checkout_session_id, paid_at")
    .eq("id", id)
    .maybeSingle();
  if (!data?.stripe_checkout_session_id || data.paid_at) return null;

  try {
    if (await closeCheckout(data.stripe_checkout_session_id)) return null;
    await settleSession(await getStripe().checkout.sessions.retrieve(data.stripe_checkout_session_id));
    refresh();
    return failure("Nothing changed: the guest has just paid for this booking. Take another look.");
  } catch (err) {
    return failure(`Could not close the open Stripe payment page: ${(err as Error).message}`);
  }
}

export async function createBlockedSlotAction(formData: FormData): Promise<ActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.result;

  const date = str(formData, "date");
  const endDate = str(formData, "end_date");
  const wholeDay = bool(formData, "whole_day");
  const startTime = str(formData, "start_time");
  const endTime = str(formData, "end_time");
  const reason = str(formData, "reason") || null;

  if (!ISO_DAY.test(date)) return failure("Pick a day to close.");
  if (endDate && !ISO_DAY.test(endDate)) return failure("The end date is not valid.");
  if (endDate && endDate < date) return failure("The end date is before the start date.");

  if (!wholeDay) {
    if (!HHMM.test(startTime) || !HHMM.test(endTime)) {
      return failure("Enter both a start and end time, or close the whole day.");
    }
    if (endTime <= startTime) return failure("The end time must be after the start time.");
  }

  const rows: { date: string; start_time: string | null; end_time: string | null; reason: string | null }[] = [];
  const cursor = new Date(`${date}T12:00:00`);
  const last = new Date(`${endDate || date}T12:00:00`);

  // Blocking a holiday week should be one form submission, not seven.
  while (cursor <= last && rows.length < 366) {
    rows.push({
      date: cursor.toISOString().slice(0, 10),
      start_time: wholeDay ? null : startTime,
      end_time: wholeDay ? null : endTime,
      reason,
    });
    cursor.setDate(cursor.getDate() + 1);
  }

  const { error } = await gate.supabase.from("blocked_slots").insert(rows);
  if (error) return dbFailure("Could not close it", error);

  refresh();
  return success(rows.length === 1 ? "Closed. Guests can no longer book it." : `${rows.length} days closed.`);
}

export async function deleteBlockedSlotAction(id: string): Promise<ActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.result;

  if (!id) return failure("Missing id.");

  const { error } = await gate.supabase.from("blocked_slots").delete().eq("id", id);
  if (error) return dbFailure("Could not open it", error);

  refresh();
  return success("Open again.");
}
