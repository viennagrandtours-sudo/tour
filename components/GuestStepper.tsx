"use client";

import { useTranslations } from "next-intl";
import { MAX_GUESTS, MIN_GUESTS } from "@/lib/tours";

/** − 3 guests + : one control for group size, used wherever prices depend on it. */
export default function GuestStepper({
  value,
  onChange,
  min = MIN_GUESTS,
  onDark = false,
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  onDark?: boolean;
}) {
  const t = useTranslations("tours");
  const button = `flex h-11 w-11 shrink-0 sm:h-12 sm:w-12 items-center justify-center rounded-lg text-2xl leading-none transition-colors disabled:opacity-35 ${
    onDark ? "bg-white/15 text-white hover:bg-white/25" : "bg-paper-warm text-coach hover:bg-paper-deep"
  }`;

  return (
    <div
      role="group"
      aria-label={t("guestsQuestion")}
      className={`inline-flex items-center gap-1 rounded-xl border p-1 ${
        onDark ? "border-white/35" : "border-coach/25 bg-white"
      }`}
    >
      <button
        type="button"
        className={button}
        aria-label={t("fewer")}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        <span aria-hidden>−</span>
      </button>
      <output aria-live="polite" className="min-w-[5rem] sm:min-w-[6.5rem] text-center font-semibold tabular-nums">
        {t("guestCount", { count: value })}
      </output>
      <button
        type="button"
        className={button}
        aria-label={t("more")}
        disabled={value >= MAX_GUESTS}
        onClick={() => onChange(Math.min(MAX_GUESTS, value + 1))}
      >
        <span aria-hidden>+</span>
      </button>
    </div>
  );
}
