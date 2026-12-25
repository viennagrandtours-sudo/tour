/**
 * Tours leave on Vienna time, but the server runs on UTC and the guest's phone
 * on whatever they landed with. Every "today" and "already gone" goes through here.
 */

const PARTS = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Vienna",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function viennaNow(now: Date = new Date()): { date: string; minutes: number } {
  const p = Object.fromEntries(PARTS.formatToParts(now).map((x) => [x.type, x.value]));
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    minutes: Number(p.hour) * 60 + Number(p.minute),
  };
}

/** Online booking closes this long before departure, so the guide can get there. */
export const MIN_LEAD_MINUTES = 60;

export function isDepartureOpen(date: string, time: string, now: Date = new Date()): boolean {
  const today = viennaNow(now);
  if (date !== today.date) return date > today.date;
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m >= today.minutes + MIN_LEAD_MINUTES;
}

/** The instant a Vienna wall-clock time refers to, across summer and winter time. */
export function viennaInstant(date: string, time: string): Date {
  const asUtc = Date.parse(`${date}T${time}:00Z`);
  const shown = viennaNow(new Date(asUtc));
  const shownMs = Date.parse(`${shown.date}T00:00:00Z`) + shown.minutes * 60_000;
  return new Date(asUtc - (shownMs - asUtc));
}
