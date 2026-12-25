"use client";

import { useMemo, useState } from "react";
import { bookingState, needsAction } from "@/lib/admin/booking-state";
import { bookingRef } from "@/lib/booking-ref";
import { formatEur, toCsv, todayIso } from "@/lib/admin/format";
import { RunSheet, type PricedBooking } from "./RunSheet";
import { EmptyState } from "./ui";
import { btnGhost, card, input, label } from "./styles";

const VIEWS = {
  upcoming: "Upcoming",
  action: "Not paid",
  past: "Past",
  cancelled: "Cancelled",
  all: "All",
} as const;
type View = keyof typeof VIEWS;

const PAGE = 50;

export function BookingsManager({ bookings, readOnly, openId }: { bookings: PricedBooking[]; readOnly: boolean; openId?: string }) {
  const [view, setView] = useState<View>(openId ? "all" : "upcoming");
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const today = todayIso();

  const inView = useMemo(
    () =>
      ({
        upcoming: (b) => b.date >= today && b.status !== "cancelled",
        action: (b) => needsAction(b, today),
        past: (b) => b.date < today && b.status !== "cancelled",
        cancelled: (b) => b.status === "cancelled",
        all: () => true,
      }) satisfies Record<View, (b: PricedBooking) => boolean>,
    [today],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Next tour first when looking ahead, latest first when looking back.
    const dir = view === "upcoming" || view === "action" ? 1 : -1;
    return bookings
      .filter(
        (b) =>
          inView[view](b) &&
          (!from || b.date >= from) &&
          (!to || b.date <= to) &&
          (!q || `${b.name} ${b.email} ${b.phone} ${bookingRef(b.id)} ${b.id}`.toLowerCase().includes(q)),
      )
      .sort((a, b) => dir * (a.date.localeCompare(b.date) || a.time.localeCompare(b.time)));
  }, [bookings, view, query, from, to, inView]);

  // A deep link from an email must open even if the row is past the first page.
  const shown = useMemo(() => {
    const page = rows.slice(0, limit);
    const linked = openId && !page.some((b) => b.id === openId) && rows.find((b) => b.id === openId);
    return linked ? [linked, ...page] : page;
  }, [rows, limit, openId]);

  const guests = rows.reduce((n, b) => n + b.guest_count, 0);
  const value = rows.reduce((n, b) => n + (b.status === "cancelled" ? 0 : b.cents), 0);

  function exportCsv() {
    const csv = toCsv(
      rows.map((b) => ({
        reference: bookingRef(b.id),
        date: b.date,
        time: b.time,
        name: b.name,
        email: b.email,
        phone: b.phone,
        tour: b.tour_type,
        guests: b.guest_count,
        language: b.language,
        state: bookingState(b).label,
        total_eur: (b.cents / 100).toFixed(2),
        refunded_eur: (b.refunded_cents / 100).toFixed(2),
        paid_at: b.paid_at ?? "",
        stripe_payment: b.stripe_payment_intent_id ?? "",
        notes: b.notes ?? "",
      })),
      ["reference", "date", "time", "name", "email", "phone", "tour", "guests", "language", "state", "total_eur", "refunded_eur", "paid_at", "stripe_payment", "notes"],
    );
    // The BOM makes Excel read ö and ş correctly.
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    Object.assign(document.createElement("a"), { href: url, download: `bookings-${today}.csv` }).click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div role="group" aria-label="Show" className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {(Object.keys(VIEWS) as View[]).map((key) => {
          const count = bookings.filter(inView[key]).length;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              onClick={() => {
                setView(key);
                setLimit(PAGE);
              }}
              className="min-h-11 whitespace-nowrap rounded-lg px-4 font-semibold text-coach hover:bg-white aria-pressed:bg-coach aria-pressed:text-white"
            >
              {VIEWS[key]} <span className="font-normal tabular-nums opacity-80">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-[1fr_auto_auto]">
        <div className="col-span-2 md:col-span-1">
          <label className={label} htmlFor="filter-search">
            Name, email, phone or reference
          </label>
          <input id="filter-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} className={input} />
        </div>
        <div>
          <label className={label} htmlFor="filter-from">
            From
          </label>
          <input id="filter-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={input} />
        </div>
        <div>
          <label className={label} htmlFor="filter-to">
            To
          </label>
          <input id="filter-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className={input} />
        </div>
      </div>

      <div className="mb-2 mt-5 flex flex-wrap items-center justify-between gap-3">
        <p>
          {rows.length} {rows.length === 1 ? "booking" : "bookings"}, {guests} guests, {formatEur(value / 100)}
        </p>
        <button type="button" className={btnGhost} onClick={exportCsv} disabled={rows.length === 0}>
          Download for Excel
        </button>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title={bookings.length === 0 ? "No bookings yet" : "Nothing here"}
          hint={bookings.length === 0 ? "Bookings from the website appear here by themselves." : "Try another tab or clear the search."}
        />
      ) : (
        <div className={`${card} overflow-hidden`}>
          <RunSheet bookings={shown} readOnly={readOnly} showDate openId={openId} />
        </div>
      )}
      {rows.length > limit && (
        <button type="button" className={`${btnGhost} mt-4`} onClick={() => setLimit((n) => n + PAGE)}>
          Show more
        </button>
      )}
    </div>
  );
}
