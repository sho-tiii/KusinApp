/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"DM Sans"',
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          "Roboto",
          "sans-serif",
        ],
        display: [
          '"Bricolage Grotesque"',
          '"DM Sans"',
          "system-ui",
          "sans-serif",
        ],
      },
      colors: {
        cream: {
          DEFAULT: "#faf7f2",
          light: "#fdf8ee",
          pill: "#f5efe3",
        },
        sand: {
          border: "#eae4d8",
          strong: "#d6cec0",
        },
        ink: {
          DEFAULT: "#1c1917",
          muted: "#57534e",
          subtle: "#57534e",
        },
        chili: {
          50: "#fef2f2",
          100: "#fee2e2",
          200: "#fecaca",
          500: "#dc2626",
          600: "#b91c1c",
        },
      },
      boxShadow: {
        card: "0 14px 34px -10px rgba(28, 25, 23, 0.1), 0 4px 12px -4px rgba(28, 25, 23, 0.05)",
        pop: "0 18px 28px -6px rgba(28, 25, 23, 0.12), 0 8px 12px -4px rgba(28, 25, 23, 0.06)",
        modal: "0 20px 48px -12px rgba(28, 25, 23, 0.18), 0 8px 16px -4px rgba(28, 25, 23, 0.08)",
        "amber-ring": "0 0 0 3px rgba(245, 158, 11, 0.28)",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        scaleIn: {
          "0%": { opacity: "0", transform: "scale(0.96) translateY(6px)" },
          "100%": { opacity: "1", transform: "scale(1) translateY(0)" },
        },
      },
      animation: {
        "fade-in": "fadeIn 150ms cubic-bezier(0.23, 1, 0.32, 1)",
        "scale-in": "scaleIn 200ms cubic-bezier(0.23, 1, 0.32, 1)",
      },
    },
  },
  plugins: [],
};
