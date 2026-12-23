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
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))"
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))"
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))"
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))"
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))"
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
          950: "#09090B",
          900: "#18181B",
          800: "#27272A",
          700: "#3F3F46",
          600: "#52525B",
          100: "#F4F4F5",
          50: "#FAFAFA"
        },
        brand: {
          950: "#09182D",
          900: "#0F2942",
          800: "#183B5C",
          700: "#22507A",
          100: "#EAF0F7",
          50: "#F5F8FC"
        },
        canvas: "#FAFAFA",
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
        elevated: "0 10px 25px -5px rgba(9, 9, 11, 0.1), 0 4px 10px -4px rgba(9, 9, 11, 0.06)",
        modal: "0 20px 44px -12px rgba(9, 9, 11, 0.2), 0 4px 12px -4px rgba(9, 9, 11, 0.08)"
      }
    }
  },
  plugins: []
};
