"use client";

import Image from "next/image";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import GuestStepper from "@/components/GuestStepper";
import { formatMoney } from "@/lib/format-date";
import { MIN_GUESTS, tourTierKey, type Tour, type TourType } from "@/lib/tours";

/** A place each tour adds that the shorter ones don't reach. */
const PHOTO: Record<TourType, { src: string; position?: string }> = {
  bronze: { src: "/gallery/city-hofburg.jpg" },
  silver: { src: "/gallery/city-karlskirche.jpg", position: "center 22%" },
  gold: { src: "/gallery/city-belvedere.jpg" },
  diamond: { src: "/gallery/city-stephansdom-night.jpg" },
};

/**
 * The four tours side by side, priced for the visitor's own group. Columns share
 * one set of rows (subgrid), so each line can be compared straight across.
 */
export default function TourCompare({ tours }: { tours: Tour[] }) {
  const t = useTranslations("tours");
  const locale = useLocale();
  const [guests, setGuests] = useState(MIN_GUESTS);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
        <p className="font-display text-2xl text-coach">{t("guestsQuestion")}</p>
        <GuestStepper value={guests} onChange={setGuests} />
      </div>

      <ul className="mt-9 grid gap-5 md:grid-cols-2 lg:grid-cols-4 lg:grid-rows-[repeat(5,auto)] lg:gap-y-0">
        {tours.map((tour) => {
          const tier = tourTierKey(tour.id);
          const name = t(`tiers.${tier}.name`);
          const sights = (t.raw(`tiers.${tier}.highlights`) as string[]).length;
          const count = Math.max(guests, tour.minGuests);
          return (
            <li
              key={tour.id}
              className="coachline coachline-green grid grid-cols-[6.5rem_1fr] content-start gap-x-4 bg-ticket p-6 lg:row-span-5 lg:grid-cols-1 lg:grid-rows-subgrid lg:p-7 lg:text-center"
            >
              <div className="plate row-span-4 aspect-[3/4] w-full self-start lg:row-span-1 lg:aspect-[4/3]">
              <Image
                src={PHOTO[tour.id].src}
                alt=""
                width={640}
                height={480}
                sizes="(max-width: 1024px) 200px, 300px"
                className="h-full w-full object-cover"
                style={{ objectPosition: PHOTO[tour.id].position }}
              />
              </div>
              <div className="lg:pt-5">
                <h3 className="font-display text-[2rem] leading-tight text-coach">{name}</h3>
                <p className="text-coach-ink/80">{t(`tiers.${tier}.duration`)}</p>
              </div>
              <ul className="mt-2 space-y-1 lg:mt-3 lg:space-y-1.5">
                <Fact>{t("sights", { count: sights })}</Fact>
                <Fact>{t(`tiers.${tier}.stops`)}</Fact>
                {tour.hotelPickup && <Fact>{t("pickup")}</Fact>}
                {tour.prosecco && <Fact>{t("prosecco")}</Fact>}
              </ul>
              <p className="mt-4 lg:mt-5 lg:border-t lg:border-brass-deep/60 lg:pt-5">
                <span className="font-display text-[2.6rem] leading-none text-coach">
                  {formatMoney(tour.pricePerPerson * 100, locale)}
                </span>{" "}
                <span className="text-coach-ink/80">{t("perPerson")}</span>
                <span className="block tabular-nums text-coach-ink/80">
                  {t("forGroup", {
                    total: formatMoney(tour.pricePerPerson * 100 * count, locale),
                    count,
                  })}
                </span>
              </p>
              <Link href={`/book?tour=${tour.id}&guests=${count}`} className="btn-quiet relative z-[1] mt-4 lg:self-start">
                {t("bookTour", { tour: name })}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Fact({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2 leading-snug lg:block">
      <Tick className="text-brass-deep lg:hidden" />
      <span>{children}</span>
    </li>
  );
}

export function Tick({ className = "text-brass-deep" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={`mt-[0.2em] h-4 w-4 shrink-0 ${className}`} fill="none" aria-hidden>
      <path d="M4 10.5l4 4 8-9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
