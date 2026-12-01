/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 50: "#eef3fa", 100: "#d9e4f3", 200: "#b3c8e6", 300: "#7f9fcc", 400: "#4d74ad", 500: "#2c5590", 600: "#1d4079", 700: "#143262", 800: "#0f2751", 900: "#0b2545", 950: "#071832" },
        teal: { 50: "#e8f8f5", 100: "#c6efe8", 200: "#94e0d3", 300: "#5ccbbb", 400: "#2fb3a1", 500: "#0e9f8e", 600: "#0a8274", 700: "#096860", 800: "#0a534e", 900: "#0a4541" },
        paper: "#f5f7fb",
      },
      fontFamily: { display: ['"Bricolage Grotesque"', "system-ui", "sans-serif"], sans: ["Figtree", "system-ui", "sans-serif"] },
      boxShadow: { card: "0 1px 2px rgba(11,37,69,.06), 0 8px 24px -12px rgba(11,37,69,.18)", lift: "0 2px 4px rgba(11,37,69,.08), 0 18px 40px -16px rgba(11,37,69,.32)" },
    },
  },
  plugins: [],
};
