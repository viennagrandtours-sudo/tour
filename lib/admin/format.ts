import { viennaNow } from "@/lib/vienna-time";

const EUR = new Intl.NumberFormat("de-AT", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

const EUR_PRECISE = new Intl.NumberFormat("de-AT", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
});

export function formatEur(value: number, precise = false): string {
  return (precise ? EUR_PRECISE : EUR).format(value);
}

const DATE_LONG = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const DATE_SHORT = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
});

/** Parses a `YYYY-MM-DD` string as a local calendar day, not UTC midnight. */
export function parseDay(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return "—";
  return DATE_LONG.format(parseDay(dateStr));
}

export function formatDateShort(dateStr: string): string {
  if (!dateStr) return "—";
  return DATE_SHORT.format(parseDay(dateStr));
}

const STAMP = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Vienna",
});

/** Always Vienna time: the server runs on UTC. */
export function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  return !iso || Number.isNaN(d.getTime()) ? "—" : STAMP.format(d);
}

/** Today in Vienna as `YYYY-MM-DD`. */
export function todayIso(): string {
  return viennaNow().date;
}

export function addDaysIso(dateStr: string, days: number): string {
  const d = parseDay(dateStr);
  d.setDate(d.getDate() + days);
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60_000).toISOString().slice(0, 10);
}

export function relativeDay(dateStr: string): string {
  const diff = Math.round(
    (parseDay(dateStr).getTime() - parseDay(todayIso()).getTime()) / 86_400_000,
  );
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 0) return `In ${diff} days`;
  return `${Math.abs(diff)} days ago`;
}

export function toCsv(rows: Record<string, unknown>[], columns: string[]): string {
  const escape = (value: unknown) => {
    let s = value === null || value === undefined ? "" : String(value);
    // Guests type these fields; stop Excel from running one as a formula.
    if (typeof value === "string" && /^[=+\-@]/.test(s) && !/^\+[\d\s()/-]+$/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };

  const lines = [columns.join(",")];
  for (const row of rows) {
    lines.push(columns.map((c) => escape(row[c])).join(","));
  }
  return lines.join("\r\n");
}

const LANGUAGE = new Intl.DisplayNames(["en"], { type: "language" });

/** "German", not "Deutsch": the admin is in English. */
export function languageName(code: string): string {
  return LANGUAGE.of(code) ?? code;
}
