import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { localeAlternates } from "@/i18n/seo";
import PageTitle from "@/components/PageTitle";

type Props = {
  params: Promise<{ locale: string }>;
};

type Section = { title: string; body: string };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("agbTitle"),
    description: t("agbDescription"),
    alternates: localeAlternates(locale, "/agb"),
  };
}

export default async function AgbPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("legal");

  const raw = t.raw("agb.sections");
  const sections = (Array.isArray(raw) ? raw : []) as Section[];

  return (
    <>
      <PageTitle title={t("agbTitle")} />
      <article className="shell space-y-9 pb-20 leading-relaxed">
        <p className="max-w-prose text-lg">{t("agb.intro")}</p>
        {sections.map((s) => (
          <section key={s.title}>
            <h2 className="font-display text-subtitle font-semibold text-coach">{s.title}</h2>
            <p className="mt-2 max-w-prose">{s.body}</p>
          </section>
        ))}
        <p className="max-w-prose border-t border-coach/20 pt-6 text-sm text-coach-ink/80">
          {t("lastUpdated")}
        </p>
      </article>
    </>
  );
}
