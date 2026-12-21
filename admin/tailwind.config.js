export default {
  content: ["./index.html", "./src/**/*.js"],
  theme: {
    extend: {
      colors: {
        slate: {
          50: "#FAF8F4",
          100: "#F2EFE9",
          200: "#DDD7CB",
          300: "#C8C0B1",
          400: "#78716C",
          500: "#57534E",
          600: "#44403C",
          700: "#292524",
          800: "#1C1917",
          900: "#14161A",
          950: "#0B0D11"
        },
        parliament: {
          950: "#071426",
          900: "#0B1F3A",
          800: "#132D52",
          700: "#1C3F70",
          600: "#27538F",
          100: "#E8EEF7",
          50: "#F4F7FB"
        },
        brass: {
          700: "#9A7222",
          600: "#B5892E",
          500: "#C99D44",
          400: "#DFB864",
          100: "#F7F0DE",
          50: "#FBF8F0"
        },
        canvas: "#F4F2EC",
        rail: "#ECE8DF",
        subtle: "#FAF8F4"
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "-apple-system", "BlinkMacSystemFont", '"Segoe UI"', "system-ui", "sans-serif"],
        serif: ['"Newsreader"', "Georgia", '"Times New Roman"', "serif"]
      },
      boxShadow: {
        panel: "0 1px 2px rgba(11, 31, 58, 0.05)",
        control: "0 1px 2px rgba(11, 31, 58, 0.07)",
        elevated: "0 10px 26px -6px rgba(11, 31, 58, 0.14), 0 2px 6px -2px rgba(11, 31, 58, 0.07)",
        modal: "0 20px 44px -12px rgba(11, 31, 58, 0.24), 0 4px 12px -4px rgba(11, 31, 58, 0.09)"
      }
    }
  },
  plugins: []
};
