export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))"
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))"
        },
        slate: {
          50: "#FAFAFA",
          100: "#F4F4F5",
          200: "#E4E4E7",
          300: "#D4D4D8",
          400: "#A1A1AA",
          500: "#71717A",
          600: "#52525B",
          700: "#3F3F46",
          800: "#27272A",
          900: "#18181B",
          950: "#09090B"
        },
        parliament: {
          950: "#09182D",
          900: "#0F2942",
          800: "#183B5C",
          700: "#22507A",
          600: "#2F6699",
          100: "#EAF0F7",
          50: "#F5F8FC"
        },
        crimson: {
          900: "#7F1D1D",
          800: "#991B1B",
          700: "#B91C1C",
          100: "#FEE2E2",
          50: "#FEF2F2"
        },
        canvas: "#F8F9FA",
        rail: "#F4F4F5",
        subtle: "#FAFAFA"
      },
      fontFamily: {
        sans: ['"IBM Plex Sans"', "-apple-system", "BlinkMacSystemFont", '"Segoe UI"', "system-ui", "sans-serif"],
        serif: ['"Newsreader"', "Georgia", '"Times New Roman"', "serif"],
        mono: ['"IBM Plex Mono"', "ui-monospace", "SFMono-Regular", "monospace"]
      },
      boxShadow: {
        panel: "0 1px 2px 0 rgba(9, 9, 11, 0.04)",
        control: "0 1px 2px 0 rgba(9, 9, 11, 0.05)",
        elevated: "0 12px 28px -8px rgba(9, 9, 11, 0.12), 0 4px 10px -4px rgba(9, 9, 11, 0.06)"
      }
    }
  },
  plugins: []
};
