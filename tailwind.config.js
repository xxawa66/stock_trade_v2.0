/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
    },
    extend: {
      colors: {
        // 背景层级
        base: {
          900: "#0A0E1A", // 深空蓝黑底
          800: "#0F1422", // 次级背景
          700: "#141925", // 面板炭灰
          600: "#1C2333", // 悬浮面板
          500: "#252D40", // 边框/分割
        },
        // 强调色
        accent: {
          DEFAULT: "#E8B547", // 琥珀金
          dim: "#B8902F",
          glow: "#F5CC6B",
        },
        // A股涨跌色：涨红跌绿
        up: "#E5484D",
        upDim: "#7A2629",
        down: "#27C49D",
        downDim: "#1A6B58",
        // 文字
        ink: {
          100: "#F0F2F5", // 主文字
          300: "#A8B0BD", // 次文字
          500: "#6B7280", // 弱文字
        },
      },
      fontFamily: {
        display: ['"Saira"', "sans-serif"],
        mono: ['"JetBrains Mono"', "monospace"],
        body: ['"Manrope"', "sans-serif"],
      },
      fontSize: {
        "2xs": ["0.6875rem", { lineHeight: "1rem" }],
      },
      animation: {
        "pulse-soft": "pulse-soft 2s ease-in-out infinite",
        "fade-in": "fade-in 0.3s ease-out",
      },
      keyframes: {
        "pulse-soft": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.5" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
      },
    },
  },
  plugins: [],
};
