"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/** Phone-only bar that keeps "Book" in reach once the hero has scrolled away. */
export default function StickyBook({ from, after }: { from: string; after: string }) {
  const t = useTranslations("home");
  const nav = useTranslations("nav");
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const target = document.getElementById(after);
    if (!target) return;
    const seen = new IntersectionObserver(([entry]) => {
      setShown(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    seen.observe(target);
    return () => seen.disconnect();
  }, [after]);

  if (!shown) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t border-coach/15 bg-white px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
      <p className="font-semibold leading-tight">{t("fromPrice", { price: from })}</p>
      <Link href="/book" className="btn shrink-0">
        {nav("bookCta")}
      </Link>
    </div>
  );
}
