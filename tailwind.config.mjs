/** @type {import("tailwindcss").Config} */
const config = {
  theme: {
    extend: {
      colors: {
        paper: "var(--color-paper)",
        ink: "var(--color-ink)",
        muted: "var(--color-muted)",
        rule: "var(--color-rule)",
        focus: "var(--color-focus)",
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        serif: ["var(--font-serif)"],
        mono: ["var(--font-mono)"],
      },
      maxWidth: {
        measure: "var(--measure)",
        container: "var(--container-width)",
      },
    },
  },
};

export default config;
