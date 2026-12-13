import Image from "next/image";

type Props = {
  title: string;
  subtitle?: string;
  /** Optional photo behind the title. */
  imageSrc?: string;
  imageAlt?: string;
  /** CSS object-position for the strip (e.g. "center 40%"). */
  objectPosition?: string;
};

export default function PageHero({
  title,
  subtitle,
  imageSrc,
  imageAlt = "",
  objectPosition = "center 45%",
}: Props) {
  return (
    <div className="relative overflow-hidden bg-navy-deep pb-14 pt-12 text-cream sm:pb-16 sm:pt-14">
      {imageSrc ? (
        <div className="pointer-events-none absolute inset-0">
          <Image
            src={imageSrc}
            alt={imageAlt}
            fill
            priority
            sizes="100vw"
            className="object-cover opacity-45"
            style={{ objectPosition }}
          />
          {/* One wash so type stays readable over the still */}
          <div className="absolute inset-0 bg-gradient-to-t from-navy-ink via-navy-ink/70 to-navy-ink/40" />
        </div>
      ) : null}
      <div className="section-shell relative">
        <h1 className="font-display text-display-lg">{title}</h1>
        {subtitle && (
          <p className="mt-4 max-w-2xl font-sans text-base leading-relaxed text-cream/75 sm:text-lg">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
