"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import GuestStepper from "@/components/GuestStepper";
import { formatMoney } from "@/lib/format-date";
import { MIN_GUESTS, tourTierKey, type Tour, type TourType } from "@/lib/tours";

/** The first step of booking, right in the hero: which tour, how many, what it costs. */
export default function QuickBook({ tours }: { tours: Tour[] }) {
  const t = useTranslations("tours");
  const b = useTranslations("booking");
  const locale = useLocale();
  const [tourId, setTourId] = useState<TourType>(tours[1]?.id ?? tours[0].id);
  const [guests, setGuests] = useState(MIN_GUESTS);

  const tour = tours.find((x) => x.id === tourId) ?? tours[0];
  const min = Math.max(tour.minGuests, MIN_GUESTS);
  const count = Math.max(guests, min);

  return (
    <div className="door-panel p-6 sm:p-8" id="quick-book">
      <fieldset>
        <legend className="sr-only">{b("tour")}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {tours.map((option) => {
            const tier = tourTierKey(option.id);
            return (
              <label
                key={option.id}
                className="relative z-[1] cursor-pointer rounded-lg border border-white/30 px-3.5 py-3 transition-colors hover:border-white/70 has-[:checked]:border-white has-[:checked]:bg-white has-[:checked]:text-coach-ink has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brass"
              >
                <input
                  type="radio"
                  name="quick-tour"
                  value={option.id}
                  className="sr-only"
                  checked={option.id === tour.id}
                  onChange={() => setTourId(option.id)}
                />
                <span className="block font-display text-lg font-semibold leading-tight">
                  {t(`tiers.${tier}.name`)}
                </span>
                <span className="block text-sm opacity-85">{t(`tiers.${tier}.duration`)}</span>
                <span className="mt-1 block font-semibold tabular-nums">
                  {formatMoney(option.pricePerPerson * 100, locale)}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="relative z-[1] mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-4 sm:gap-x-6">
        <GuestStepper value={count} onChange={setGuests} min={min} onDark />
        <p className="leading-tight">
          <span className="block font-display text-3xl font-semibold tabular-nums">
            {formatMoney(tour.pricePerPerson * 100 * count, locale)}
          </span>
          <span className="text-sm tabular-nums text-white/85">
            {b("perGuest", { price: formatMoney(tour.pricePerPerson * 100, locale), count })}
          </span>
        </p>
        <Link href={`/book?tour=${tour.id}&guests=${count}`} className="btn w-full sm:w-auto sm:flex-1">
          {b("chooseDay")}
        </Link>
      </div>
    </div>
  );
}
