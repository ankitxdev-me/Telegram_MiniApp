import type { Config } from "tailwindcss";

export default {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        bg2: "var(--bg2)",
        card: "var(--card)",
        card2: "var(--card2)",
        card3: "var(--card3)",
        line: "var(--line)",
        line2: "var(--line2)",
        brand: {
          DEFAULT: "var(--g)",
          light: "#34f5a0",
          dark: "var(--g2)",
          deep: "var(--gd)",
          txt: "var(--gtxt)",
        },
        gold: {
          DEFAULT: "var(--gold)",
          dark: "var(--gold2)",
        },
        txt: "var(--text)",
        muted: "var(--muted)",
        muted2: "var(--muted2)",
        danger: "var(--danger)",
        warn: "var(--warn)",
        blue: "var(--blue)",
        christmas: {
          bg: "#0B0808",
          bgSecondary: "#140807",
          surface: "#21100F",
          surfaceRaised: "#2B100F",
          surfaceSoft: "#301714",
          red: "#D71920",
          redDark: "#9F1018",
          redLight: "#FF4545",
          green: "#00D884",
          greenDark: "#008F59",
          greenSoft: "#063B2A",
          gold: "#FFC247",
          goldDark: "#B87916",
          border: "#51201B",
          borderHighlight: "#71302A",
        },
      },
      fontFamily: {
        sans: [
          "'Plus Jakarta Sans'",
          "-apple-system",
          "BlinkMacSystemFont",
          "'Segoe UI'",
          "Roboto",
          "Helvetica",
          "Arial",
          "sans-serif",
        ],
      },
      boxShadow: {
        glow: "var(--glow)",
        button: "0 8px 22px rgba(25,230,140,.32), inset 0 1px 0 rgba(255,255,255,.4)",
        buttonSm: "0 4px 12px rgba(25,230,140,.28)",
        chip: "0 4px 14px rgba(25,230,140,.35)",
      },
      animation: {
        pageIn: "pageIn .24s ease-out",
        floaty: "floaty 4s ease-in-out infinite",
        pulseGold: "pulseGold 2.8s infinite",
        sheen: "sheen 1.05s linear infinite",
        fadeUp: "fadeUp .3s ease both",
        burst: "burst .55s cubic-bezier(.34,1.56,.64,1)",
      },
      keyframes: {
        pageIn: {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "none" },
        },
        floaty: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" },
        },
        pulseGold: {
          "0%, 100%": {
            boxShadow: "0 0 0 0 rgba(246,199,68,.55), 0 10px 24px rgba(0,0,0,.6)",
          },
          "50%": {
            boxShadow: "0 0 0 10px rgba(246,199,68,0), 0 10px 24px rgba(0,0,0,.6)",
          },
        },
        sheen: {
          "0%": { transform: "translateX(-160%)" },
          "100%": { transform: "translateX(160%)" },
        },
        fadeUp: {
          from: { opacity: "0", transform: "translateY(10px)" },
          to: { opacity: "1", transform: "none" },
        },
        burst: {
          "0%": { transform: "scale(1)" },
          "42%": { transform: "scale(1.18)" },
          "100%": { transform: "scale(1)" },
        },
      },
    },
  },
  plugins: [],
} satisfies Config;

