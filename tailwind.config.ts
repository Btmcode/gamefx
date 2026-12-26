import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        /* GameFX v3 — koyu premium fintech + altın marka rengi */
        bg: "#07090D",
        panel: "#0C1016",
        panel2: "#12161F",
        edge: "#1E2634",
        brand: "#E9B94B",
        brand2: "#5EA8FF",
        up: "#2EBD85",
        down: "#F6465D",
        muted: "#8B94A7",
      },
      fontFamily: {
        sans: ['"Inter Variable"', "Inter", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        panel: "0 10px 34px rgba(0,0,0,0.38)",
        glow: "0 0 0 1px rgba(233,185,75,0.18), 0 12px 40px rgba(233,185,75,0.08)",
      },
      keyframes: {
        pulse2: {
          "0%,100%": { opacity: "1" },
          "50%": { opacity: "0.35" },
        },
        marquee: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
        fadeUp: {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        pulse2: "pulse2 1.6s ease-in-out infinite",
        marquee: "marquee 42s linear infinite",
        fadeUp: "fadeUp .55s ease-out both",
      },
    },
  },
  plugins: [],
};

export default config;
