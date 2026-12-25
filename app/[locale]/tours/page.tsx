import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { localeAlternates } from "@/i18n/seo";
import PageTitle from "@/components/PageTitle";
import PhotoSlot from "@/components/PhotoSlot";
import StickyBook from "@/components/StickyBook";
import TourCompare from "@/components/TourCompare";
import { formatMoney } from "@/lib/format-date";
import { getSitePhotos } from "@/lib/photos";
import { getActiveTours } from "@/lib/tour-settings";
import { tourTierKey } from "@/lib/tours";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("toursTitle"),
    description: t("toursDescription"),
    openGraph: {
      title: t("toursTitle"),
      description: t("toursDescription"),
      locale,
    },
    alternates: localeAlternates(locale, "/tours"),
  };
}

export default async function ToursPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, tours, photos] = await Promise.all([
    getTranslations("tours"),
    getActiveTours(),
    getSitePhotos(locale),
  ]);
  const map = photos.bySlot["tours-map"];

  // Each tour contains the one before it, so only list what it adds.
  const routes = tours.map((tour, i) => {
    const tier = tourTierKey(tour.id);
    const sights = t.raw(`tiers.${tier}.highlights`) as string[];
    const previous = i > 0 ? tours[i - 1] : null;
    const before = new Set(
      previous ? (t.raw(`tiers.${tourTierKey(previous.id)}.highlights`) as string[]) : [],
    );
    return {
      id: tour.id,
      name: t(`tiers.${tier}.name`),
      duration: t(`tiers.${tier}.duration`),
      added: sights.filter((s) => !before.has(s)),
      previousName: previous && t(`tiers.${tourTierKey(previous.id)}.name`),
    };
  });

  return (
    <>
      <PageTitle title={t("pageTitle")} intro={t("pageIntro")} />
      <div id="compare" className="shell pb-16 sm:pb-24">
        <TourCompare tours={tours} />
      </div>

      <section id="sights" className="scroll-mt-20 bg-paper-warm">
        <div className="shell py-16 sm:py-24">
          <h2 className="font-display text-title text-coach">{t("sightsTitle")}</h2>
          <p className="mt-3 max-w-2xl text-lg leading-relaxed">{t("flexible")}</p>

          {map?.src && (
            <PhotoSlot
              alt={map.alt ?? t("mapShotAlt")}
              src={map.src}
              sizes="(max-width: 1248px) 100vw, 1200px"
              className="mt-8 aspect-[16/9] w-full"
            />
          )}

          <div className="mt-10 space-y-10">
            {routes.map((route) => (
              <div key={route.id} id={route.id} className="grid scroll-mt-28 gap-x-10 gap-y-3 border-t border-brass-deep/60 pt-7 md:grid-cols-[13rem_1fr]">
                <div>
                  <h3 className="font-display text-[2rem] leading-tight text-coach">{route.name}</h3>
                  <p>{route.duration}</p>
                </div>
                <div>
                  {route.previousName && (
                    <p className="mb-2 font-semibold">
                      {route.added.length > 0
                        ? t("everythingIn", { tour: route.previousName })
                        : t("sameSights", { tour: route.previousName })}
                    </p>
                  )}
                  {route.added.length > 0 && (
                    <ul className="gap-x-8 sm:columns-2 lg:columns-3" lang={locale === "de" ? "de" : "en"}>
                      {route.added.map((sight) => (
                        <li key={sight} className="break-inside-avoid py-0.5">
                          {sight}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <StickyBook
        from={formatMoney(Math.min(...tours.map((x) => x.pricePerPerson)) * 100, locale)}
        after="compare"
      />
    </>
  );
}
