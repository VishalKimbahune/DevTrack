/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F7F8F6',
        surface: '#FFFFFF',
        sidebar: '#F0F2EF',
        nav: {
          DEFAULT: '#1B2A22',
          hover: '#24372D',
          active: '#2C4437',
          border: '#2D4036',
          text: '#E6ECE8',
          muted: '#99A89F',
        },
        primary: {
          DEFAULT: '#355C4A',
          hover: '#2B4B3C',
          soft: '#E8F0EA',
        },
        accent: '#D9A441',
        ink: {
          DEFAULT: '#242A27',
          secondary: '#788078',
        },
        border: '#E6E9E5',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(36, 42, 39, 0.04)',
      },
    },
  },
  plugins: [],
};
