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
  "M1.500 14C1.500 12.300 2.300 11.500 4.500 11C21 7.500 36 2 50 2C64 2 79 7.500 95.500 11C97.700 11.500 98.500 12.300 98.500 14V93.500C98.500 95 97.600 95.700 95.500 95.900C80 97.300 64 98 50 98C36 98 20 97.300 4.500 95.900C2.400 95.700 1.500 95 1.500 93.500Z";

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
