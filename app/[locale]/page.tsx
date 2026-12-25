import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Metadata } from "next";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { localeAlternates } from "@/i18n/seo";
import { RadiatorFrame, WheelRule } from "@/components/Ornament";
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
  const [tours, photos, settings, reviews, reviewsT, faq, nav, toursT, galleryT] = await Promise.all([
    getActiveTours(),
    getSitePhotos(locale),
    getSiteSettings(),
    getReviews(locale),
    getTranslations("testimonials"),
    getTranslations("faq"),
    getTranslations("nav"),
    getTranslations("tours"),
    getTranslations("gallery"),
  ]);

  const uploadedHero = photos.bySlot.hero?.uploaded ? photos.bySlot.hero : undefined;
  const heroSrc = uploadedHero?.src ?? photos.bySlot.v9?.src ?? "/gallery/vehicle-graben-night.jpg";
  const place = meetingPointText(settings);
  const questions = faq.raw("items") as FAQItem[];
  const from = formatMoney(Math.min(...tours.map((x) => x.pricePerPerson)) * 100, locale);

  return (
    <>
      <section>
        <div className="lacquer overflow-hidden">
          <div className="shell grid gap-x-10 lg:min-h-[min(calc(100svh-6.7rem),52rem)] lg:grid-cols-[1fr_1.06fr] lg:items-center">
            <RadiatorFrame className="mx-auto mt-6 aspect-[1.16] w-full max-w-lg lg:order-2 lg:mx-0 lg:my-10 lg:max-w-none xl:w-[calc(100%+2rem)] min-[1440px]:w-[calc(100%+5rem)]">
              <Image
                src={heroSrc}
                alt={uploadedHero?.alt ?? galleryT("items.v9.alt")}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 52vw"
                // Low enough that the whole car shows, from lamps to back seat.
                className={`object-cover ${uploadedHero ? "" : "object-[center_91%]"}`}
              />
            </RadiatorFrame>
            <div className="pb-10 pt-6 text-center lg:py-10 lg:text-start">
              <h1 className="font-display text-hero">{t("title")}</h1>
              <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-paper/90 sm:text-xl lg:mx-0">{t("sub")}</p>
              <div className="mt-7 text-start">
                <QuickBook tours={tours} />
              </div>
              <ul className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-1.5 lg:justify-start">
                {[t("assureCancel"), t("assurePrivate"), t("assureLanguages")].map((line) => (
                  <li key={line} className="flex gap-2">
                    <Tick className="text-brass" />
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
        <div className="beading" aria-hidden />
      </section>

      <section className="shell py-16 text-center sm:py-24">
        <h2 className="font-display text-title text-coach">{t("toursTitle")}</h2>
        <WheelRule className="mt-5" />
        <p className="mx-auto mb-9 mt-5 max-w-2xl text-lg leading-relaxed">{t("toursSub")}</p>
        <div className="text-start">
          <TourCompare tours={tours} />
        </div>
        <p className="mt-10">
          <Link href="/tours#sights" className="link">
            {toursT("seeSights")}
          </Link>
        </p>
      </section>

      <div className="beading" aria-hidden />
      <section className="lacquer">
        <div className="shell grid items-center gap-10 py-16 sm:py-24 lg:grid-cols-2 lg:gap-16">
          <div className="grid grid-cols-[1.55fr_1fr] gap-3">
            <Photo photo={{ src: photos.bySlot.l2?.src, alt: t("heroAlt") }} fallback="/gallery/landmark-hofburg.jpg" className="row-span-2" />
            <Photo photo={photos.bySlot.v6} fallback="/gallery/fleet-white.jpg" />
            <Photo photo={photos.bySlot.v7} fallback="/gallery/fleet-burgundy.jpg" />
          </div>
          <div>
            <h2 className="font-display text-title">{t("carTitle")}</h2>
            <p className="mt-5 max-w-prose text-lg leading-relaxed">{t("carBody")}</p>
            <p className="mt-4 max-w-prose leading-relaxed text-paper/85">{t("carColour")}</p>
          </div>
        </div>
      </section>
      <div className="beading" aria-hidden />

      <section className="shell py-16 sm:py-24">
        <h2 className="text-center font-display text-title text-coach">{t("howTitle")}</h2>
        <ol className="mt-10 grid gap-10 md:grid-cols-3 md:gap-12">
          {([1, 2, 3] as const).map((n) => (
            <li key={n} className="text-center">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-brass-deep font-display text-[2rem] leading-none text-coach shadow-[inset_0_0_0_3px_rgb(var(--paper)),inset_0_0_0_4px_#B07F27]">
                {n}
              </span>
              <div>
                <h3 className="mt-4 font-display text-subtitle text-coach">{t(`how${n}Title`)}</h3>
                <p className="mx-auto mt-2 max-w-sm leading-relaxed">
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
            <h2 className="font-display text-title text-coach">{reviewsT("title")}</h2>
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
          <h2 className="font-display text-title text-coach">{faq("title")}</h2>
          <Link href="/faq" className="link mt-4 inline-block">
            {t("faqAll")}
          </Link>
        </div>
        <FAQAccordion items={HOME_QUESTIONS.map((i) => questions[i]).filter(Boolean)} />
      </section>

      <div className="beading" aria-hidden />
      <section className="lacquer">
        <div className="shell py-14 sm:py-20">
          <div className="coachline px-8 py-14 text-center sm:px-14 sm:py-16">
            <h2 className="mx-auto max-w-2xl font-display text-title">{t("closingTitle")}</h2>
            <Link href="/book" className="btn relative z-[1] mt-7 px-9 text-lg">
              {nav("bookCta")}
            </Link>
          </div>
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
    <div className={`plate min-h-44 sm:min-h-60 ${className}`}>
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
