/** Regional tags where the plain language code would pick the wrong habits. */
const TAGS: Record<string, string> = { en: "en-GB", de: "de-AT", ar: "ar-u-nu-latn", zh: "zh-CN", pt: "pt-PT" };

export function intlTag(locale: string): string {
  return TAGS[locale] ?? locale;
}

/** `2026-12-05` → "Saturday, 5 December 2026" in the guest's language. */
export function formatTourDate(
  isoDay: string,
  locale: string,
  options: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long", year: "numeric" },
): string {
  const d = new Date(`${isoDay}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDay;
  return new Intl.DateTimeFormat(intlTag(locale), { ...options, timeZone: "UTC" }).format(d);
}

/** Whole euros without cents, everything else with two decimals. */
export function formatMoney(cents: number, locale: string): string {
  return new Intl.NumberFormat(intlTag(locale), {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}
