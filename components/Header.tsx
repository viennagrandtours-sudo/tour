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
    <header className="sticky top-0 z-40 bg-paper">
      <div className="shell flex h-[4.5rem] items-center justify-between gap-4 lg:grid lg:h-[6.25rem] lg:grid-cols-[1fr_auto_1fr]">
        <nav className="hidden items-center gap-7 text-lg lg:flex" aria-label={t("mainNav")}>
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
              className="border-b border-transparent py-1 text-coach-ink hover:border-brass-deep aria-[current=page]:border-brass-deep"
            >
              {t(link.key)}
            </Link>
          ))}
        </nav>

        <Link href="/" className="shrink-0" aria-label={SITE.name}>
          <BrandLogo size="sm" priority />
        </Link>

        <div className="hidden items-center justify-end gap-4 lg:flex">
          <LanguageSwitcher />
          {!booking && (
            <Link href="/book" className="btn">
              {t("bookCta")}
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          {!booking && (
            <Link href="/book" className="btn min-h-11 px-4 py-2">
              {t("book")}
            </Link>
          )}
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-[3px] text-coach hover:bg-paper-warm"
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
          className="shell max-h-[calc(100svh-5rem)] overflow-y-auto border-t border-coach/20 bg-paper pb-6 pt-2 lg:hidden"
          aria-label={t("mobileNav")}
        >
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
              className="block border-b border-coach/15 py-3.5 font-display text-2xl text-coach aria-[current=page]:text-brass-ink"
            >
              {t(link.key)}
            </Link>
          ))}
          <LanguageSwitcher className="mt-5" />
        </nav>
      )}
      <div className="beading" aria-hidden />
    </header>
  );
}
