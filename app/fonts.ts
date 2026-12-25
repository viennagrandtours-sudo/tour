/**
 * Shared by the two root layouts (app/[locale] and app/admin).
 *
 * Fonts are self-hosted from the @fontsource packages instead of
 * next/font/google, which downloads them at build time and fails the build when
 * Google throttles the build server. Browsers only fetch a face when text on
 * the page needs it, so the Arabic files cost nothing on other locales.
 *
 * Chinese uses the system fonts listed in globals.css; the full sets are ~80 MB.
 */
import "@fontsource/jost/500.css";
import "@fontsource/jost/600.css";
import "@fontsource/source-sans-3/400.css";
import "@fontsource/source-sans-3/500.css";
import "@fontsource/source-sans-3/600.css";
import "@fontsource/old-standard-tt/400.css";
import "@fontsource/old-standard-tt/700.css";
import "@fontsource/source-serif-4/400.css";
import "@fontsource/source-serif-4/600.css";
import "@fontsource/amiri/arabic-400.css";
import "@fontsource/amiri/arabic-700.css";
import "@fontsource/noto-sans-arabic/arabic-400.css";
import "@fontsource/noto-sans-arabic/arabic-500.css";
import "@fontsource/noto-sans-arabic/arabic-600.css";

export const bodyFont = "font-sans antialiased";
