import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        transparent: "transparent",
        invisible: "rgba(1,1,1,0)",
        current: "currentColor",
        black: {
          DEFAULT: "#010101",
          800: "#141414",
          600: "#2C2C2C",
          500: "#676767",
          400: "#A2A2A2",
          300: "#767676",
        },
        success: "#8DC63F",
        error: "#d92828",
        info: "#00AEEF",
        white: "#fffff7",
        accent: {
          DEFAULT: "#EC0000",
        },
      },
      fontFamily: {
        header: ["'Black Range'", "sans serif"],
        primary: ["Barlow", "sans-serif"],
        condensed: ["'Barlow Condensed'", "sans-serif"],
      },
      boxShadow: {
        dropBlack: "3px 3px 0px 1px #000000",
        dropWhite: "3px 3px 0px 1px #FFFFFF",
      },
      backgroundImage: {
        "glow-conic":
          "conic-gradient(from 180deg at 50% 50%, #2a8af6 0deg, #a853ba 180deg, #e92a67 360deg)",
      },
    },
  },
  plugins: [],
};

export default config;
