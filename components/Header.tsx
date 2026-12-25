"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { SITE } from "@/lib/tours";
import BrandLogo from "./BrandLogo";
import LanguageSwitcher from "./LanguageSwitcher";

const LINKS = [
  { href: "/tours", key: "tours" },
  { href: "/gallery", key: "gallery" },
  { href: "/about", key: "about" },
  { href: "/faq", key: "faq" },
] as const;

export default function Header() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // The booking page has its own next step; a second gold button would only
  // send people back to where they already are.
  const booking = pathname.startsWith("/book");

  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-coach/15 bg-white">
      <div className="shell flex h-16 items-center justify-between gap-4 lg:h-20">
        <Link href="/" className="shrink-0" aria-label={SITE.name}>
          <BrandLogo size="sm" priority />
        </Link>

        <nav className="hidden items-center gap-7 lg:flex" aria-label={t("mainNav")}>
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
              className="border-b-2 border-transparent py-1 font-semibold text-coach hover:border-brass aria-[current=page]:border-brass"
            >
              {t(link.key)}
            </Link>
          ))}
          <LanguageSwitcher />
          {!booking && (
            <Link href="/book" className="btn">
              {t("bookCta")}
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2 lg:hidden">
          {!booking && (
            <Link href="/book" className="btn min-h-11 px-4 py-2">
              {t("book")}
            </Link>
          )}
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-coach hover:bg-paper-warm"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={t("menu")}
            onClick={() => setOpen((v) => !v)}
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden>
              <path
                d={open ? "M5 5l14 14M19 5L5 19" : "M3 7h18M3 12h18M3 17h18"}
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <nav
          id="mobile-nav"
          className="shell max-h-[calc(100svh-4rem)] overflow-y-auto border-t border-coach/15 bg-white pb-6 pt-2 lg:hidden"
          aria-label={t("mobileNav")}
        >
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
              className="block border-b border-coach/15 py-3.5 font-display text-xl font-semibold text-coach aria-[current=page]:text-brass-ink"
            >
              {t(link.key)}
            </Link>
          ))}
          <LanguageSwitcher className="mt-5" />
        </nav>
      )}
    </header>
  );
}
