"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Badges = Partial<Record<string, number>>;

const DAILY = [
  { href: "/admin", label: "Today" },
  { href: "/admin/calendar", label: "Calendar" },
  { href: "/admin/bookings", label: "Bookings" },
  { href: "/admin/messages", label: "Messages" },
];

const WEBSITE = [
  { href: "/admin/tours", label: "Tours and prices" },
  { href: "/admin/testimonials", label: "Reviews" },
  { href: "/admin/photos", label: "Photos" },
  { href: "/admin/settings", label: "Settings" },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
}

function Badge({ count }: { count?: number }) {
  if (!count) return null;
  return (
    <span className="ms-2 inline-flex min-w-6 justify-center rounded-md bg-brass px-1.5 text-sm font-semibold text-coach-ink">
      {count}
      <span className="sr-only"> waiting</span>
    </span>
  );
}

export function AdminSidebarNav({ badges }: { badges: Badges }) {
  const pathname = usePathname();
  const item = (link: { href: string; label: string }) => (
    <Link
      key={link.href}
      href={link.href}
      aria-current={isActive(pathname, link.href) ? "page" : undefined}
      className="flex items-center justify-between rounded-lg px-3 py-2.5 font-semibold text-white/85 hover:bg-white/10 hover:text-white aria-[current=page]:bg-white aria-[current=page]:text-coach-ink"
    >
      {link.label}
      <Badge count={badges[link.href]} />
    </Link>
  );

  return (
    <nav aria-label="Admin" className="space-y-1">
      {DAILY.map(item)}
      <p className="px-3 pb-1 pt-6 text-sm text-white/70">Website</p>
      {WEBSITE.map(item)}
    </nav>
  );
}

/** Phones: the daily screens as tabs in reach of the thumb, the rest behind "More". */
export function AdminBottomNav({ badges }: { badges: Badges }) {
  const pathname = usePathname();
  const tab =
    "relative flex min-h-14 flex-1 items-center justify-center text-sm font-semibold text-coach-ink/75 aria-[current=page]:text-coach aria-[current=page]:shadow-[inset_0_3px_0_#D9A63F]";
  const inMore = WEBSITE.some((l) => isActive(pathname, l.href));

  return (
    <nav
      aria-label="Admin"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-coach/20 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {DAILY.map((link) => (
        <Link key={link.href} href={link.href} aria-current={isActive(pathname, link.href) ? "page" : undefined} className={tab}>
          {link.label}
          {badges[link.href] ? (
            <span className="absolute end-2 top-2 h-2.5 w-2.5 rounded-full bg-brass" aria-label={`${badges[link.href]} waiting`} />
          ) : null}
        </Link>
      ))}
      <details key={pathname} className="group flex-1">
        <summary className={`${tab} cursor-pointer list-none [&::-webkit-details-marker]:hidden`} aria-current={inMore ? "page" : undefined}>
          More
        </summary>
        <div className="absolute bottom-full end-2 mb-2 w-52 rounded-xl border border-coach/20 bg-white py-2 shadow-lift">
          {WEBSITE.map((link) => (
            <Link key={link.href} href={link.href} className="block px-4 py-3 font-semibold text-coach hover:bg-paper-warm">
              {link.label}
                </Link>
          ))}
        </div>
      </details>
    </nav>
  );
}
