"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import Calendar from "@/components/Calendar";
import GuestStepper from "@/components/GuestStepper";
import { Tick } from "@/components/TourCompare";
import {
  EMPTY_AVAILABILITY,
  isSlotAvailable,
  type AvailabilityPayload,
} from "@/lib/availability";
import { formatMoney, formatTourDate } from "@/lib/format-date";
import {
  MAX_GUESTS,
  MIN_GUESTS,
  NARRATION_LANGUAGES,
  NARRATION_LANGUAGE_LABELS,
  TIME_SLOTS,
  carsNeeded,
  tourTierKey,
  type NarrationLanguage,
  type Tour,
  type TourType,
} from "@/lib/tours";
import { isDepartureOpen, viennaNow } from "@/lib/vienna-time";
import type { BookingErrorCode } from "@/app/api/bookings/route";

type Contact = { name: string; email: string; phone: string; language: NarrationLanguage; notes: string };
type Field = "date" | "time" | "name" | "email" | "phone";

/** Survives the trip to Stripe and back, so nobody types their details twice. */
const DRAFT_KEY = "vgt_booking_draft";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function BookingForm({ tours, contactEmail }: { tours: Tour[]; contactEmail: string }) {
  const t = useTranslations("booking");
  const tt = useTranslations("tours");
  const locale = useLocale();
  const params = useSearchParams();

  const testMode = params.get("test") === "1";
  const unpaid = params.get("unpaid");

  const [tourId, setTourId] = useState<TourType>(
    () => tours.find((x) => x.id === params.get("tour"))?.id ?? tours[1]?.id ?? tours[0].id,
  );
  const [guests, setGuests] = useState(() => {
    const n = Number(params.get("guests"));
    return Number.isInteger(n) && n >= MIN_GUESTS && n <= MAX_GUESTS ? n : MIN_GUESTS;
  });
  const [date, setDate] = useState(() => params.get("date") ?? "");
  const [time, setTime] = useState(() => params.get("time") ?? "");
  const [step, setStep] = useState<1 | 2>(1);
  const [contact, setContact] = useState<Contact>({
    name: "",
    email: "",
    phone: "",
    language: (NARRATION_LANGUAGES as readonly string[]).includes(locale) ? (locale as NarrationLanguage) : "en",
    notes: "",
  });

  const [availability, setAvailability] = useState<AvailabilityPayload>(EMPTY_AVAILABILITY);
  const [loaded, setLoaded] = useState(false);
  const [today, setToday] = useState("");
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [held, setHeld] = useState<{ demo: boolean } | null>(null);

  const root = useRef<HTMLFormElement>(null);
  const timesRef = useRef<HTMLFieldSetElement>(null);
  const detailsRef = useRef<HTMLHeadingElement>(null);

  const tour = tours.find((x) => x.id === tourId) ?? tours[0];
  const min = Math.max(tour.minGuests, MIN_GUESTS);
  const count = Math.max(guests, min);
  const cars = carsNeeded(count);
  const totalCents = testMode ? 100 : Math.round(tour.pricePerPerson * 100) * count;
  const tourName = tt(`tiers.${tourTierKey(tour.id)}.name`);

  const loadAvailability = useCallback(async () => {
    try {
      const data = (await (await fetch("/api/availability")).json()) as AvailabilityPayload;
      if (Array.isArray(data?.blockedDates)) setAvailability(data);
    } catch {
      // The server checks again before taking money, so don't block booking here.
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    setToday(viennaNow().date);
    void loadAvailability();
    try {
      const draft = sessionStorage.getItem(DRAFT_KEY);
      if (draft) setContact((c) => ({ ...c, ...JSON.parse(draft) }));
    } catch {
      /* private mode */
    }
    // Pressing Back on Stripe restores this page frozen mid-submit.
    const thaw = (e: PageTransitionEvent) => e.persisted && setSubmitting(false);
    window.addEventListener("pageshow", thaw);
    return () => window.removeEventListener("pageshow", thaw);
  }, [loadAvailability]);

  const slotOpen = useCallback(
    (day: string, slot: string) => isDepartureOpen(day, slot) && isSlotAvailable(availability, day, slot, count),
    [availability, count],
  );
  const dayOpen = useCallback((day: string) => TIME_SLOTS.some((slot) => slotOpen(day, slot)), [slotOpen]);
  const openSlots = useMemo(
    () => (date ? TIME_SLOTS.filter((slot) => slotOpen(date, slot)) : []),
    [date, slotOpen],
  );

  // A slot can close while the guest is choosing, or when their group grows.
  useEffect(() => {
    if (loaded && time && !(openSlots as readonly string[]).includes(time)) setTime("");
  }, [loaded, openSlots, time]);

  function clear(field: Field) {
    setErrors((e) => ({ ...e, [field]: undefined }));
  }

  function chooseDay(day: string) {
    setDate(day);
    clear("date");
    // On a phone the times sit below the fold of the calendar.
    requestAnimationFrame(() => timesRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  }

  function setField<K extends keyof Contact>(key: K, value: Contact[K]) {
    setContact((c) => ({ ...c, [key]: value }));
    if (key === "name" || key === "email" || key === "phone") clear(key);
  }

  function toDetails() {
    const next: typeof errors = {};
    if (!date) next.date = t("errorDate");
    else if (!time) next.time = t("errorTime");
    setErrors(next);
    if (next.date || next.time) {
      (next.date ? root.current?.querySelector("#booking-date") : timesRef.current)?.scrollIntoView({
        block: "center",
        behavior: "smooth",
      });
      return;
    }
    setFormError(null);
    setStep(2);
    requestAnimationFrame(() => {
      detailsRef.current?.focus({ preventScroll: true });
      detailsRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (step === 1) return toDetails();

    const next: typeof errors = {};
    if (!contact.name.trim()) next.name = t("errorName");
    if (!EMAIL.test(contact.email.trim())) next.email = t("errorEmail");
    if (contact.phone.replace(/\D/g, "").length < 5) next.phone = t("errorPhone");
    setErrors(next);
    const firstBad = (["name", "email", "phone"] as const).find((f) => next[f]);
    if (firstBad) {
      root.current?.querySelector<HTMLInputElement>(`#booking-${firstBad}`)?.focus();
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(contact));
    } catch {
      /* private mode */
    }

    let code: BookingErrorCode = "server";
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...contact,
          tour_type: tour.id,
          guest_count: count,
          date,
          time,
          locale,
          ...(unpaid ? { replaces: unpaid } : {}),
          ...(testMode ? { test: true } : {}),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        if (data.checkoutUrl) {
          window.location.assign(data.checkoutUrl);
          return; // Keep the button busy until Stripe takes over.
        }
        setHeld({ demo: Boolean(data.demo) });
        return;
      }
      code = data.error ?? "server";
    } catch {
      /* network: the generic message applies */
    }

    setSubmitting(false);
    if (code === "unavailable") {
      await loadAvailability();
      setTime("");
      setStep(1);
      setErrors({ time: t("errorUnavailable") });
      requestAnimationFrame(() => timesRef.current?.scrollIntoView({ block: "center", behavior: "smooth" }));
      return;
    }
    setFormError(
      code === "payment_failed"
        ? t("errorPayment")
        : code === "rate_limited"
          ? t("errorRate")
          : code === "test_forbidden"
            ? "Test bookings only work while you are signed in to /admin in this browser."
            : t("errorServer", { email: contactEmail }),
    );
  }

  if (held) {
    return (
      <div role="status" className="max-w-2xl rounded-2xl bg-paper-warm p-8">
        <h2 className="font-display text-title font-semibold text-coach">{t("heldTitle")}</h2>
        <p className="mt-3 text-lg leading-relaxed">{t("heldBody")}</p>
        {held.demo && <p className="mt-4 text-sm">Demo mode: Supabase is not configured, so nothing was saved.</p>}
      </div>
    );
  }

  const summary = (
    <Summary
      rows={[
        [t("tour"), `${tourName}, ${tt(`tiers.${tourTierKey(tour.id)}.duration`)}`],
        [t("date"), date ? formatTourDate(date, locale, { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "–"],
        [t("time"), time || "–"],
      ]}
      price={testMode ? null : t("perGuest", { price: formatMoney(tour.pricePerPerson * 100, locale), count })}
      total={formatMoney(totalCents, locale)}
      title={t("summary")}
      totalLabel={t("total")}
      policy={t("cancelPolicy")}
    />
  );

  return (
    <form
      ref={root}
      onSubmit={onSubmit}
      noValidate
      className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_23rem] lg:gap-16"
    >
      <div className="min-w-0">
        {testMode && (
          <p role="status" className="mb-6 rounded-lg border-2 border-red-700 px-4 py-3">
            <strong>Test booking:</strong> costs €1 in total and only works while you are signed in to
            /admin. Refund it from the admin afterwards.
          </p>
        )}
        {unpaid && !submitting && (
          <p role="status" className="mb-6 rounded-lg border-s-4 border-brass bg-paper-warm px-4 py-3">
            {t("unpaid")}
          </p>
        )}

        <section aria-labelledby="trip-title">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="trip-title" className="font-display text-title font-semibold text-coach">
              {t("tripTitle")}
            </h2>
            {step === 2 && (
              <button type="button" className="link" onClick={() => setStep(1)}>
                {t("change")}
              </button>
            )}
          </div>

          {step === 2 ? (
            <p className="mt-2 text-lg">
              {tourName}, {tt("guestCount", { count })}, {formatTourDate(date, locale)}, {time}
            </p>
          ) : (
            <div className="mt-6 space-y-9">
              <fieldset>
                <legend className="field-label">{t("tour")}</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {tours.map((option) => (
                    <label key={option.id} className={choice}>
                      <input
                        type="radio"
                        name="tour"
                        value={option.id}
                        className="sr-only"
                        checked={option.id === tour.id}
                        onChange={() => setTourId(option.id)}
                      />
                      <span className="block font-display text-lg font-semibold leading-tight">
                        {tt(`tiers.${tourTierKey(option.id)}.name`)}
                      </span>
                      <span className="block text-sm">{tt(`tiers.${tourTierKey(option.id)}.duration`)}</span>
                      <span className="mt-1 block font-semibold tabular-nums">
                        {formatMoney(option.pricePerPerson * 100, locale)}
                      </span>
                    </label>
                  ))}
                </div>
                <p className="mt-2.5 leading-relaxed">{tt(`tiers.${tourTierKey(tour.id)}.description`)}</p>
              </fieldset>

              <div>
                <p className="field-label">{t("guests")}</p>
                <GuestStepper value={count} onChange={setGuests} min={min} />
                {cars > 1 ? (
                  <p className="mt-2 text-coach-ink/85">{t("cars", { count: cars })}</p>
                ) : count === MIN_GUESTS ? (
                  <p className="mt-2 text-coach-ink/85">{t("smallGroup")}</p>
                ) : null}
              </div>

              <div id="booking-date" className="grid gap-9 sm:grid-cols-[minmax(0,1.5fr)_1fr]">
                <div>
                  <p className="field-label">{t("date")}</p>
                  {today && <Calendar value={date} today={today} isOpen={dayOpen} onSelect={chooseDay} />}
                  {errors.date && (
                    <p role="alert" className="field-error">
                      {errors.date}
                    </p>
                  )}
                </div>

                <fieldset ref={timesRef} className="scroll-mb-24">
                  <legend className="field-label">{t("time")}</legend>
                  {!date ? (
                    <p>{t("pickDateFirst")}</p>
                  ) : openSlots.length === 0 ? (
                    <p>{t("noTimes")}</p>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-2">
                      {TIME_SLOTS.map((slot) => {
                        const open = (openSlots as readonly string[]).includes(slot);
                        const last = open && availability.carsLeft?.[date]?.[slot] === 1;
                        return (
                          <label key={slot} className={`${choice} text-center ${open ? "" : "pointer-events-none opacity-40 line-through"}`}>
                            <input
                              type="radio"
                              name="time"
                              value={slot}
                              className="sr-only"
                              checked={time === slot}
                              disabled={!open}
                              onChange={() => {
                                setTime(slot);
                                clear("time");
                              }}
                            />
                            <span className="font-semibold tabular-nums">{slot}</span>
                            {last && <span className="block text-sm">{t("lastCar")}</span>}
                          </label>
                        );
                      })}
                    </div>
                  )}
                  {errors.time && (
                    <p role="alert" className="field-error">
                      {errors.time}
                    </p>
                  )}
                </fieldset>
              </div>

              <div className="flex items-center justify-between gap-5 border-t border-coach/15 pt-6">
                <p className="leading-tight lg:hidden">
                  <span className="block text-sm">{t("total")}</span>
                  <span className="font-display text-2xl font-semibold tabular-nums">{formatMoney(totalCents, locale)}</span>
                </p>
                <button type="submit" className="btn min-w-40 px-8 text-lg">
                  {t("next")}
                </button>
              </div>
            </div>
          )}
        </section>

        {step === 2 && (
          <section aria-labelledby="details-title" className="mt-10 border-t border-coach/15 pt-9">
            <h2
              id="details-title"
              ref={detailsRef}
              tabIndex={-1}
              className="scroll-mt-24 font-display text-title font-semibold text-coach outline-none"
            >
              {t("detailsTitle")}
            </h2>
            <div className="mt-6 max-w-xl space-y-5">
              <TextField id="name" label={t("name")} autoComplete="name" value={contact.name} error={errors.name} onChange={(v) => setField("name", v)} />
              <TextField id="email" type="email" label={t("email")} hint={t("emailHint")} autoComplete="email" value={contact.email} error={errors.email} onChange={(v) => setField("email", v)} />
              <TextField id="phone" type="tel" label={t("phone")} hint={t("phoneHint")} autoComplete="tel" value={contact.phone} error={errors.phone} onChange={(v) => setField("phone", v)} />
              <div>
                <label htmlFor="booking-language" className="field-label">
                  {t("language")}
                </label>
                <select
                  id="booking-language"
                  className="field"
                  value={contact.language}
                  onChange={(e) => setField("language", e.target.value as NarrationLanguage)}
                >
                  {NARRATION_LANGUAGES.map((code) => (
                    <option key={code} value={code}>
                      {NARRATION_LANGUAGE_LABELS[code]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="booking-notes" className="field-label">
                  {t("notes")}
                </label>
                <textarea
                  id="booking-notes"
                  rows={3}
                  maxLength={2000}
                  className="field"
                  placeholder={t("notesPlaceholder")}
                  value={contact.notes}
                  onChange={(e) => setField("notes", e.target.value)}
                />
              </div>
            </div>

            <div className="mt-8 lg:hidden">{summary}</div>

            <div className="mt-7 max-w-xl">
              {formError && (
                <p role="alert" className="mb-4 rounded-lg border-2 border-red-700 px-4 py-3 font-medium text-red-800">
                  {formError}
                </p>
              )}
              <button type="submit" className="btn min-h-14 w-full text-lg" disabled={submitting}>
                {submitting ? t("opening") : t("pay", { amount: formatMoney(totalCents, locale) })}
              </button>
              <p className="mt-3 text-coach-ink/85">{t("payHint")}</p>
            </div>
          </section>
        )}
      </div>

      <aside className="sticky top-28 hidden lg:block">{summary}</aside>
    </form>
  );
}

const choice =
  "relative cursor-pointer rounded-lg border border-coach/30 px-3.5 py-3 text-coach-ink transition-colors hover:border-coach has-[:checked]:border-coach has-[:checked]:bg-coach has-[:checked]:text-white has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brass-deep";

function TextField({
  id,
  label,
  hint,
  error,
  value,
  onChange,
  type = "text",
  autoComplete,
}: {
  id: "name" | "email" | "phone";
  label: string;
  hint?: string;
  error?: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  autoComplete: string;
}) {
  const inputId = `booking-${id}`;
  return (
    <div>
      <label htmlFor={inputId} className="field-label">
        {label}
      </label>
      <input
        id={inputId}
        type={type}
        autoComplete={autoComplete}
        className="field"
        value={value}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? (
        <p id={`${inputId}-error`} role="alert" className="field-error">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="mt-1.5 text-sm text-coach-ink/80">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function Summary({
  title,
  rows,
  price,
  total,
  totalLabel,
  policy,
}: {
  title: string;
  rows: [string, string][];
  price: string | null;
  total: string;
  totalLabel: string;
  policy: string;
}) {
  return (
    <div className="door-panel p-7">
      <h2 className="font-display text-subtitle font-semibold">{title}</h2>
      <dl className="mt-4 space-y-2">
        {rows.map(([term, value]) => (
          <div key={term} className="flex justify-between gap-4">
            <dt className="text-white/80">{term}</dt>
            <dd className="text-end font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 border-t border-white/25 pt-4">
        {price && <p className="text-end tabular-nums text-white/85">{price}</p>}
        <p className="flex items-baseline justify-between gap-4">
          <span>{totalLabel}</span>
          <span className="font-display text-4xl font-semibold tabular-nums" aria-live="polite">
            {total}
          </span>
        </p>
      </div>
      <p className="mt-4 flex gap-2 text-sm leading-snug">
        <Tick className="text-brass-light" />
        {policy}
      </p>
    </div>
  );
}
