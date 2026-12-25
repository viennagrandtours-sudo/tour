"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { createBlockedSlotAction, deleteBlockedSlotAction } from "@/lib/admin/booking-actions";
import { holdsCars } from "@/lib/admin/booking-state";
import { addDaysIso, formatDate, parseDay, relativeDay } from "@/lib/admin/format";
import type { BlockedSlot } from "@/lib/admin/types";
import { isSlotAvailable, toAvailabilityPayload } from "@/lib/availability";
import { FLEET_SIZE, TIME_SLOTS, carsNeeded } from "@/lib/tours";
import { AddBookingButton } from "./AddBookingButton";
import { BookingDialog, tourName } from "./BookingDialog";
import { Dialog, Feedback, useActionFeedback } from "./client-ui";
import type { PricedBooking } from "./RunSheet";
import { btnGhost, btnPrimary, btnTiny, card, input, label } from "./styles";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Month on one side, the chosen day by departure on the other. */
export function CalendarBoard({
  bookings,
  blocked,
  today,
  month,
  initialDay,
  readOnly,
}: {
  bookings: PricedBooking[];
  blocked: BlockedSlot[];
  today: string;
  month: string;
  initialDay: string;
  readOnly: boolean;
}) {
  const [day, setDay] = useState(initialDay);
  const [openId, setOpenId] = useState<string | null>(null);
  const live = useMemo(() => bookings.filter((b) => holdsCars(b)), [bookings]);
  const availability = useMemo(() => toAvailabilityPayload(blocked), [blocked]);

  const first = `${month}-01`;
  const nextMonth = addDaysIso(first, 32).slice(0, 7);
  const prevMonth = addDaysIso(first, -1).slice(0, 7);
  const days: string[] = [];
  for (let d = first; d.startsWith(month); d = addDaysIso(d, 1)) days.push(d);
  const offset = (parseDay(first).getDay() + 6) % 7;
  const active = bookings.find((b) => b.id === openId);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <section className={`${card} p-3 sm:p-5`}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-semibold text-coach">
            {new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric" }).format(parseDay(first))}
          </h2>
          <div className="flex gap-2">
            <Link href={`/admin/calendar?month=${prevMonth}`} className={btnTiny} aria-label="Previous month">
              ‹
            </Link>
            <Link href="/admin/calendar" className={btnTiny}>
              Today
            </Link>
            <Link href={`/admin/calendar?month=${nextMonth}`} className={btnTiny} aria-label="Next month">
              ›
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-7 text-sm text-coach-ink/75" aria-hidden>
          {WEEKDAYS.map((d) => (
            <span key={d} className="px-1 pb-1.5 sm:px-2">
              {d}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {days.map((d, i) => {
            const tours = live.filter((b) => b.date === d);
            const closed = availability.blockedDates.includes(d);
            const partly = !closed && Boolean(availability.blockedTimes[d]?.length);
            const guests = tours.reduce((n, b) => n + b.guest_count, 0);
            return (
              <button
                key={d}
                type="button"
                style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
                aria-pressed={d === day}
                aria-label={`${formatDate(d)}: ${tours.length} tours${closed ? ", closed" : ""}`}
                onClick={() => setDay(d)}
                className={`flex min-h-16 flex-col items-start rounded-lg border p-1.5 text-start transition-colors sm:min-h-20 sm:p-2 ${
                  d === day ? "border-coach bg-coach text-white" : closed ? "border-transparent bg-coach/10 hover:border-coach/40" : "border-coach/15 hover:border-coach/50"
                } ${d < today && d !== day ? "opacity-60" : ""}`}
              >
                <span className={`tabular-nums ${d === today ? "rounded bg-brass px-1.5 font-semibold text-coach-ink" : "font-semibold"}`}>
                  {Number(d.slice(8))}
                </span>
                {tours.length > 0 && (
                  <span className="mt-auto text-sm font-semibold leading-tight">
                    {tours.length}
                    <span className="hidden sm:inline"> {tours.length === 1 ? "tour" : "tours"}</span>
                    <span className="hidden font-normal sm:block">{guests} guests</span>
                  </span>
                )}
                {(closed || partly) && <span className="mt-auto text-sm sm:text-sm">{closed ? "Closed" : "Partly"}</span>}
              </button>
            );
          })}
        </div>
      </section>

      <DayPanel key={day} day={day} today={today} bookings={live.filter((b) => b.date === day)} blocked={blocked.filter((s) => s.date === day)} readOnly={readOnly} onOpen={setOpenId} />
      {active && <BookingDialog key={active.id} booking={active} cents={active.cents} readOnly={readOnly} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function DayPanel({
  day,
  today,
  bookings,
  blocked,
  readOnly,
  onOpen,
}: {
  day: string;
  today: string;
  bookings: PricedBooking[];
  blocked: BlockedSlot[];
  readOnly: boolean;
  onOpen: (id: string) => void;
}) {
  const { pending, result, run } = useActionFeedback();
  const [range, setRange] = useState(false);
  const availability = toAvailabilityPayload(blocked);
  const closedAllDay = blocked.some((s) => !s.start_time && !s.end_time);
  const past = day < today;
  const reasons = [...new Set(blocked.map((s) => s.reason).filter(Boolean))];

  function close(start?: string) {
    const fd = new FormData();
    fd.set("date", day);
    if (start) {
      fd.set("start_time", start);
      fd.set("end_time", `${String(Number(start.slice(0, 2)) + 1).padStart(2, "0")}:00`);
    } else {
      fd.set("whole_day", "on");
    }
    run(() => createBlockedSlotAction(fd));
  }

  /** Reopening removes every block that covers the slot (or the whole day). */
  function open(ids: string[]) {
    run(async () => {
      for (const id of ids) {
        const res = await deleteBlockedSlotAction(id);
        if (!res.ok) return res;
      }
      return { ok: true, message: "Open for booking again." };
    });
  }

  return (
    <section className={`${card} lg:sticky lg:top-8`}>
      <div className="border-b border-coach/15 px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 className="font-display text-xl font-semibold text-coach">{formatDate(day)}</h2>
          <p className="text-sm text-coach-ink/75">{relativeDay(day)}</p>
        </div>
        {reasons.length > 0 && <p className="mt-1 text-sm">Closed for: {reasons.join(", ")}</p>}
        {!past && (
          <div className="mt-3 flex flex-wrap gap-2">
            <AddBookingButton readOnly={readOnly} date={day} className={btnTiny} />
            {closedAllDay ? (
              <button type="button" className={btnTiny} disabled={readOnly || pending} onClick={() => open(blocked.filter((s) => !s.start_time).map((s) => s.id))}>
                Open the day
              </button>
            ) : (
              <button type="button" className={btnTiny} disabled={readOnly || pending} onClick={() => close()}>
                Close the day
              </button>
            )}
            <button type="button" className={btnTiny} disabled={readOnly} onClick={() => setRange(true)}>
              Close several days
            </button>
          </div>
        )}
        <Feedback result={result} />
        {closedAllDay && bookings.length > 0 && (
          <p className="mt-3 rounded-lg bg-amber-200 px-3 py-2 text-sm text-amber-950">
            This day is closed for new bookings, but {bookings.length === 1 ? "one tour is" : `${bookings.length} tours are`} already booked.
          </p>
        )}
      </div>

      <ul className="divide-y divide-coach/10">
        {departures(bookings).map((slot) => {
          const here = bookings.filter((b) => b.time === slot);
          const used = here.reduce((n, b) => n + carsNeeded(b.guest_count), 0);
          const shut = !isSlotAvailable(availability, day, slot);
          const blocks = blocked.filter((s) => s.start_time && slot >= s.start_time && slot < (s.end_time ?? "24:00"));
          return (
            <li key={slot} className="grid grid-cols-[3.5rem_1fr_auto] items-start gap-x-3 px-4 py-2.5 sm:px-5">
              <span className={`pt-1 font-semibold tabular-nums ${shut ? "line-through opacity-60" : ""}`}>{slot}</span>
              <div className="min-w-0">
                <p className="flex items-center gap-2 pt-1.5" aria-label={`${used} of ${FLEET_SIZE} cars booked`}>
                  <span className="flex gap-1" aria-hidden>
                    {Array.from({ length: Math.max(FLEET_SIZE, used) }, (_, i) => (
                      <span key={i} className={`h-3 w-5 rounded-sm ${i < used ? "bg-coach" : shut ? "bg-coach/10" : "border border-coach/40"}`} />
                    ))}
                  </span>
                  <span className="text-sm text-coach-ink/75">{shut ? "closed" : used >= FLEET_SIZE ? "full" : ""}</span>
                </p>
                {here.map((b) => (
                  <button key={b.id} type="button" onClick={() => onOpen(b.id)} className="block max-w-full truncate py-1 text-start text-sm font-semibold underline-offset-2 hover:underline">
                    {b.name}, {b.guest_count} guests, {tourName(b.tour_type)}
                  </button>
                ))}
              </div>
              {!past && !closedAllDay && (
                <button
                  type="button"
                  className="min-h-9 px-1 text-sm font-semibold text-coach underline underline-offset-2 disabled:opacity-40"
                  disabled={readOnly || pending}
                  onClick={() => (shut ? open(blocks.map((s) => s.id)) : close(slot))}
                  aria-label={`${shut ? "Open" : "Close"} ${slot}`}
                >
                  {shut ? "Open" : "Close"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {range && <RangeDialog day={day} onClose={() => setRange(false)} />}
    </section>
  );
}

/** The regular departures plus any odd time a phone booking was given. */
function departures(bookings: PricedBooking[]): string[] {
  return [...new Set<string>([...TIME_SLOTS, ...bookings.map((b) => b.time)])].sort();
}

function RangeDialog({ day, onClose }: { day: string; onClose: () => void }) {
  const { pending, result, run } = useActionFeedback();
  return (
    <Dialog open onClose={onClose} title="Close several days" width="max-w-md">
      <form
        className="space-y-4"
        action={(fd) =>
          run(async () => {
            const res = await createBlockedSlotAction(fd);
            if (res.ok) onClose();
            return res;
          })
        }
      >
        <input type="hidden" name="whole_day" value="on" />
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={label} htmlFor="range-from">
              First day
            </label>
            <input id="range-from" name="date" type="date" required defaultValue={day} className={input} />
          </div>
          <div>
            <label className={label} htmlFor="range-to">
              Last day
            </label>
            <input id="range-to" name="end_date" type="date" required defaultValue={day} className={input} />
          </div>
        </div>
        <div>
          <label className={label} htmlFor="range-reason">
            Reason (only you see this)
          </label>
          <input id="range-reason" name="reason" className={input} placeholder="Holiday, car in the garage" />
        </div>
        <Feedback result={result} />
        <div className="flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>
            Back
          </button>
          <button type="submit" className={btnPrimary} disabled={pending}>
            {pending ? "Closing…" : "Close these days"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
