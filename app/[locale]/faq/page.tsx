import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { localeAlternates } from "@/i18n/seo";
import ContactForm from "@/components/ContactForm";
import PageTitle from "@/components/PageTitle";
import { getSiteSettings } from "@/lib/site-settings";
import FAQAccordion, { type FAQItem } from "@/components/FAQAccordion";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("faqTitle"),
    description: t("faqDescription"),
    alternates: localeAlternates(locale, "/faq"),
  };
}

export default async function FAQPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, settings] = await Promise.all([getTranslations("faq"), getSiteSettings()]);
  const items = t.raw("items") as FAQItem[];

  return (
    <>
      <PageTitle title={t("title")} intro={t("sub")} />
      <div className="shell grid items-start gap-12 pb-20 lg:grid-cols-[1.5fr_1fr] lg:gap-16">
        <FAQAccordion items={items} />
        <div className="lg:sticky lg:top-28">
          <ContactForm contactEmail={settings.contact_email} />
        </div>
      </div>
    </>
  );
}
