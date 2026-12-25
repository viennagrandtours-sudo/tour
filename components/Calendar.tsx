"use client";

import { KeyboardEvent, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatTourDate, intlTag } from "@/lib/format-date";

const MONTHS_AHEAD = 12;

function addMonths(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

/** 0 for Monday … 6 for Sunday. */
function weekdayIndex(day: string): number {
  return (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** Month view of `YYYY-MM-DD` days. Weeks start on Monday, as in Vienna. */
export default function Calendar({
  value,
  today,
  isOpen,
  onSelect,
}: {
  value: string;
  today: string;
  isOpen: (day: string) => boolean;
  onSelect: (day: string) => void;
}) {
  const t = useTranslations("booking");
  const locale = useLocale();
  const grid = useRef<HTMLDivElement>(null);
  const first = today.slice(0, 7);
  const [month, setMonth] = useState((value || today).slice(0, 7));

  const days = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const all = Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
    if (month !== first) return all;
    // Late in the month, don't open on a wall of days that have already gone.
    const monday = Number(today.slice(8)) - weekdayIndex(today);
    return all.filter((day) => Number(day.slice(8)) >= monday);
  }, [month, first, today]);

  const offset = weekdayIndex(days[0]);

  const weekdays = useMemo(() => {
    const short = new Intl.DateTimeFormat(intlTag(locale), { weekday: "short", timeZone: "UTC" });
    // 2024-01-01 was a Monday.
    return Array.from({ length: 7 }, (_, i) => short.format(new Date(Date.UTC(2024, 0, 1 + i))));
  }, [locale]);

  function onKeyDown(e: KeyboardEvent) {
    const rtl = document.documentElement.dir === "rtl" ? -1 : 1;
    const step = { ArrowLeft: -rtl, ArrowRight: rtl, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    const buttons = [...(grid.current?.querySelectorAll<HTMLButtonElement>("button[data-day]") ?? [])];
    let i = buttons.indexOf(document.activeElement as HTMLButtonElement) + step;
    while (buttons[i]?.disabled) i += Math.sign(step);
    buttons[i]?.focus();
  }

  const arrow = "flex h-11 w-11 items-center justify-center rounded-lg text-coach hover:bg-paper-warm disabled:opacity-25";

  return (
    <div className="max-w-md">
      <div className="flex items-center justify-between">
        <button type="button" className={arrow} aria-label={t("prevMonth")} disabled={month <= first} onClick={() => setMonth(addMonths(month, -1))}>
          <Chevron className="rotate-90 rtl:-rotate-90" />
        </button>
        <p aria-live="polite" className="font-display text-xl font-semibold text-coach first-letter:uppercase">
          {formatTourDate(`${month}-01`, locale, { month: "long", year: "numeric" })}
        </p>
        <button type="button" className={arrow} aria-label={t("nextMonth")} disabled={month >= addMonths(first, MONTHS_AHEAD)} onClick={() => setMonth(addMonths(month, 1))}>
          <Chevron className="-rotate-90 rtl:rotate-90" />
        </button>
      </div>

      <div className="mt-2 grid grid-cols-7 text-center text-sm text-coach-ink/75" aria-hidden>
        {weekdays.map((d) => (
          <span key={d} className="py-1.5">
            {d}
          </span>
        ))}
      </div>

      <div ref={grid} className="grid grid-cols-7 gap-1" onKeyDown={onKeyDown}>
        {days.map((day, i) => {
          const open = isOpen(day);
          const selected = day === value;
          return (
            <button
              key={day}
              type="button"
              data-day={day}
              style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
              disabled={!open}
              aria-pressed={selected}
              aria-label={formatTourDate(day, locale)}
              onClick={() => onSelect(day)}
              className={`flex aspect-square max-h-12 w-full items-center justify-center rounded-lg text-lg tabular-nums transition-colors ${
                selected
                  ? "bg-coach font-semibold text-white"
                  : open
                    ? "font-semibold text-coach-ink hover:bg-brass-light"
                    : "text-coach-ink/35 line-through decoration-1"
              } ${day === today && !selected ? "ring-1 ring-inset ring-coach/40" : ""}`}
            >
              {Number(day.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Chevron({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 20 20" className={`h-5 w-5 ${className}`} fill="none" aria-hidden>
      <path d="M4 7l6 6 6-6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
