/** Class names shared by the admin screens. Denser than the public site, same colours. */

export const card = "rounded-xl border border-coach/15 bg-white";
export const cardPad = "p-4 sm:p-5";

export const label = "mb-1 block text-sm font-semibold text-coach-ink";

export const input =
  "w-full rounded-lg border border-coach/30 bg-white px-3 py-2.5 text-base text-coach-ink outline-none placeholder:text-coach/45 hover:border-coach/60 focus:border-coach focus:shadow-focus disabled:cursor-not-allowed disabled:bg-paper-warm sm:text-sm";

export const select = input;

export const textarea = `${input} min-h-[80px] resize-y leading-relaxed`;

export const btnBase =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10";

export const btnPrimary = `${btnBase} bg-coach text-white hover:bg-coach-soft`;
export const btnGold = `${btnBase} bg-brass text-coach-ink hover:bg-brass-light`;
export const btnGhost = `${btnBase} border border-coach/30 bg-white text-coach hover:border-coach hover:bg-paper-warm`;
export const btnDanger = `${btnBase} border border-red-700/50 bg-white text-red-800 hover:border-red-700 hover:bg-red-50`;

export const btnTiny =
  "inline-flex min-h-9 items-center justify-center gap-1 rounded-md border border-coach/30 bg-white px-2.5 py-1 text-sm font-semibold text-coach transition-colors hover:border-coach hover:bg-paper-warm disabled:cursor-not-allowed disabled:opacity-50";

export const kicker = "text-sm font-semibold text-coach-ink/75";
