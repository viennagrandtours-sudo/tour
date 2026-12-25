import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { localeAlternates } from "@/i18n/seo";
import PageTitle from "@/components/PageTitle";
import { getSiteSettings } from "@/lib/site-settings";
import { SITE, isFillIn } from "@/lib/tours";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    title: t("impressumTitle"),
    description: t("impressumDescription"),
    alternates: localeAlternates(locale, "/impressum"),
  };
}

export default async function ImpressumPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, settings] = await Promise.all([getTranslations("legal"), getSiteSettings()]);

  const label = (key: string) => t(`impressum.labels.${key}`);

  return (
    <>
      <PageTitle title={t("impressumTitle")} />
      <article className="shell space-y-9 pb-20 leading-relaxed">
        <p className="max-w-prose text-lg">{t("impressum.intro")}</p>

        <section>
          <h2 className="font-display text-subtitle font-semibold text-coach">{t("impressum.companyHeading")}</h2>
          <p className="mt-2 max-w-prose">
            {SITE.legal.companyName}
            <br />
            {label("legalForm")}: {SITE.legal.legalForm}
            <br />
            {SITE.address.street}
            <br />
            {SITE.address.city}
            <br />
            {SITE.address.country}
          </p>
        </section>

        <section>
          <h2 className="font-display text-subtitle font-semibold text-coach">{t("impressum.ownerHeading")}</h2>
          <p className="mt-2 max-w-prose">{SITE.legal.owner}</p>
        </section>

        <section>
          <h2 className="font-display text-subtitle font-semibold text-coach">{t("impressum.contactHeading")}</h2>
          <p className="mt-2 max-w-prose">
            {!isFillIn(settings.contact_phone) && (
              <>
                {label("phone")}: <span dir="ltr">{settings.contact_phone}</span>
                <br />
              </>
            )}
            {label("email")}: {settings.contact_email}
          </p>
        </section>

        <section>
          <h2 className="font-display text-subtitle font-semibold text-coach">{t("impressum.registerHeading")}</h2>
          <p className="mt-2 max-w-prose">
            {label("gisa")}: {SITE.legal.gisa}
            <br />
            {label("firmenbuch")}: {SITE.legal.firmenbuch}
            {!isFillIn(SITE.legal.court) && SITE.legal.court !== "—" && (
              <>
                <br />
                {label("court")}: {SITE.legal.court}
              </>
            )}
          </p>
        </section>

        <section>
          <h2 className="font-display text-subtitle font-semibold text-coach">{t("impressum.vatHeading")}</h2>
          <p className="mt-2 max-w-prose">
            {SITE.legal.vatExempt || !SITE.legal.uid || isFillIn(SITE.legal.uid)
              ? t("impressum.vatExemptBody")
              : `${label("uid")}: ${SITE.legal.uid}`}
          </p>
        </section>

        <section>
          <h2 className="font-display text-subtitle font-semibold text-coach">{t("impressum.chamberHeading")}</h2>
          <p className="mt-2 max-w-prose">{SITE.legal.chamber}</p>
        </section>

        <section>
          <h2 className="font-display text-subtitle font-semibold text-coach">{t("impressum.tradeHeading")}</h2>
          <p className="mt-2 max-w-prose">{t("impressum.tradeBody")}</p>
        </section>

        <section>
          <h2 className="font-display text-subtitle font-semibold text-coach">{t("impressum.authorityHeading")}</h2>
          <p className="mt-2 max-w-prose">{t("impressum.authorityBody", { district: SITE.legal.tradeAuthorityDistrict })}</p>
        </section>

        <section>
          <h2 className="font-display text-subtitle font-semibold text-coach">{t("impressum.purposeHeading")}</h2>
          <p className="mt-2 max-w-prose">{t("impressum.purposeBody")}</p>
        </section>

        <section>
          <h2 className="font-display text-subtitle font-semibold text-coach">{t("impressum.odrHeading")}</h2>
          <p className="mt-2 max-w-prose">
            {t("impressum.odrBody")}{" "}
            <a
              href="https://ec.europa.eu/consumers/odr"
              className="link"
              target="_blank"
              rel="noopener noreferrer"
            >
              ec.europa.eu/consumers/odr
            </a>
          </p>
        </section>

        <section>
          <h2 className="font-display text-subtitle font-semibold text-coach">{t("impressum.contentHeading")}</h2>
          <p className="mt-2 max-w-prose">{t("impressum.contentBody")}</p>
        </section>

        <section>
          <h2 className="font-display text-subtitle font-semibold text-coach">{t("impressum.copyrightHeading")}</h2>
          <p className="mt-2 max-w-prose">{t("impressum.copyrightBody")}</p>
        </section>

        <p className="max-w-prose border-t border-coach/20 pt-6 text-sm text-coach-ink/80">{t("lastUpdated")}</p>
      </article>
    </>
  );
}
