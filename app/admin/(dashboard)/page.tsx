import Link from "next/link";
import type { ReactNode } from "react";
import { fetchBookings, fetchMessages, fetchResolvedTours } from "@/lib/admin/data";
import { bookingCents, computeStats } from "@/lib/admin/stats";
import { addDaysIso, formatDate, formatEur, parseDay, todayIso } from "@/lib/admin/format";
import type { AdminBooking } from "@/lib/admin/types";
import { AddBookingButton } from "@/components/admin/AddBookingButton";
import { RunSheet } from "@/components/admin/RunSheet";
import { DataNotice, PageHeading } from "@/components/admin/ui";
import { card } from "@/components/admin/styles";
import { stripeConfigured, stripeTestMode } from "@/lib/stripe";

export const dynamic = "force-dynamic";

export default async function AdminTodayPage() {
  const [bookings, tours, messages] = await Promise.all([
    fetchBookings(),
    fetchResolvedTours(),
    fetchMessages(),
  ]);
  const today = todayIso();
  const stats = computeStats(bookings.data, tours.data, today);
  const readOnly = bookings.source === "demo";
  const unread = messages.data.filter((m) => m.status === "new").length;
  const priced = (rows: AdminBooking[]) => rows.map((b) => ({ ...b, cents: bookingCents(b, tours.data) }));
  const guests = stats.today.reduce((n, b) => n + b.guest_count, 0);
  const month = new Intl.DateTimeFormat("en-GB", { month: "long" });

  return (
    <>
      <PageHeading
        title={formatDate(today)}
        description={
          stats.today.length === 0
            ? "No tours today."
            : `${stats.today.length} ${stats.today.length === 1 ? "tour" : "tours"} today, ${guests} guests.`
        }
        action={<AddBookingButton readOnly={readOnly} />}
      />
      <DataNotice source={bookings.source} error={bookings.error} />
      {!readOnly && (!stripeConfigured() || stripeTestMode()) && (
        <p className="mb-5 rounded-xl border-2 border-brass bg-white px-4 py-3">
          {stripeConfigured()
            ? "Stripe is in test mode: bookings on the website don’t take real money."
            : "Stripe is not connected: guests can request a tour on the website but can’t pay."}{" "}
          <Link href="/admin/settings" className="font-semibold underline">
            Open settings
          </Link>
        </p>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Sheet title="Today">
            {stats.today.length ? (
              <RunSheet bookings={priced(stats.today)} readOnly={readOnly} />
            ) : (
              <Empty>
                Nothing booked. Taking the day off?{" "}
                <Link href={`/admin/calendar?day=${today}`} className="font-semibold underline">
                  Close today
                </Link>
              </Empty>
            )}
          </Sheet>
          <Sheet title="Tomorrow">
            {stats.tomorrow.length ? (
              <RunSheet bookings={priced(stats.tomorrow)} readOnly={readOnly} />
            ) : (
              <Empty>Nothing booked for {formatDate(addDaysIso(today, 1))}.</Empty>
            )}
          </Sheet>
          {stats.later.length > 0 && (
            <Sheet title="Coming up" link={{ href: "/admin/bookings", text: "All bookings" }}>
              <RunSheet bookings={priced(stats.later)} readOnly={readOnly} showDate />
            </Sheet>
          )}
        </div>

        <div className="space-y-5">
          <Sheet title="Needs you">
            {stats.action.length === 0 && unread === 0 ? (
              <Empty>All caught up.</Empty>
            ) : (
              <>
                {unread > 0 && (
                  <Link href="/admin/messages" className="block border-b border-coach/10 px-4 py-3.5 font-semibold hover:bg-paper-warm sm:px-5">
                    {unread} unread {unread === 1 ? "message" : "messages"}
                  </Link>
                )}
                <RunSheet bookings={priced(stats.action)} readOnly={readOnly} showDate />
              </>
            )}
          </Sheet>

          <Sheet title="Money received">
            <dl className="px-4 py-4 sm:px-5">
              <div className="flex items-baseline justify-between gap-4">
                <dt>{month.format(parseDay(today))}</dt>
                <dd className="font-display text-3xl font-semibold tabular-nums text-coach">
                  {formatEur(stats.monthReceivedCents / 100)}
                </dd>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-4 text-coach-ink/80">
                <dt>{month.format(parseDay(addDaysIso(`${today.slice(0, 7)}-01`, -1)))}</dt>
                <dd className="tabular-nums">{formatEur(stats.lastMonthReceivedCents / 100)}</dd>
              </div>
            </dl>
            <p className="border-t border-coach/10 px-4 py-3 text-sm text-coach-ink/75 sm:px-5">
              By tour date, minus refunds, before payment fees.
            </p>
          </Sheet>

          <Sheet title="Next 7 days">
            <p className="px-4 py-4 sm:px-5">
              <span className="font-display text-3xl font-semibold text-coach">{stats.week.bookings}</span>{" "}
              {stats.week.bookings === 1 ? "tour" : "tours"}, {stats.week.guests} guests
            </p>
          </Sheet>
        </div>
      </div>
    </>
  );
}

function Sheet({ title, link, children }: { title: string; link?: { href: string; text: string }; children: ReactNode }) {
  return (
    <section className={`${card} overflow-hidden`}>
      <div className="flex items-baseline justify-between gap-3 border-b border-coach/15 px-4 py-3 sm:px-5">
        <h2 className="font-display text-xl font-semibold text-coach">{title}</h2>
        {link && (
          <Link href={link.href} className="text-sm font-semibold underline underline-offset-2">
            {link.text}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="px-4 py-5 text-coach-ink/80 sm:px-5">{children}</p>;
}
