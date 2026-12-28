import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0f1923",
        panel: "rgb(255 255 255 / 0.05)",
        raise: "rgb(255 255 255 / 0.11)",
        line: "rgb(255 255 255 / 0.13)",
        bone: "#ece8e1",
        muted: "#8b9bab",
        attack: "#ff4655",
        defense: "#3fd0b6",
        heat: "#ffb23e",
      },
      fontFamily: {
        sans: ["Barlow", "system-ui", "sans-serif"],
        display: ["Barlow Condensed", "Barlow", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
