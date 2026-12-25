import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations("notFound");

  return (
    <div className="shell flex min-h-[60vh] flex-col items-start justify-center py-20">
      <h1 className="max-w-2xl font-display text-hero font-semibold text-coach">{t("title")}</h1>
      <p className="mt-4 max-w-prose text-lg leading-relaxed">{t("body")}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/book" className="btn">
          {t("book")}
        </Link>
        <Link href="/" className="btn-quiet">
          {t("home")}
        </Link>
      </div>
    </div>
  );
}
