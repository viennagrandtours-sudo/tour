import type { ReactNode } from "react";

/** The car's twelve-spoke wheel between two brass lines, like the rule in the logo. */
export function WheelRule({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-4 text-brass-deep ${className}`} aria-hidden>
      <span className="h-px w-16 bg-current sm:w-28" />
      <Wheel className="h-9 w-9" />
      <span className="h-px w-16 bg-current sm:w-28" />
    </div>
  );
}

export function Wheel({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" stroke="currentColor" aria-hidden>
      <circle cx="24" cy="24" r="22" strokeWidth="1.6" />
      <circle cx="24" cy="24" r="17.4" strokeWidth="2.4" />
      <path strokeWidth="1.9" d="M28.60 24.00L40.20 24.00M27.98 26.30L38.03 32.10M26.30 27.98L32.10 38.03M24.00 28.60L24.00 40.20M21.70 27.98L15.90 38.03M20.02 26.30L9.97 32.10M19.40 24.00L7.80 24.00M20.02 21.70L9.97 15.90M21.70 20.02L15.90 9.97M24.00 19.40L24.00 7.80M26.30 20.02L32.10 9.97M27.98 21.70L38.03 15.90" />
      <circle cx="24" cy="24" r="4" strokeWidth="1.6" />
      <circle cx="24" cy="24" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

const RADIATOR =
  "M3 14C3 12.300 4 11.400 6.500 10.900C22 8.200 36 3 50 3C64 3 78 8.200 93.500 10.900C96 11.400 97 12.300 97 14V89C97 90.500 96 91.300 94 91.700C78 95 64 97 50 97C36 97 22 95 6 91.700C4 91.300 3 90.500 3 89Z";

/** A picture inside the brass radiator surround of the cars. */
export function RadiatorFrame({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <svg width="0" height="0" className="absolute" aria-hidden>
        <clipPath id="radiator" clipPathUnits="objectBoundingBox" >
          <path transform="scale(0.01)" d={RADIATOR} />
        </clipPath>
      </svg>
      <div className="absolute inset-0" style={{ clipPath: "url(#radiator)" }}>
        {children}
      </div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" fill="none" aria-hidden>
        <defs>
          <linearGradient id="brass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#F6DC9A" />
            <stop offset="0.3" stopColor="#D09B36" />
            <stop offset="0.5" stopColor="#F1D084" />
            <stop offset="0.72" stopColor="#B07F27" />
            <stop offset="1" stopColor="#E6BC62" />
          </linearGradient>
        </defs>
        {[
          ["#6E4D12", 17],
          ["url(#brass)", 14],
          ["#6E4D12", 5],
          ["#F6DC9A", 2.5],
        ].map(([stroke, width]) => (
          <path key={width} d={RADIATOR} stroke={stroke as string} strokeWidth={width} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
    </div>
  );
}
