import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          gold: "#C5A059",
          goldLight: "#DFC17B",
          goldDark: "#9E7B3B",
          black: "#0E0E10",
          ivory: "#F7F6F2",
          gray: "#5A5A60",
        },
      },
    },
  },
  plugins: [],
};
export default config;
