import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        tamil: ["var(--font-noto-tamil)", "var(--font-geist-sans)", "sans-serif"],
      },
      colors: {
        surface: {
          DEFAULT: "rgb(9 15 26 / <alpha-value>)",
          raised: "rgb(16 25 40 / <alpha-value>)",
        },
      },
      keyframes: {
        "gate-pulse": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.35" },
        },
      },
      animation: {
        "gate-pulse": "gate-pulse 1.8s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
