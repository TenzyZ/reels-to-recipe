/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { cream: "#FBF6EE", ink: "#1F1A17", muted: "#7A6F66", line: "#EADFD2", tomato: "#E4502A", basil: "#2F6B4F", butter: "#F6D77A" },
      fontFamily: { serif: ["Fraunces", "Georgia", "serif"], sans: ["Inter", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
