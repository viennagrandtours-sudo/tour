/** Heading for every page except the homepage. */
export default function PageTitle({ title, intro }: { title: string; intro?: string }) {
  return (
    <header className="shell pb-10 pt-12 sm:pt-16">
      <h1 className="max-w-3xl font-display text-hero font-semibold text-coach">{title}</h1>
      {intro && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-coach-ink/85">{intro}</p>}
    </header>
  );
}
