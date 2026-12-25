import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { localeAlternates } from "@/i18n/seo";
import BookingResult from "@/components/BookingResult";
import { getSiteSettings } from "@/lib/site-settings";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("bookTitle"),
    description: t("bookDescription"),
    robots: { index: false, follow: false },
    alternates: localeAlternates(locale, "/book/complete"),
  };
}

export default async function BookCompletePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const settings = await getSiteSettings();

  return (
    <div className="shell min-h-[60vh] py-14 sm:py-20">
      <Suspense>
        <BookingResult contactEmail={settings.contact_email} />
      </Suspense>
    </div>
  );
}
