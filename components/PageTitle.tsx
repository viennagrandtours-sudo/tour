import { WheelRule } from "./Ornament";

/** Heading for every page except the homepage: a band of the car's lacquer. */
export default function PageTitle({ title, intro }: { title: string; intro?: string }) {
  return (
    <header className="mb-12 sm:mb-16">
      <div className="lacquer">
        <div className="shell pb-11 pt-10 text-center sm:pb-14 sm:pt-14">
          <h1 className="mx-auto max-w-4xl hyphens-auto break-words font-display text-hero">{title}</h1>
          <WheelRule className="mt-5 !text-brass" />
          {intro && <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-paper/90">{intro}</p>}
        </div>
      </div>
      <div className="beading" aria-hidden />
    </header>
  );
}
