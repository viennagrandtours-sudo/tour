import { NextRequest, NextResponse } from "next/server";
import { settleSession } from "@/lib/payments";
import { getStripe, stripeConfigured } from "@/lib/stripe";
import { getSupabaseServer } from "@/lib/supabase";
import { getSiteSettings } from "@/lib/site-settings";
import { bookingRef } from "@/lib/booking-ref";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * GET ?session_id=cs_… for the page guests land on after paying. Checks the
 * session with Stripe and settles the booking if the webhook hasn't yet. The
 * session id is unguessable, and only trip details come back, no contact data.
 */
export async function GET(req: NextRequest) {
  const rate = checkRateLimit(`status:${clientIp(req)}`, { limit: 60, windowMs: 10 * 60 * 1000 });
  if (!rate.ok) return NextResponse.json({ state: "processing" }, { status: 429 });

  const sessionId = req.nextUrl.searchParams.get("session_id") ?? "";
  if (!/^cs_(test|live)_\w+$/.test(sessionId) || !stripeConfigured()) {
    return NextResponse.json({ state: "not_found" }, { status: 404 });
  }

  try {
    const result = await settleSession(await getStripe().checkout.sessions.retrieve(sessionId));
    if (result.state === "error") {
      console.error("[status] could not settle", sessionId, result.message);
      return NextResponse.json({ state: "processing" });
    }
    if (result.state === "not_found" || !result.bookingId) {
      return NextResponse.json({ state: "not_found" }, { status: 404 });
    }

    const [{ data }, settings] = await Promise.all([
      getSupabaseServer()!
        .from("bookings")
        .select("tour_type, date, time, guest_count, amount_cents, status")
        .eq("id", result.bookingId)
        .maybeSingle(),
      getSiteSettings(),
    ]);

    return NextResponse.json({
      state: data?.status === "cancelled" ? "cancelled" : result.state,
      booking: data && {
        ref: bookingRef(result.bookingId),
        tour: data.tour_type,
        date: data.date,
        time: data.time,
        guests: data.guest_count,
        amountCents: data.amount_cents,
        meetingPoint: [settings.meeting_point_street, settings.meeting_point_city]
          .filter((p) => p?.trim())
          .join(", "),
      },
    });
  } catch (err) {
    console.error("[status] failed:", err);
    return NextResponse.json({ state: "processing" });
  }
}
