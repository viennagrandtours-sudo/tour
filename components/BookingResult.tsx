"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatMoney, formatTourDate } from "@/lib/format-date";
import { SITE, getTour, tourTierKey, type TourType } from "@/lib/tours";
import { viennaInstant } from "@/lib/vienna-time";

type Trip = {
  ref: string;
  tour: TourType;
  date: string;
  time: string;
  guests: number;
  amountCents: number | null;
  meetingPoint: string;
};
type State = "checking" | "confirmed" | "processing" | "cancelled" | "not_found";

/** Where Stripe sends guests after paying. The webhook does the confirming; this shows it. */
export default function BookingResult({ contactEmail }: { contactEmail: string }) {
  const t = useTranslations("booking");
  const tt = useTranslations("tours");
  const locale = useLocale();
  const sessionId = useSearchParams().get("session_id");
  const [state, setState] = useState<State>(sessionId ? "checking" : "not_found");
  const [trip, setTrip] = useState<Trip | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    let stop = false;
    let tries = 0;

    async function check() {
      let next: string = "processing";
      try {
        const res = await fetch(`/api/bookings/status?session_id=${encodeURIComponent(sessionId!)}`);
        const data = await res.json();
        next = data.state;
        if (data.booking) setTrip(data.booking);
      } catch {
        /* offline for a moment: try again */
      }
      if (stop) return;
      if ((next === "processing" || next === "unpaid") && ++tries < 6) {
        setTimeout(check, 2000);
        return;
      }
      if (next === "confirmed") {
        try {
          sessionStorage.removeItem("vgt_booking_draft");
        } catch {
          /* private mode */
        }
      }
      setState(next === "unpaid" ? "not_found" : (next as State));
    }

    void check();
    return () => {
      stop = true;
    };
  }, [sessionId]);

  function downloadCalendar() {
    if (!trip) return;
    const start = viennaInstant(trip.date, trip.time);
    const end = new Date(start.getTime() + getTour(trip.tour).durationMinutes * 60_000);
    const stamp = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, "");
    const esc = (s: string) => s.replace(/([,;\\])/g, "\\$1");
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Vienna Grand Tours//Booking//EN",
      "BEGIN:VEVENT",
      `UID:${trip.ref}@viennagrandtours.com`,
      `DTSTAMP:${stamp(new Date())}`,
      `DTSTART:${stamp(start)}`,
      `DTEND:${stamp(end)}`,
      `SUMMARY:${esc(SITE.name)}`,
      `LOCATION:${esc(trip.meetingPoint)}`,
      `DESCRIPTION:${esc(`${t("ref")}: ${trip.ref}. ${t("arrive")}`)}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    Object.assign(document.createElement("a"), { href: url, download: `vienna-tour-${trip.date}.ics` }).click();
    URL.revokeObjectURL(url);
  }

  const heading = {
    checking: t("checkingTitle"),
    confirmed: t("doneTitle"),
    processing: t("processingTitle"),
    cancelled: t("cancelledTitle"),
    not_found: t("notFoundTitle"),
  }[state];
  const body = {
    checking: t("checkingBody"),
    confirmed: t("doneBody", { email: contactEmail }),
    processing: t("processingBody"),
    cancelled: t("helpBody", { email: contactEmail }),
    not_found: t("helpBody", { email: contactEmail }),
  }[state];

  return (
    <div className="max-w-2xl" aria-live="polite">
      <h1 className="font-display text-hero text-coach">{heading}</h1>
      <p className="mt-4 text-lg leading-relaxed">{body}</p>

      {state === "confirmed" && trip && (
        <div className="door-panel mt-8 p-7 sm:p-9">
          <p className="font-display text-title leading-tight">
            {formatTourDate(trip.date, locale)}
            <span className="block text-brass-light">{trip.time}</span>
          </p>
          <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
            <dt className="text-white/80">{t("meetingPoint")}</dt>
            <dd className="font-semibold">{trip.meetingPoint}</dd>
            <dt className="text-white/80">{t("tour")}</dt>
            <dd className="font-semibold">
              {tt(`tiers.${tourTierKey(trip.tour)}.name`)}, {tt("guestCount", { count: trip.guests })}
            </dd>
            {trip.amountCents !== null && (
              <>
                <dt className="text-white/80">{t("total")}</dt>
                <dd className="font-semibold tabular-nums">{formatMoney(trip.amountCents, locale)}</dd>
              </>
            )}
            <dt className="text-white/80">{t("ref")}</dt>
            <dd className="font-semibold tabular-nums tracking-wide">{trip.ref}</dd>
          </dl>
          <p className="mt-5 leading-relaxed">{t("arrive")}</p>
          <div className="relative z-[1] mt-6 flex flex-wrap gap-3">
            <a
              className="btn"
              target="_blank"
              rel="noopener noreferrer"
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trip.meetingPoint)}`}
            >
              {t("map")}
            </a>
            <button
              type="button"
              onClick={downloadCalendar}
              className="inline-flex min-h-12 items-center justify-center rounded-[3px] border border-brass-light px-6 font-semibold text-paper hover:bg-white/10"
            >
              {t("calendar")}
            </button>
          </div>
        </div>
      )}

      {state !== "checking" && (
        <Link href="/" className="link mt-8 inline-block">
          {t("backHome")}
        </Link>
      )}
    </div>
  );
}
