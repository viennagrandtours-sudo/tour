"use client";

import { useTranslations } from "next-intl";
import { MAX_GUESTS, MIN_GUESTS } from "@/lib/tours";

/** − 3 guests + : one control for group size, used wherever prices depend on it. */
export default function GuestStepper({
  value,
  onChange,
  min = MIN_GUESTS,
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
}) {
  const t = useTranslations("tours");
  const button =
    "flex h-11 w-11 shrink-0 items-center justify-center text-2xl leading-none text-coach transition-colors hover:bg-paper-warm disabled:opacity-35 sm:h-12 sm:w-12";

  return (
    <div
      role="group"
      aria-label={t("guestsQuestion")}
      className="relative z-[1] inline-flex items-center rounded-[3px] border border-coach/45 bg-ticket"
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
