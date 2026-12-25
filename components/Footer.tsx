import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import LanguageSwitcher from "./LanguageSwitcher";
import Wordmark from "./Wordmark";
import { SITE, isFillIn } from "@/lib/tours";
import { getSiteSettings, mapsUrl, meetingPointText } from "@/lib/site-settings";

export default async function Footer() {
  const t = await getTranslations("footer");
  const nav = await getTranslations("nav");
  const year = new Date().getFullYear();
  // Business info from /admin/settings, falling back to the SITE defaults.
  const settings = await getSiteSettings();
  const place = meetingPointText(settings);
  // Contact details still bracketed are hidden rather than shown to guests.
  const showEmail = !isFillIn(settings.contact_email);
  const showPhone = !isFillIn(settings.contact_phone);
  const showGoogle = !isFillIn(settings.google_business_url.split("cid=")[1] ?? "");
  const showSocial = !isFillIn(settings.instagram_url.split(".com/")[1] ?? "");

  return (
    <footer className="bg-coach-deep text-paper">
      <div className="beading" aria-hidden />
      <div className="shell grid gap-12 py-16 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Link href="/" className="inline-block transition hover:opacity-90" aria-label={SITE.name}>
            {/* Image logo is dark-on-black and vanishes on the forest footer — use the light wordmark. */}
            <Wordmark />
          </Link>
          <div className="mt-6">
            <LanguageSwitcher tone="dark" />
          </div>
        </div>

        <div>
          <p className="font-display text-[1.35rem] text-brass-light">{t("quickLinks")}</p>
          <ul className="mt-3 space-y-1">
            {(
              [
                { href: "/tours", key: "tours" },
                { href: "/book", key: "book" },
                { href: "/about", key: "about" },
                { href: "/gallery", key: "gallery" },
                { href: "/faq", key: "faq" },
              ] as const
            ).map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-block py-1 hover:text-brass-light hover:underline"
                >
                  {nav(item.key)}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="font-display text-[1.35rem] text-brass-light">{t("legal")}</p>
          <ul className="mt-3 space-y-1">
            <li>
              <Link href="/impressum" className="inline-block py-1 hover:text-brass-light hover:underline">
                {t("impressum")}
              </Link>
            </li>
            <li>
              <Link href="/agb" className="inline-block py-1 hover:text-brass-light hover:underline">
                {t("agb")}
              </Link>
            </li>
            <li>
              <Link href="/datenschutz" className="inline-block py-1 hover:text-brass-light hover:underline">
                {t("datenschutz")}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="font-display text-[1.35rem] text-brass-light">{t("contact")}</p>
          <ul className="mt-3 space-y-1">
            {showEmail && (
              <li>
                <a
                  href={`mailto:${settings.contact_email}`}
                  className="inline-block py-1 hover:text-brass-light hover:underline"
                >
                  {settings.contact_email}
                </a>
              </li>
            )}
            {showPhone && (
              <li>
                <a
                  href={`tel:${settings.contact_phone.replace(/\s/g, "")}`}
                  className="inline-block py-1 hover:text-brass-light hover:underline"
                >
                  {settings.contact_phone}
                </a>
              </li>
            )}
            {place && (
              <li>
                <a
                  href={mapsUrl(place)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block py-1 hover:text-brass-light hover:underline"
                >
                  {t("meetingPoint")}: {place}
                </a>
              </li>
            )}
            {showGoogle && (
              <li>
                <a
                  href={settings.google_business_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block py-1 hover:text-brass-light hover:underline"
                >
                  {t("googleBusiness")}
                </a>
              </li>
            )}
          </ul>
          <div className={`mt-6 flex gap-5 ${showSocial ? "" : "hidden"}`}>
            <a
              href={settings.instagram_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-white/80 hover:text-brass-light"
              aria-label="Instagram"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M7 2h10a5 5 0 015 5v10a5 5 0 01-5 5H7a5 5 0 01-5-5V7a5 5 0 015-5zm5 5a5 5 0 100 10 5 5 0 000-10zm6.5-.9a1.1 1.1 0 100 2.2 1.1 1.1 0 000-2.2zM12 9a3 3 0 110 6 3 3 0 010-6z" />
              </svg>
            </a>
            <a
              href={settings.facebook_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-white/80 hover:text-brass-light"
              aria-label="Facebook"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M14 9h3V6h-3c-1.7 0-3 1.3-3 3v2H8v3h3v7h3v-7h3l1-3h-4V9c0-.6.4-1 1-1z" />
              </svg>
            </a>
          </div>
        </div>
      </div>

      <div className="shell max-lg:pb-20">
        <div className="flex flex-wrap justify-between gap-x-8 gap-y-1 border-t border-white/20 py-5 text-sm text-white/80">
        <p>{t("rights", { year })}</p>
        <p>
          {t.rich("madeBy", {
            name: (chunks) => (
              <a
                href="https://besaweb.studio"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-brass-light"
              >
                {chunks}
              </a>
            ),
          })}
        </p>
        </div>
      </div>
    </footer>
  );
}
