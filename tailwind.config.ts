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
        // White and pale green in the admin, old programme paper on the public
        // site. Both sets are in globals.css.
        paper: {
          DEFAULT: "rgb(var(--paper) / <alpha-value>)",
          soft: "rgb(var(--paper) / <alpha-value>)",
          warm: "rgb(var(--paper-warm) / <alpha-value>)",
          deep: "rgb(var(--paper-deep) / <alpha-value>)",
        },
        ticket: "#FCF8EC",
      },
      fontFamily: {
        // Jost and Source Sans in the admin, Old Standard and Source Serif in public.
        display: ["var(--font-display)", "var(--font-arabic)", "var(--font-zh)", "sans-serif"],
        sans: ["var(--font-sans)", "var(--font-arabic)", "var(--font-zh)", "ui-sans-serif", "sans-serif"],
      },
      fontSize: {
        hero: ["clamp(2.6rem, 5.3vw, 4.75rem)", { lineHeight: "1.04", letterSpacing: "-0.012em" }],
        title: ["clamp(2.1rem, 3.7vw, 3.25rem)", { lineHeight: "1.1", letterSpacing: "-0.008em" }],
        subtitle: ["clamp(1.4rem, 1.9vw, 1.7rem)", { lineHeight: "1.22", letterSpacing: "0" }],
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
