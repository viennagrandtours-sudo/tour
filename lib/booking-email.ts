import { createTranslator } from "next-intl";
import { isLocale, type Locale } from "@/i18n/routing";
import { bookingRef } from "@/lib/booking-ref";
import { formatMoney, formatTourDate } from "@/lib/format-date";
import { sendEmail, type SendResult } from "@/lib/email";
import { getSiteSettings, isUnfilled, type ResolvedSiteSettings } from "@/lib/site-settings";
import { getSupabaseServer } from "@/lib/supabase";
import { supabaseConfigured } from "@/lib/supabase-env";
import {
  NARRATION_LANGUAGE_LABELS,
  SITE,
  SITE_URL,
  tourTierKey,
  type NarrationLanguage,
  type TourType,
} from "@/lib/tours";
import type enMessages from "@/messages/en.json";

export type EmailBooking = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  tour_type: string;
  date: string;
  time: string;
  guest_count: number;
  language: string;
  notes?: string | null;
  locale?: string | null;
  amount_cents?: number | null;
  payment_status?: string | null;
};

export type EmailMessages = Pick<typeof enMessages, "email" | "tours">;

export type BuiltEmail = { subject: string; text: string; html: string };

/** The language the guest booked in; for phone bookings, the one they asked the guide to speak. */
export function emailLocale(booking: Pick<EmailBooking, "locale" | "language">): Locale {
  for (const pick of [booking.locale ?? "", booking.language]) if (isLocale(pick)) return pick;
  return "en";
}

export async function loadEmailMessages(locale: Locale): Promise<EmailMessages> {
  return (await import(`../messages/${locale}.json`)).default;
}

function mapLink(place: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
}

function meetingPoint(settings: ResolvedSiteSettings): string | null {
  // Without a street there is no meeting point, only a city or country.
  const street = settings.meeting_point_street.trim();
  if (!street || isUnfilled(street)) return null;
  return [street, settings.meeting_point_city, settings.meeting_point_country]
    .filter((p) => p.trim() && !isUnfilled(p))
    .join(", ");
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

type Row = { label: string; value: string };

function render(opts: {
  locale: Locale;
  greeting: string;
  intro: string;
  rows: Row[];
  link?: { label: string; href: string };
  notes: string[];
  outro: string[];
}): Pick<BuiltEmail, "text" | "html"> {
  const { locale, greeting, intro, rows, link, notes, outro } = opts;

  const text = [
    greeting,
    "",
    intro,
    "",
    ...rows.map((r) => `${r.label}: ${r.value}`),
    ...(link ? [`${link.label}: ${link.href}`] : []),
    "",
    ...notes.flatMap((n) => [n, ""]),
    ...outro,
  ].join("\n");

  const p = (s: string, style = "") => `<p style="margin:0 0 14px;${style}">${escapeHtml(s)}</p>`;
  const html = `<!doctype html><html lang="${locale}" dir="${locale === "ar" ? "rtl" : "ltr"}"><body style="margin:0;background:#eef4f1;padding:24px 12px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;color:#10231e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden">
<tr><td style="background:#0b332c;color:#ffffff;padding:20px 28px;font-size:18px;font-weight:bold;border-bottom:3px solid #dcae3c">${escapeHtml(SITE.name)}</td></tr>
<tr><td style="padding:28px">
${p(greeting)}${p(intro)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 20px;border-top:1px solid #d5e2dc">
${rows
  .map(
    (r) =>
      `<tr><td style="padding:9px 12px 9px 0;border-bottom:1px solid #d5e2dc;color:#4a5f58;vertical-align:top">${escapeHtml(r.label)}</td><td style="padding:9px 0;border-bottom:1px solid #d5e2dc;font-weight:bold">${escapeHtml(r.value)}</td></tr>`,
  )
  .join("\n")}
</table>
${link ? `<p style="margin:0 0 24px"><a href="${escapeHtml(link.href)}" style="display:inline-block;background:#dcae3c;color:#06231e;padding:12px 20px;border-radius:8px;font-weight:bold;text-decoration:none">${escapeHtml(link.label)}</a></p>` : ""}
${notes.map((n) => p(n, "color:#334a43")).join("")}
${outro.map((o) => `<p style="margin:0">${escapeHtml(o)}</p>`).join("")}
</td></tr></table></body></html>`;

  return { text, html };
}

function signature(settings: ResolvedSiteSettings): string[] {
  return [
    SITE.name,
    settings.contact_email || SITE.email,
    ...(isUnfilled(settings.contact_phone) || !settings.contact_phone ? [] : [settings.contact_phone]),
  ];
}

/** Confirmation in the guest's language. Pure, so it can be tested. */
export function buildConfirmationEmail(
  booking: EmailBooking,
  locale: Locale,
  settings: ResolvedSiteSettings,
  messages: EmailMessages,
): BuiltEmail {
  const t = createTranslator({ locale, messages, namespace: "email" });
  const tours = createTranslator({ locale, messages, namespace: "tours" });
  const tier = tourTierKey(booking.tour_type as TourType);
  const date = formatTourDate(booking.date, locale);
  const time = booking.time.slice(0, 5);
  const place = meetingPoint(settings);

  return {
    subject: t("subject", { date, time }),
    ...render({
      locale,
      greeting: t("greeting", { name: booking.name.trim() }),
      intro: t("intro"),
      rows: [
        { label: t("ref"), value: bookingRef(booking.id) },
        {
          label: t("tour"),
          value: `${tours(`tiers.${tier}.name` as never)}, ${tours(`tiers.${tier}.duration` as never)}`,
        },
        { label: t("date"), value: date },
        { label: t("departure"), value: time },
        { label: t("guests"), value: String(booking.guest_count) },
        {
          label: t("language"),
          value: NARRATION_LANGUAGE_LABELS[booking.language as NarrationLanguage] ?? booking.language,
        },
        ...(booking.payment_status === "paid" && booking.amount_cents
          ? [{ label: t("paid"), value: formatMoney(booking.amount_cents, locale) }]
          : []),
        { label: t("meetingPoint"), value: place ?? t("meetingPointLater") },
      ],
      link: place ? { label: t("map"), href: mapLink(place) } : undefined,
      notes: [t("arrive"), t("weather"), t("children"), t("cancel"), t("change")],
      outro: [t("bye"), ...signature(settings)],
    }),
  };
}

/** Sent when the owner cancels and refunds from /admin. */
export function buildRefundEmail(
  booking: EmailBooking,
  refundCents: number,
  locale: Locale,
  settings: ResolvedSiteSettings,
  messages: EmailMessages,
): BuiltEmail {
  const t = createTranslator({ locale, messages, namespace: "email" });
  const date = formatTourDate(booking.date, locale);
  const time = booking.time.slice(0, 5);
  return {
    subject: t("refundSubject", { date }),
    ...render({
      locale,
      greeting: t("greeting", { name: booking.name.trim() }),
      intro: t("refundIntro", { date, time }),
      rows: [
        { label: t("ref"), value: bookingRef(booking.id) },
        { label: t("refunded"), value: formatMoney(refundCents, locale) },
      ],
      notes: [t("refundTiming"), t("change")],
      outro: signature(settings),
    }),
  };
}

export type OwnerNotice = "paid" | "held";

/** Email to the owner about a new booking, in English. Pure. */
export function buildOwnerNotification(booking: EmailBooking, notice: OwnerNotice): BuiltEmail {
  const date = formatTourDate(booking.date, "en");
  const time = booking.time.slice(0, 5);
  const tour = booking.tour_type.charAt(0).toUpperCase() + booking.tour_type.slice(1);

  return {
    subject: `New booking: ${booking.name}, ${date}, ${time}, ${booking.guest_count} guests${
      notice === "held" ? " (not paid)" : ""
    }`,
    ...render({
      locale: "en",
      greeting: notice === "paid" ? "New paid booking" : "New booking, not paid yet",
      intro:
        notice === "paid"
          ? "Paid online and confirmed. The guest has their confirmation email."
          : "Online payment is switched off, so this booking is only held. Open it in the admin to send a payment link or confirm it.",
      rows: [
        { label: "Guest", value: booking.name },
        { label: "Phone", value: booking.phone || "none" },
        { label: "Email", value: booking.email },
        { label: "Tour", value: tour },
        { label: "Date", value: date },
        { label: "Departure", value: time },
        { label: "Guests", value: String(booking.guest_count) },
        {
          label: "Language",
          value: NARRATION_LANGUAGE_LABELS[booking.language as NarrationLanguage] ?? booking.language,
        },
        ...(booking.amount_cents ? [{ label: "Amount", value: formatMoney(booking.amount_cents, "en") }] : []),
        { label: "Notes", value: booking.notes?.trim() || "none" },
        { label: "Reference", value: bookingRef(booking.id) },
      ],
      link: {
        label: "Open in admin",
        href: `${SITE_URL.replace(/\/+$/, "")}/admin/bookings?open=${booking.id}`,
      },
      notes: ["Reply to this email to write to the guest directly."],
      outro: [],
    }),
  };
}

async function loadBooking(bookingId: string): Promise<EmailBooking | null> {
  const supabase = supabaseConfigured() ? getSupabaseServer() : null;
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("bookings")
    .select(
      "id, name, email, phone, tour_type, date, time, guest_count, language, notes, locale, amount_cents, payment_status",
    )
    .eq("id", bookingId)
    .maybeSingle();

  if (error || !data) {
    console.error("[booking-email] booking not found:", bookingId, error?.message);
    return null;
  }
  return data as EmailBooking;
}

/**
 * Load, build, send. The recipient always comes from the stored booking, never
 * from a request, so this can't be used to mail arbitrary addresses. Never throws.
 */
async function deliver(
  bookingId: string,
  what: string,
  make: (
    booking: EmailBooking,
    settings: ResolvedSiteSettings,
  ) => Promise<{ to: string; replyTo: string; mail: BuiltEmail }>,
): Promise<SendResult> {
  try {
    const booking = await loadBooking(bookingId);
    if (!booking) return { sent: false, reason: "booking_not_found" };
    const { to, replyTo, mail } = await make(booking, await getSiteSettings());
    const result = await sendEmail({ to, replyTo, ...mail });
    if (!result.sent && result.reason !== "not_configured") {
      console.error(`[booking-email] ${what} for ${bookingId} not sent: ${result.reason}`);
    }
    return result;
  } catch (err) {
    console.error(`[booking-email] ${what} failed:`, err);
    return { sent: false, reason: "error" };
  }
}

export function sendBookingConfirmation(bookingId: string): Promise<SendResult> {
  return deliver(bookingId, "confirmation", async (booking, settings) => {
    const locale = emailLocale(booking);
    const mail = buildConfirmationEmail(booking, locale, settings, await loadEmailMessages(locale));
    return { to: booking.email, replyTo: settings.contact_email || SITE.email, mail };
  });
}

export function sendRefundEmail(bookingId: string, refundCents: number): Promise<SendResult> {
  return deliver(bookingId, "refund notice", async (booking, settings) => {
    const locale = emailLocale(booking);
    const mail = buildRefundEmail(booking, refundCents, locale, settings, await loadEmailMessages(locale));
    return { to: booking.email, replyTo: settings.contact_email || SITE.email, mail };
  });
}

/** Goes to the contact email from /admin/settings; replying writes to the guest. */
export function sendOwnerNotification(bookingId: string, notice: OwnerNotice): Promise<SendResult> {
  return deliver(bookingId, "owner notification", async (booking, settings) => ({
    to: settings.contact_email || SITE.email,
    replyTo: booking.email,
    mail: buildOwnerNotification(booking, notice),
  }));
}

/** Guest confirmation and owner notice after a payment. */
export async function sendPaidBookingEmails(bookingId: string) {
  await Promise.all([sendBookingConfirmation(bookingId), sendOwnerNotification(bookingId, "paid")]);
}
