/**
 * Shared by the two root layouts (app/[locale] and app/admin).
 *
 * Fonts are self-hosted from the @fontsource packages instead of next/font/google.
 * next/font/google downloads the fonts from Google at build time, and when Google
 * throttles a build server the build fails ("Cannot read properties of null
 * (reading '1')" on Netlify). These files come from npm with the rest of the
 * dependencies, so a build no longer depends on fonts.googleapis.com.
 *
 * The CSS variables the Tailwind font stacks read (--font-display, --font-sans,
 * --font-arabic-*, --font-zh-*) are defined in app/globals.css. Browsers only
 * download a face when text on the page needs it, so the Arabic and Chinese
 * faces cost nothing on other locales.
 */

// Latin display + body: every subset, each face with its unicode-range.
import "@fontsource/cormorant-garamond/400.css";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/cormorant-garamond/700.css";
import "@fontsource/source-sans-3/400.css";
import "@fontsource/source-sans-3/500.css";
import "@fontsource/source-sans-3/600.css";
import "@fontsource/source-sans-3/700.css";

// Arabic (ar locale).
import "@fontsource/noto-naskh-arabic/arabic-400.css";
import "@fontsource/noto-naskh-arabic/arabic-500.css";
import "@fontsource/noto-naskh-arabic/arabic-600.css";
import "@fontsource/noto-naskh-arabic/arabic-700.css";
import "@fontsource/noto-sans-arabic/arabic-400.css";
import "@fontsource/noto-sans-arabic/arabic-500.css";
import "@fontsource/noto-sans-arabic/arabic-600.css";
import "@fontsource/noto-sans-arabic/arabic-700.css";

// Chinese (zh locale): Latin subset only, as before — Chinese glyphs come from
// the system CJK fonts listed in globals.css (the full CJK sets are ~80 MB each).
import "@fontsource/noto-serif-sc/latin-400.css";
import "@fontsource/noto-serif-sc/latin-500.css";
import "@fontsource/noto-serif-sc/latin-600.css";
import "@fontsource/noto-serif-sc/latin-700.css";
import "@fontsource/noto-sans-sc/latin-400.css";
import "@fontsource/noto-sans-sc/latin-500.css";
import "@fontsource/noto-sans-sc/latin-700.css";

/** Classes for <body>. The locale no longer changes them; kept for the layouts. */
export function bodyFontClasses(locale: string): string {
  void locale;
  return "font-sans antialiased";
}
