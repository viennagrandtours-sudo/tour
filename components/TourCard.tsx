import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { tourTierKey, type TourType } from "@/lib/tours";

type Props = {
  tourId: TourType;
  price: number;
  minGuests?: number;
};

/** One tour as a row in the homepage list: name and length, what you see, price, book. */
export default function TourCard({ tourId, price, minGuests = 3 }: Props) {
  const t = useTranslations("tours");
  const tier = tourTierKey(tourId);

  return (
    <article className="grid gap-x-8 gap-y-3 border-b border-navy/15 py-7 sm:grid-cols-[9rem_1fr_auto]">
      <div>
        <h3 className="font-display text-2xl text-navy">{t(`tiers.${tier}.name`)}</h3>
        <p className="mt-0.5 font-sans text-sm text-navy/65">{t(`tiers.${tier}.duration`)}</p>
      </div>
      <p className="max-w-md font-sans text-sm leading-relaxed text-navy/75">
        {t(`tiers.${tier}.description`)}
      </p>
      <div className="flex items-baseline justify-between gap-6 sm:flex-col sm:items-end sm:justify-start sm:gap-1 sm:text-end">
        <p className="font-sans text-navy">
          <span className="font-display text-3xl">€{price}</span>
          <span className="ms-1.5 text-sm text-navy/65">{t("perPerson")}</span>
        </p>
        <p className="hidden font-sans text-xs text-navy/60 sm:block">
          {t("minGuests", { count: minGuests })}
        </p>
        <Link
          href={`/book?tour=${tourId}`}
          className="font-sans text-sm font-semibold text-navy underline decoration-gold decoration-2 underline-offset-4 transition hover:text-navy-soft sm:mt-2"
        >
          {t("book")}
        </Link>
      </div>
    </article>
  );
}
