"use client";

import { useState } from "react";
import type { AdminBooking } from "@/lib/admin/types";
import { carsNeeded } from "@/lib/tours";
import { formatDateShort, languageName } from "@/lib/admin/format";
import { BookingDialog, tourName } from "./BookingDialog";
import { StateBadge } from "./ui";

export type PricedBooking = AdminBooking & { cents: number };

/** Bookings as a list to work through: when, who, how many, what to know. */
export function RunSheet({
  bookings,
  readOnly,
  showDate = false,
  openId,
}: {
  bookings: PricedBooking[];
  readOnly: boolean;
  showDate?: boolean;
  openId?: string;
}) {
  const [open, setOpen] = useState<string | null>(openId ?? null);
  // Look it up again on every render, so the dialog follows the refreshed data.
  const active = bookings.find((b) => b.id === open);

  return (
    <>
      <ul className="divide-y divide-coach/10">
        {bookings.map((b) => {
          const cars = carsNeeded(b.guest_count);
          return (
            <li key={b.id}>
              <button
                type="button"
                onClick={() => setOpen(b.id)}
                className={`grid w-full items-start gap-x-4 px-4 py-3.5 text-start hover:bg-paper-warm sm:px-5 ${
                  showDate ? "grid-cols-[4.75rem_1fr_auto]" : "grid-cols-[3.75rem_1fr_auto]"
                } ${b.status === "cancelled" ? "text-coach-ink/60" : ""}`}
              >
                <span className="leading-tight">
                  {showDate && <span className="block font-semibold">{formatDateShort(b.date)}</span>}
                  <span className={`tabular-nums ${showDate ? "" : "font-display text-xl font-semibold text-coach"}`}>{b.time}</span>
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{b.name}</span>
                  <span className="block text-sm text-coach-ink/80">
                    {b.guest_count} guests{cars > 1 ? `, ${cars} cars` : ""}, {tourName(b.tour_type)},{" "}
                    {languageName(b.language)}
                  </span>
                  {b.notes && <span className="mt-0.5 line-clamp-2 block text-sm">{b.notes}</span>}
                </span>
                <StateBadge booking={b} />
              </button>
            </li>
          );
        })}
      </ul>
      {active && <BookingDialog key={active.id} booking={active} cents={active.cents} readOnly={readOnly} onClose={() => setOpen(null)} />}
    </>
  );
}
