import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Sampled from photos of the green car: its paint, its lamps and wheels.
        coach: {
          DEFAULT: "#0E3B36",
          soft: "#1A5A52",
          deep: "#0A2C29",
          ink: "#071E1C",
        },
        brass: {
          DEFAULT: "#D9A63F",
          light: "#EBC26B",
          deep: "#B07F27",
          // For text on white: 6:1. The lighter brasses are for fills and lines.
          ink: "#7A5718",
        },
        paper: {
          DEFAULT: "#FFFFFF",
          soft: "#FFFFFF",
          warm: "#EEF4F2",
          deep: "#D5E2DE",
        },
      },
      fontFamily: {
        // Jost echoes the "GRAND TOURS" lettering in the logo.
        display: ["var(--font-display)", "var(--font-arabic)", "var(--font-zh)", "sans-serif"],
        sans: ["var(--font-sans)", "var(--font-arabic)", "var(--font-zh)", "ui-sans-serif", "sans-serif"],
      },
      fontSize: {
        hero: ["clamp(2.35rem, 5.2vw, 4.5rem)", { lineHeight: "1.04", letterSpacing: "-0.02em" }],
        title: ["clamp(1.85rem, 3.3vw, 2.9rem)", { lineHeight: "1.1", letterSpacing: "-0.015em" }],
        subtitle: ["clamp(1.3rem, 1.8vw, 1.55rem)", { lineHeight: "1.25", letterSpacing: "-0.005em" }],
      },
      boxShadow: {
        focus: "0 0 0 3px rgba(217,166,63,0.45)",
        lift: "0 20px 50px -20px rgba(7,30,28,0.45)",
      },
    },
  },
  plugins: [],
};
export default config;
