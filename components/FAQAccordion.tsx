export type FAQItem = { q: string; a: string };

/** Native <details>: works without JavaScript and is found by the browser's page search. */
export default function FAQAccordion({ items }: { items: FAQItem[] }) {
  return (
    <div className="border-t border-brass-deep/60">
      {items.map((item) => (
        <details key={item.q} className="group border-b border-brass-deep/60">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-4 font-display text-[1.35rem] leading-snug text-coach hover:text-coach-soft [&::-webkit-details-marker]:hidden">
            {item.q}
            <svg viewBox="0 0 20 20" className="mt-1.5 h-4 w-4 shrink-0 text-brass-deep transition-transform group-open:rotate-180" fill="none" aria-hidden>
              <path d="M3 7l7 7 7-7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </summary>
          <p className="max-w-prose pb-5 leading-relaxed text-coach-ink/90">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
