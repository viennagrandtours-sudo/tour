import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { localeAlternates } from "@/i18n/seo";
import TourCard from "@/components/TourCard";
import TestimonialCarousel from "@/components/TestimonialCarousel";
import PhotoSlot from "@/components/PhotoSlot";
import { getActiveTours } from "@/lib/tour-settings";
import { getSitePhotos, slotPhoto } from "@/lib/photos";
import { getSupabaseServer, type Testimonial } from "@/lib/supabase";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });

  // Social preview image, once the owner has uploaded one in /admin/photos.
  const photos = await getSitePhotos(locale);
  const social = slotPhoto(photos, "og-social");
  const images = social?.uploaded && social.src ? [{ url: social.src }] : undefined;

  return {
    title: t("homeTitle"),
    description: t("homeDescription"),
    openGraph: {
      title: t("homeTitle"),
      description: t("homeDescription"),
      locale,
      type: "website",
      siteName: t("siteName"),
      ...(images ? { images } : {}),
    },
    alternates: localeAlternates(locale),
  };
}

async function getTestimonials(locale: string): Promise<Testimonial[] | null> {
  const supabase = getSupabaseServer();
  if (!supabase) return null;

  const { data } = await supabase
    .from("testimonials")
    .select("*")
    .eq("published", true)
    .eq("locale", locale)
    .order("created_at", { ascending: false })
    .limit(8);

  return data as Testimonial[] | null;
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("hero");
  const trust = await getTranslations("trust");
  const tours = await getTranslations("tours");
  const why = await getTranslations("why");
  const gallery = await getTranslations("gallery");
  const testimonials = await getTranslations("testimonials");
  const remoteTestimonials = await getTestimonials(locale);
  const tourTiers = await getActiveTours();
  const photos = await getSitePhotos(locale);

  // Hero photo: the dedicated hero upload, or the Ringstrasse shot (v1) while
  // that slot is empty. Wording stays the finalised copy unless the owner has
  // written their own alt text or caption in /admin/photos.
  const hero = slotPhoto(photos, "hero");

  const whyKeys = ["personal", "vintage", "languages", "pace"] as const;
  const teaserKeys = [
    { key: "v1" as const, variant: "vehicle" as const },
    { key: "c1" as const, variant: "city" as const },
    { key: "c7" as const, variant: "city" as const },
    { key: "c9" as const, variant: "city" as const },
    { key: "c10" as const, variant: "city" as const },
    { key: "v8" as const, variant: "vehicle" as const },
  ];
  const teaserPhotos = teaserKeys.filter(({ key }) => Boolean(photos.bySlot[key]?.src));
  const hasRealTestimonials = Boolean(remoteTestimonials?.length);

  return (
    <>
      {/* Hero: the photo carries it; one headline, one line of copy, two actions. */}
      <section className="relative min-h-[88svh] overflow-hidden bg-navy-ink text-cream">
        {hero?.src ? (
          <div className="absolute inset-0">
            <PhotoSlot
              title={t("shotTitle")}
              hint={hero.caption ?? t("shotHint")}
              alt={hero.alt ?? t("imageAlt")}
              variant="vehicle"
              mode="media"
              src={hero.src}
              sizes="100vw"
              priority
              quality={90}
              className="h-full min-h-[88svh] w-full"
              // Car sits mid-lower in the Graben three-quarter; bias cover crop to the grille/body.
              objectPosition="center 58%"
            />
          </div>
        ) : (
          <div className="absolute inset-0 bg-navy-deep" aria-hidden />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-navy-ink/85 via-navy-ink/30 to-transparent" />

        <div className="section-shell relative flex min-h-[calc(88svh-4.5rem)] flex-col justify-end pb-14 pt-10 sm:pb-20">
          <h1 className="max-w-2xl font-display text-display-lg font-medium text-cream text-balance">
            {t("headline")}
          </h1>
          <p className="mt-5 max-w-lg font-sans text-base leading-relaxed text-cream/80 sm:text-lg">
            {t("subline")}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/book" className="btn-primary">
              {t("cta")}
            </Link>
            <Link href="/tours" className="btn-secondary">
              {t("secondaryCta")}
            </Link>
          </div>
        </div>
      </section>

      {/* Facts about the service, as one plain line */}
      <section className="border-b border-navy/10 bg-cream-soft">
        <ul className="section-shell flex flex-wrap gap-x-8 gap-y-2 py-5 font-sans text-sm text-navy/75">
          {[
            `${trust("statValue")} ${trust("statUnit")}`,
            trust("item1"),
            trust("item2"),
            trust("item3"),
          ].map((label) => (
            <li key={label}>{label}</li>
          ))}
        </ul>
      </section>

      {/* Tours: a list to compare, not a row of pricing cards */}
      <section className="py-20 sm:py-28">
        <div className="section-shell">
          <div className="max-w-xl">
            <h2 className="font-display text-display-lg text-navy">{tours("sectionTitle")}</h2>
            <p className="mt-4 font-sans text-base leading-relaxed text-navy/75">
              {tours("sectionSub")}
            </p>
            <p className="mt-3 font-sans text-sm text-navy/65">{tours("payOnArrival")}</p>
            <Link
              href="/tours"
              className="mt-6 inline-block font-sans text-sm font-semibold text-navy underline decoration-gold decoration-2 underline-offset-4 transition hover:text-navy-soft"
            >
              {tours("viewAll")}
            </Link>
          </div>
          <ul className="mt-10 border-t border-navy/15">
            {tourTiers.map((tour) => (
              <li key={tour.id}>
                <TourCard tourId={tour.id} price={tour.pricePerPerson} minGuests={tour.minGuests} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Testimonials — only when real guest reviews exist */}
      {hasRealTestimonials && (
        <section className="border-t border-navy/10 bg-cream-warm/60 py-20 sm:py-24">
          <div className="section-shell">
            <h2 className="font-display text-display-lg text-navy">{testimonials("title")}</h2>
            <p className="mt-3 font-sans text-navy/70">{testimonials("sub")}</p>
            <div className="mt-12">
              <TestimonialCarousel remote={remoteTestimonials} />
            </div>
          </div>
        </section>
      )}

      {/* Why ride with us */}
      <section className="bg-navy text-cream">
        <div className="section-shell py-20 sm:py-24">
          <h2 className="max-w-xl font-display text-display-lg">{why("title")}</h2>
          <ul className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-2">
            {whyKeys.map((key) => (
              <li key={key} className="max-w-md">
                <h3 className="font-display text-2xl leading-snug text-gold-light">
                  {why(`items.${key}.title`)}
                </h3>
                <p className="mt-2 font-sans text-base leading-relaxed text-cream/75">
                  {why(`items.${key}.text`)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Gallery teaser — only real photos */}
      {teaserPhotos.length > 0 && (
        <section className="py-20 sm:py-28">
          <div className="section-shell">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-lg">
                <h2 className="font-display text-display-lg text-navy">
                  {gallery("teaserTitle")}
                </h2>
                <p className="mt-3 font-sans text-navy/70">{gallery("teaserSub")}</p>
              </div>
              <Link
                href="/gallery"
                className="shrink-0 font-sans text-sm font-semibold text-navy underline decoration-gold decoration-2 underline-offset-4 transition hover:text-navy-soft"
              >
                {gallery("viewAll")}
              </Link>
            </div>
            <div className="mt-10 grid grid-cols-2 gap-2 md:grid-cols-3">
              {teaserPhotos.map(({ key, variant }) => {
                const photo = photos.bySlot[key];
                return (
                  <PhotoSlot
                    key={key}
                    title={photo?.caption ?? gallery(`items.${key}.title`)}
                    alt={photo?.alt ?? gallery(`items.${key}.alt`)}
                    variant={variant}
                    src={photo?.src}
                    mode="media"
                    sizes="(max-width: 768px) 50vw, 33vw"
                    className="aspect-[4/3] w-full"
                  />
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Closing call to action */}
      {/* Runs into the footer (same colour), which sits below it with a hairline. */}
      <section className="-mb-28 bg-navy-deep text-cream">
        <div className="section-shell flex flex-col items-start gap-6 py-14 sm:flex-row sm:items-center sm:justify-between sm:py-16">
          <div className="max-w-xl">
            <h2 className="font-display text-display-md">{t("closingTitle")}</h2>
            <p className="mt-2 font-sans text-base text-cream/75">{t("closingSub")}</p>
          </div>
          <Link href="/book" className="btn-primary shrink-0">
            {t("cta")}
          </Link>
        </div>
      </section>
    </>
  );
}
