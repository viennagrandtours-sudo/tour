import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { localeAlternates } from "@/i18n/seo";
import PageTitle from "@/components/PageTitle";
import { Tick } from "@/components/TourCompare";
import PhotoSlot from "@/components/PhotoSlot";
import { Link } from "@/i18n/navigation";
import { getSitePhotos } from "@/lib/photos";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("aboutTitle"),
    description: t("aboutDescription"),
    alternates: localeAlternates(locale, "/about"),
  };
}

export default async function AboutPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("about");
  const nav = await getTranslations("nav");
  const valueKeys = ["care", "city", "honesty"] as const;
  const storyKeys = ["story1", "story2", "story3"] as const;
  const rawSpecs = t.raw("vehicleSpecs");
  const specs = (Array.isArray(rawSpecs) ? rawSpecs : []) as string[];

  const photos = await getSitePhotos(locale);
  const ownPortrait = photos.bySlot["about-founder"];
  const founder = ownPortrait?.src ? ownPortrait : photos.bySlot.v1;
  const vehicle = photos.bySlot["about-detail"];

  return (
    <>
      <PageTitle title={t("title")} intro={t("intro")} />

      <section className={`shell grid items-start gap-10 pb-16 sm:pb-24 lg:gap-16 ${founder?.src ? "lg:grid-cols-[1.2fr_1fr]" : ""}`}>
        <div>
          <h2 className="font-display text-title font-semibold text-coach">{t("storyTitle")}</h2>
          <div className="mt-5 max-w-prose space-y-4 text-lg leading-relaxed">
            {storyKeys.map((key) => (
              <p key={key}>{t(key)}</p>
            ))}
          </div>
          <Link href="/book" className="btn mt-8">
            {nav("bookCta")}
          </Link>
        </div>
        {founder?.src && (
          <PhotoSlot
            alt={founder.alt ?? t("founderShotAlt")}
            src={founder.src}
            sizes="(max-width: 1024px) 100vw, 45vw"
            className="aspect-[4/5] rounded-lg"
          />
        )}
      </section>

      <section className="bg-paper-warm">
        <div className={`shell grid items-center gap-10 py-16 sm:py-24 lg:gap-16 ${vehicle?.src ? "lg:grid-cols-[1fr_1.2fr]" : ""}`}>
          {vehicle?.src && (
            <PhotoSlot
              alt={vehicle.alt ?? t("vehicleShotAlt")}
              src={vehicle.src}
              sizes="(max-width: 1024px) 100vw, 45vw"
              className="aspect-[4/5] rounded-lg"
            />
          )}
          <div>
            <h2 className="font-display text-title font-semibold text-coach">{t("vehicleTitle")}</h2>
            <div className="mt-5 max-w-prose space-y-4 text-lg leading-relaxed">
              <p>{t("vehicle1")}</p>
              <p>{t("vehicle2")}</p>
            </div>
            <h3 className="mt-7 font-display text-subtitle font-semibold text-coach">{t("vehicleSpecsTitle")}</h3>
            <ul className="mt-3 space-y-1.5">
              {specs.map((spec) => (
                <li key={spec} className="flex gap-2.5">
                  <Tick />
                  {spec}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="shell py-16 sm:py-24">
        <h2 className="font-display text-title font-semibold text-coach">{t("valuesTitle")}</h2>
        <ul className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
          {valueKeys.map((key) => (
            <li key={key}>
              <h3 className="font-display text-subtitle font-semibold text-coach">{t(`values.${key}.title`)}</h3>
              <p className="mt-2 leading-relaxed">{t(`values.${key}.text`)}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
