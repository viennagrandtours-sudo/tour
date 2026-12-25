import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Metadata } from "next";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { localeAlternates } from "@/i18n/seo";
import FAQAccordion, { type FAQItem } from "@/components/FAQAccordion";
import QuickBook from "@/components/QuickBook";
import StickyBook from "@/components/StickyBook";
import TourCompare, { Tick } from "@/components/TourCompare";
import { formatMoney } from "@/lib/format-date";
import { getSitePhotos, slotPhoto } from "@/lib/photos";
import { getSiteSettings, meetingPointText } from "@/lib/site-settings";
import { getSupabaseServer, type Testimonial } from "@/lib/supabase";
import { getActiveTours } from "@/lib/tour-settings";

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

/** Real, published reviews only: the seeded samples must never reach guests. */
async function getReviews(locale: string): Promise<Testimonial[]> {
  const supabase = getSupabaseServer();
  if (!supabase) return [];

  const { data } = await supabase
    .from("testimonials")
    .select("*")
    .eq("published", true)
    .eq("is_sample", false)
    .order("featured", { ascending: false })
    .order("sort_order", { ascending: true })
    .limit(24);

  const rows = (data ?? []) as Testimonial[];
  const own = rows.filter((r) => r.locale === locale);
  return (own.length ? own : rows.filter((r) => r.locale === "en")).slice(0, 3);
}

/** Rain, cancellation, group size, children: what people ask before paying. */
const HOME_QUESTIONS = [0, 2, 6, 9];

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("home");
  const [tours, photos, settings, reviews, reviewsT, faq, nav, toursT] = await Promise.all([
    getActiveTours(),
    getSitePhotos(locale),
    getSiteSettings(),
    getReviews(locale),
    getTranslations("testimonials"),
    getTranslations("faq"),
    getTranslations("nav"),
    getTranslations("tours"),
  ]);

  const uploadedHero = photos.bySlot.hero?.uploaded ? photos.bySlot.hero : undefined;
  const heroSrc = uploadedHero?.src ?? photos.bySlot.l2?.src ?? "/gallery/landmark-hofburg.jpg";
  const place = meetingPointText(settings);
  const questions = faq.raw("items") as FAQItem[];
  const from = formatMoney(Math.min(...tours.map((x) => x.pricePerPerson)) * 100, locale);

  return (
    <>
      <section className="relative">
        <div className="relative h-[34svh] min-h-60 lg:absolute lg:inset-y-0 lg:end-0 lg:h-auto lg:w-[41%]">
          <Image
            src={heroSrc}
            alt={uploadedHero?.alt ?? t("heroAlt")}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 41vw"
            className="object-cover object-[center_68%] lg:object-[center_70%]"
          />
        </div>
        <div className="shell lg:grid lg:min-h-[min(calc(100svh-5rem),54rem)] lg:grid-cols-[57%_1fr] lg:items-center">
          <div className="py-8 sm:py-12 lg:py-10 lg:pe-12">
            <h1 className="font-display text-hero font-semibold text-coach">{t("title")}</h1>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-coach-ink/90 sm:text-xl">{t("sub")}</p>
            <div className="mt-7">
              <QuickBook tours={tours} />
            </div>
            <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-1.5">
              {[t("assureCancel"), t("assurePrivate"), t("assureLanguages")].map((line) => (
                <li key={line} className="flex gap-2">
                  <Tick />
                  {line}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="shell py-16 sm:py-24">
        <h2 className="font-display text-title font-semibold text-coach">{t("toursTitle")}</h2>
        <p className="mb-8 mt-3 max-w-2xl text-lg leading-relaxed">{t("toursSub")}</p>
        <TourCompare tours={tours} />
        <p className="mt-10">
          <Link href="/tours#sights" className="link">
            {toursT("seeSights")}
          </Link>
        </p>
      </section>

      <section className="bg-paper-warm">
        <div className="shell grid items-center gap-10 py-16 sm:py-24 lg:grid-cols-2 lg:gap-16">
          <div className="grid grid-cols-[1.55fr_1fr] gap-3">
            <Photo photo={photos.bySlot.v9} fallback="/gallery/vehicle-graben-night.jpg" className="row-span-2" />
            <Photo photo={photos.bySlot.v6} fallback="/gallery/fleet-white.jpg" />
            <Photo photo={photos.bySlot.v7} fallback="/gallery/fleet-burgundy.jpg" />
          </div>
          <div>
            <h2 className="font-display text-title font-semibold text-coach">{t("carTitle")}</h2>
            <p className="mt-4 max-w-prose text-lg leading-relaxed">{t("carBody")}</p>
            <p className="mt-4 max-w-prose leading-relaxed text-coach-ink/85">{t("carColour")}</p>
          </div>
        </div>
      </section>

      <section className="shell py-16 sm:py-24">
        <h2 className="font-display text-title font-semibold text-coach">{t("howTitle")}</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
          {([1, 2, 3] as const).map((n) => (
            <li key={n} className="flex gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brass font-display text-xl font-semibold text-coach-ink">
                {n}
              </span>
              <div>
                <h3 className="font-display text-subtitle font-semibold text-coach">{t(`how${n}Title`)}</h3>
                <p className="mt-1.5 leading-relaxed">
                  {n === 2 ? t("how2Text", { place }) : t(`how${n}Text`)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {reviews.length > 0 && (
        <section className="bg-paper-warm">
          <div className="shell py-16 sm:py-24">
            <h2 className="font-display text-title font-semibold text-coach">{reviewsT("title")}</h2>
            <ul className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
              {reviews.map((r) => (
                <li key={r.id}>
                  <figure>
                    <p className="text-lg tracking-widest text-brass-deep" role="img" aria-label={`${r.rating}/5`}>
                      {"★".repeat(r.rating)}
                    </p>
                    <blockquote className="mt-2 text-lg leading-relaxed">{r.quote}</blockquote>
                    <figcaption className="mt-3 font-semibold">{r.author_name}</figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="shell grid gap-8 pb-16 sm:pb-24 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <div>
          <h2 className="font-display text-title font-semibold text-coach">{faq("title")}</h2>
          <Link href="/faq" className="link mt-4 inline-block">
            {t("faqAll")}
          </Link>
        </div>
        <FAQAccordion items={HOME_QUESTIONS.map((i) => questions[i]).filter(Boolean)} />
      </section>

      <section className="bg-coach text-white">
        <div className="shell flex flex-col items-start gap-6 py-14 sm:py-16 lg:flex-row lg:items-center lg:justify-between">
          <h2 className="max-w-2xl font-display text-title font-semibold">{t("closingTitle")}</h2>
          <Link href="/book" className="btn shrink-0 px-8 text-lg">
            {nav("bookCta")}
          </Link>
        </div>
      </section>

      <StickyBook from={from} after="quick-book" />
    </>
  );
}

function Photo({
  photo,
  fallback,
  className = "",
}: {
  photo?: { src?: string; alt?: string };
  fallback: string;
  className?: string;
}) {
  return (
    <div className={`relative min-h-44 overflow-hidden rounded-lg sm:min-h-60 ${className}`}>
      <Image
        src={photo?.src ?? fallback}
        alt={photo?.alt ?? ""}
        fill
        sizes="(max-width: 1024px) 60vw, 380px"
        className="object-cover"
      />
    </div>
  );
}
