/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: 'rgb(var(--color-canvas) / <alpha-value>)',
        surface: 'rgb(var(--color-surface) / <alpha-value>)',
        sidebar: 'rgb(var(--color-subtle) / <alpha-value>)',
        subtle: 'rgb(var(--color-subtle) / <alpha-value>)',
        hover: 'rgb(var(--color-hover) / <alpha-value>)',
        nav: {
          DEFAULT: 'rgb(var(--color-nav) / <alpha-value>)',
          hover: 'rgb(var(--color-nav-hover) / <alpha-value>)',
          active: 'rgb(var(--color-nav-active) / <alpha-value>)',
          border: 'rgb(var(--color-nav-border) / <alpha-value>)',
          text: 'rgb(var(--color-nav-text) / <alpha-value>)',
          muted: 'rgb(var(--color-nav-muted) / <alpha-value>)',
        },
        primary: {
          DEFAULT: 'rgb(var(--color-primary) / <alpha-value>)',
          hover: 'rgb(var(--color-primary-hover) / <alpha-value>)',
          soft: 'rgb(var(--color-primary-soft) / <alpha-value>)',
        },
        teal: {
          DEFAULT: 'rgb(var(--color-teal) / <alpha-value>)',
          soft: 'rgb(var(--color-teal-soft) / <alpha-value>)',
        },
        accent: 'rgb(var(--color-warning) / <alpha-value>)',
        warning: {
          DEFAULT: 'rgb(var(--color-warning) / <alpha-value>)',
          soft: 'rgb(var(--color-warning-soft) / <alpha-value>)',
        },
        danger: {
          DEFAULT: 'rgb(var(--color-danger) / <alpha-value>)',
          soft: 'rgb(var(--color-danger-soft) / <alpha-value>)',
        },
        ink: {
          DEFAULT: 'rgb(var(--color-ink) / <alpha-value>)',
          secondary: 'rgb(var(--color-ink-secondary) / <alpha-value>)',
          muted: 'rgb(var(--color-ink-muted) / <alpha-value>)',
        },
        border: 'rgb(var(--color-border) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        elevated: 'var(--shadow-elevated)',
      },
    },
  },
  plugins: [],
};
