import type { ReactNode } from "react";
import { card, cardPad } from "./styles";
import type { AdminBooking, DataSource, MessageStatus } from "@/lib/admin/types";
import { bookingState, type Tone } from "@/lib/admin/booking-state";

/** Presentational pieces shared by the admin screens. No interactivity here. */

export function PageHeading({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-coach">{title}</h1>
        {description ? (
          <p className="mt-1 max-w-2xl text-coach-ink/80">{description}</p>
        ) : null}
      </div>
      {action ? <div className="flex flex-wrap gap-2">{action}</div> : null}
    </header>
  );
}

export function Panel({
  title,
  hint,
  children,
  action,
}: {
  title?: string;
  hint?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className={card}>
      {title ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-coach/10 px-4 py-3 sm:px-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-coach">{title}</h2>
            {hint ? <p className="text-sm text-coach-ink/75">{hint}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      <div className={cardPad}>{children}</div>
    </section>
  );
}

const TONE: Record<Tone, string> = {
  good: "bg-emerald-100 text-emerald-900",
  wait: "bg-sky-100 text-sky-900",
  action: "bg-amber-200 text-amber-950",
  off: "bg-coach/10 text-coach-ink/80",
};

export function StateBadge({ booking }: { booking: AdminBooking }) {
  const { label, tone } = bookingState(booking);
  return (
    <span className={`inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-sm font-semibold ${TONE[tone]}`}>
      {label}
    </span>
  );
}

const MESSAGE_TONE: Record<MessageStatus, string> = {
  new: "bg-amber-200 text-amber-950",
  read: "bg-coach/10 text-coach-ink/80",
  handled: "bg-emerald-100 text-emerald-900",
};

export function MessageBadge({ status }: { status: MessageStatus }) {
  return (
    <span
      className={`inline-flex rounded-md px-2 py-0.5 text-sm font-semibold capitalize ${
        MESSAGE_TONE[status] ?? MESSAGE_TONE.new
      }`}
    >
      {status}
    </span>
  );
}

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "brass" | "muted" }) {
  const tones = {
    neutral: "bg-coach/10 text-coach-ink",
    brass: "bg-brass/30 text-coach-ink",
    muted: "bg-coach/5 text-coach-ink/80",
  };
  return (
    <span className={`inline-flex rounded-md px-2 py-0.5 text-sm font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}

/** Banner shown above data when it is demo-only or a query failed. */
export function DataNotice({ source, error }: { source: DataSource; error?: string | null }) {
  if (error) {
    return (
      <div
        role="alert"
        className="mb-4 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
      >
        <strong className="font-semibold">Something went wrong. </strong>
        {error}
      </div>
    );
  }

  if (source === "demo") {
    return (
      <div className="mb-4 rounded-xl border border-brass bg-brass/10 px-4 py-3 text-sm text-coach">
        <strong className="font-semibold">Demo data.</strong> The database is not connected, so
        these guests are made up and nothing you change is saved.
      </div>
    );
  }

  return null;
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-dashed border-coach/20 bg-paper-warm px-5 py-10 text-center">
      <p className="font-display text-lg text-coach">{title}</p>
      {hint ? <p className="mx-auto mt-1 max-w-md text-sm text-coach-ink/75">{hint}</p> : null}
    </div>
  );
}

export function SkeletonRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 animate-pulse rounded bg-coach/5" />
      ))}
    </div>
  );
}
