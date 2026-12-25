import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase";
import { supabaseConfigured } from "@/lib/supabase-env";
import { getSiteSettings } from "@/lib/site-settings";
import { sendEmail } from "@/lib/email";
import { SITE, SITE_URL } from "@/lib/tours";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(`contact:${clientIp(req)}`, { limit: 5, windowMs: 10 * 60 * 1000 });
  if (!rate.ok) {
    return NextResponse.json(
      { error: "Too many messages sent. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
    );
  }

  const body = await req.json().catch(() => null);

  const name = String(body?.name ?? "").trim().slice(0, 200);
  const email = String(body?.email ?? "").trim().toLowerCase().slice(0, 200);
  const message = String(body?.message ?? "").trim().slice(0, 4000);
  if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  // Placeholder env values behave like "no backend", matching /api/bookings.
  const supabase = supabaseConfigured() ? getSupabaseServer() : null;
  if (!supabase) return NextResponse.json({ demo: true });

  const { error } = await supabase.from("contact_submissions").insert({ name, email, message });
  if (error) {
    console.error(error);
    return NextResponse.json({ error: "Could not save message" }, { status: 500 });
  }

  // The message is safe in the admin inbox; this just saves the owner checking it.
  const settings = await getSiteSettings();
  await sendEmail({
    to: settings.contact_email || SITE.email,
    replyTo: email,
    subject: `Question from ${name.replace(/[\r\n]+/g, " ")}`,
    text: `${message}\n\n${name}\n${email}\n\nReply to this email to answer. All messages: ${SITE_URL.replace(/\/+$/, "")}/admin/messages`,
  });

  return NextResponse.json({ ok: true });
}
