import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Brand primary: deep forest / British racing green (token kept as `navy` for existing classes)
        navy: {
          DEFAULT: "#1B3A2F",
          soft: "#2D5244",
          mist: "#3D6B58",
          deep: "#0E221C",
          ink: "#071512",
        },
        gold: {
          DEFAULT: "#C4A35A",
          light: "#D4BC7E",
          muted: "#A8894A",
          deep: "#8F7340",
          pale: "#E8D9B0",
          // Text-safe gold for captions/kickers on cream surfaces — `muted` only
          // clears ~3:1 there (fails WCAG 4.5:1 for small text); this clears ~6.4:1.
          ink: "#6B552C",
        },
        cream: {
          DEFAULT: "#F7F3EB",
          soft: "#FBF9F4",
          warm: "#EFE8D9",
          deep: "#E4D9C4",
          mist: "#FAF6EE",
        },
        ink: "#1A1A1A",
      },
      fontFamily: {
        display: [
          "var(--font-display)",
          "var(--font-arabic-display)",
          "var(--font-zh-display)",
          "Georgia",
          "serif",
        ],
        sans: [
          "var(--font-sans)",
          "var(--font-arabic-sans)",
          "var(--font-zh-sans)",
          "ui-sans-serif",
          "sans-serif",
        ],
      },
      letterSpacing: {
        brand: "0.04em",
        display: "0.01em",
        wideish: "0.08em",
        caption: "0.18em",
      },
      fontSize: {
        "display-xl": ["clamp(2.75rem, 6vw, 4.75rem)", { lineHeight: "1.05", letterSpacing: "-0.01em" }],
        "display-lg": ["clamp(2.25rem, 4.5vw, 3.5rem)", { lineHeight: "1.1" }],
        "display-md": ["clamp(1.75rem, 3vw, 2.5rem)", { lineHeight: "1.15" }],
      },
      boxShadow: {
        soft: "0 1px 0 rgba(27,58,47,0.06), 0 12px 40px -24px rgba(14,34,28,0.35)",
        lift: "0 18px 50px -28px rgba(14,34,28,0.4)",
        "inset-soft": "inset 0 1px 0 rgba(255,255,255,0.35)",
        focus: "0 0 0 3px rgba(196,163,90,0.35)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(18px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.85s cubic-bezier(0.22, 1, 0.36, 1) both",
        "fade-in": "fade-in 0.9s ease-out both",
      },
      transitionTimingFunction: {
        elegant: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};
export default config;
