import { SITE } from "@/lib/tours";

/** The logo's lettering for dark backgrounds, where the drawn logo would vanish. */
export default function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex flex-col items-center font-display uppercase leading-none ${className}`}>
      <span className="ps-[0.22em] text-[2.5rem] tracking-[0.22em] text-paper">{SITE.wordmark.top}</span>
      <span className="mt-2.5 flex items-center gap-3 text-brass-light">
        <span className="h-px w-6 bg-current" aria-hidden />
        <span className="ps-[0.2em] text-sm tracking-[0.2em]">{SITE.wordmark.bottom}</span>
        <span className="h-px w-6 bg-current" aria-hidden />
      </span>
    </span>
  );
}
