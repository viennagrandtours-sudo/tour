import Image from "next/image";

type Props = {
  alt: string;
  /** Empty slots (nothing uploaded, no default) render nothing on the public site. */
  src?: string;
  sizes?: string;
  className?: string;
};

export default function PhotoSlot({ alt, src, sizes = "(max-width: 1024px) 100vw, 50vw", className = "" }: Props) {
  if (!src) return null;
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <Image src={src} alt={alt} fill sizes={sizes} className="object-cover" />
    </div>
  );
}
