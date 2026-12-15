import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#080b18", 2: "#0e1428", 3: "#161e3c" },
        champagne: "#e8c9a0",
        gold: "#b8894f",
        mist: "#a8b0d0",
        paper: "#f2f4fb",
      },
      fontFamily: {
        sans: ["Readex Pro", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
