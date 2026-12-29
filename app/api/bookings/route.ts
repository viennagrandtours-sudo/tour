import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase";
import { supabaseConfigured } from "@/lib/supabase-env";
import { getAvailability } from "@/lib/blocked-slots";
import { isSlotAvailable } from "@/lib/availability";
import { getResolvedTour } from "@/lib/tour-settings";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { isDepartureOpen } from "@/lib/vienna-time";
import {
  TOURS,
  TIME_SLOTS,
  NARRATION_LANGUAGES,
  MIN_GUESTS,
  MAX_GUESTS,
  FLEET_SIZE,
  MAX_GUESTS_PER_CAR,
  type TourType,
} from "@/lib/tours";
import { isLocale } from "@/i18n/routing";
import { stripeConfigured } from "@/lib/stripe";
import { startCheckout } from "@/lib/checkout";
import { closeCheckout } from "@/lib/payments";
import { sendOwnerNotification } from "@/lib/booking-email";
import { getAdminUser } from "@/lib/supabase-server";

/** Total charged for an owner test booking (see `test` below). */
const TEST_AMOUNT_CENTS = 100;
const TEST_NOTE = "[TEST BOOKING, €1: cancel and refund afterwards]";

/** The form turns these into a message in the guest's language. */
export type BookingErrorCode =
  | "rate_limited"
  | "invalid"
  | "unavailable"
  | "test_forbidden"
  | "payment_failed"
  | "server";

type BookingBody = {
  name: string;
  email: string;
  phone: string;
  tour_type: TourType;
  date: string;
  time: string;
  guest_count: number;
  language: string;
  notes?: string;
  locale?: string;
  /** Unpaid booking this one replaces, when a guest comes back from Stripe to change something. */
  replaces?: string;
  /** Owner test: €1 total. Only honoured for a signed-in admin. */
  test?: boolean;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function fail(code: BookingErrorCode, status: number, detail?: string, headers?: HeadersInit) {
  return NextResponse.json({ error: code, detail }, { status, headers });
}

/** Free the cars held by the guest's previous, unpaid attempt. Never blocks the new booking. */
async function releasePrevious(id: string) {
  const supabase = getSupabaseServer()!;
  try {
    const { data } = await supabase
      .from("bookings")
      .select("stripe_checkout_session_id")
      .eq("id", id)
      .eq("status", "awaiting_payment")
      .is("paid_at", null)
      .maybeSingle();
    if (!data?.stripe_checkout_session_id) return;
    if (!(await closeCheckout(data.stripe_checkout_session_id))) return;
    await supabase
      .from("bookings")
      .update({ status: "cancelled" })
      .eq("id", id)
      .eq("status", "awaiting_payment")
      .is("paid_at", null);
  } catch (err) {
    console.warn("Could not release the previous booking", id, err);
  }
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(`bookings:${clientIp(req)}`, { limit: 8, windowMs: 10 * 60 * 1000 });
  if (!rate.ok) {
    return fail("rate_limited", 429, undefined, { "Retry-After": String(rate.retryAfterSeconds) });
  }

  let body: BookingBody;
  try {
    body = await req.json();
  } catch {
    return fail("invalid", 400, "json");
  }

  const { tour_type, date, time, language, test } = body;
  const name = String(body.name ?? "").trim().slice(0, 200);
  const email = String(body.email ?? "").trim().toLowerCase().slice(0, 200);
  const phone = String(body.phone ?? "").trim().slice(0, 60);
  const notes = String(body.notes ?? "").trim().slice(0, 2000);
  const locale = isLocale(body.locale ?? "") ? (body.locale as string) : "en";
  const guests = Number(body.guest_count);

  if (!name || !phone || !EMAIL.test(email)) return fail("invalid", 400, "contact");
  if (!TOURS.some((t) => t.id === tour_type)) return fail("invalid", 400, "tour");
  if (!NARRATION_LANGUAGES.includes(language as (typeof NARRATION_LANGUAGES)[number])) {
    return fail("invalid", 400, "language");
  }
  if (!ISO_DAY.test(date ?? "") || !(TIME_SLOTS as readonly string[]).includes(time)) {
    return fail("invalid", 400, "date");
  }
  if (!isDepartureOpen(date, time)) return fail("unavailable", 409);

  // Price, minimum group and "still on sale" come from /admin/tours, falling
  // back to lib/tours.ts, so guests are charged what the site shows.
  const tour = await getResolvedTour(tour_type);
  if (!tour?.active) return fail("invalid", 400, "tour");

  const minGuests = Math.max(tour.minGuests ?? MIN_GUESTS, MIN_GUESTS);
  if (!Number.isInteger(guests) || guests < minGuests || guests > MAX_GUESTS) {
    return fail("invalid", 400, "guests");
  }

  // The admin session cookie decides, never the request body alone, so the
  // public can't book at €1 by sending `test: true`.
  const isTest = test === true;
  if (isTest && !(await getAdminUser())) return fail("test_forbidden", 403);

  const amountCents = isTest ? TEST_AMOUNT_CENTS : Math.round(tour.pricePerPerson * 100) * guests;

  const supabase = supabaseConfigured() ? getSupabaseServer() : null;

  // Before the capacity check, or a large group would be blocked by itself.
  if (supabase && stripeConfigured() && UUID.test(body.replaces ?? "")) {
    await releasePrevious(body.replaces!);
  }

  // Quick answer for the common case. create_booking_hold below is what
  // actually enforces capacity, inside one database transaction.
  const availability = await getAvailability({ from: date, to: date });
  if (!isSlotAvailable(availability, date, time, guests)) return fail("unavailable", 409);

  if (!supabase) {
    // Never take money for, or claim to have saved, a booking nobody can look up.
    // The guest is told to write an email instead. Demo bookings are for local use.
    if (stripeConfigured() || process.env.NODE_ENV === "production") {
      console.error("Booking blocked: Supabase is not configured.");
      return fail("server", 503);
    }
    return NextResponse.json({
      id: `demo_${Date.now().toString(36)}`,
      demo: true,
      amountCents,
      checkoutUrl: null,
    });
  }

  const { data, error } = await supabase.rpc("create_booking_hold", {
    p_name: name,
    p_email: email,
    p_phone: phone,
    p_tour_type: tour_type,
    p_date: date,
    p_time: time,
    p_guest_count: guests,
    p_language: language,
    p_notes: (isTest ? [TEST_NOTE, notes].filter(Boolean).join(" ") : notes) || null,
    p_locale: locale,
    p_amount_cents: amountCents,
    p_fleet_size: FLEET_SIZE,
    p_seats_per_car: MAX_GUESTS_PER_CAR,
  });

  if (error) {
    if (/slot_(full|blocked)/.test(error.message)) return fail("unavailable", 409);
    if (/does not exist|schema cache/i.test(error.message)) {
      console.error("create_booking_hold is missing: run supabase/migrations/2026-12-25-stripe.sql", error);
    } else {
      console.error("Booking insert failed:", error);
    }
    return fail("server", 500);
  }

  const id = data as string;

  if (!stripeConfigured()) {
    // No online payment yet: the owner follows up by hand.
    await sendOwnerNotification(id, "held");
    return NextResponse.json({ id, demo: false, amountCents, checkoutUrl: null });
  }

  try {
    const session = await startCheckout(
      { id, email, tour_type, date, time, guest_count: guests, amount_cents: amountCents, locale },
      { origin: req.nextUrl.origin, source: "web", test: isTest },
    );
    return NextResponse.json({ id, demo: false, amountCents, checkoutUrl: session.url });
  } catch (err) {
    console.error("Stripe checkout could not be started:", err);
    // Give the cars back right away so the guest can simply try again.
    await supabase.from("bookings").update({ status: "cancelled" }).eq("id", id);
    return fail("payment_failed", 502);
  }
}
