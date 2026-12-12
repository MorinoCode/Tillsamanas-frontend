import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    // Provider-level UI (the onboarding overlay) also owns Tailwind classes.
    // Missing this tree silently left z-[70] and other utilities unstyled.
    "./context/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: "#F2F1E7",
          deep: "#E9E8DB",
        },
        surface: "#FBFAF4",
        raised: "#EFEEE2",
        ink: {
          DEFAULT: "#152420",
          soft: "#44534C",
          mute: "#5F6D65",
        },
        line: "rgba(21, 36, 32, 0.12)",
        brand: {
          DEFAULT: "#0E6B5E",
          deep: "#0A5148",
          soft: "#2E8F80",
          wash: "#E0ECE6",
        },
        saffron: {
          DEFAULT: "#C98A2B",
          light: "#E4BB69",
          ink: "#7C4F0C",
          wash: "#F6ECD5",
        },
        berry: {
          DEFAULT: "#A33A44",
          wash: "#F7E5E3",
        },
        lapis: "#2F5D8C",
        forest: "#276B43",
      },
      fontFamily: {
        sans: ["Vazirmatn", "system-ui", "sans-serif"],
        display: ["Vazirmatn", "system-ui", "sans-serif"],
      },
      boxShadow: {
        sm: "0 1px 2px rgba(21, 36, 32, 0.05)",
        DEFAULT: "0 1px 2px rgba(21, 36, 32, 0.06)",
        md: "0 6px 18px -12px rgba(21, 36, 32, 0.28)",
        lg: "0 14px 40px -24px rgba(21, 36, 32, 0.35)",
        xl: "0 22px 55px -34px rgba(21, 36, 32, 0.42)",
        "2xl": "0 32px 80px -48px rgba(21, 36, 32, 0.48)",
      },
      borderRadius: {
        "4xl": "28px",
      },
      letterSpacing: {
        stamp: "0.14em",
        eyebrow: "0.22em",
      },
    },
  },
  plugins: [],
};
export default config;
