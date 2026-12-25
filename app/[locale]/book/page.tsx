import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { localeAlternates } from "@/i18n/seo";
import BookingForm from "@/components/BookingForm";
import { getSiteSettings } from "@/lib/site-settings";
import { getActiveTours } from "@/lib/tour-settings";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("bookTitle"),
    description: t("bookDescription"),
    openGraph: {
      title: t("bookTitle"),
      description: t("bookDescription"),
      locale,
    },
    alternates: localeAlternates(locale, "/book"),
  };
}

export default async function BookPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, tours, settings] = await Promise.all([
    getTranslations("booking"),
    getActiveTours(),
    getSiteSettings(),
  ]);

  return (
    <div className="shell pb-20 pt-8 sm:pt-12">
      <h1 className="sr-only">{t("title")}</h1>
      <Suspense>
        <BookingForm tours={tours} contactEmail={settings.contact_email} />
      </Suspense>
    </div>
  );
}
