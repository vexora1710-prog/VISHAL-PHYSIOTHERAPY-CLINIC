/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ink: '#18332e',
        forest: '#17594c',
        mint: '#d8eee4',
        paper: '#f5f7f2',
        coral: '#de7659',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Georgia', 'serif'],
      },
      boxShadow: { card: '0 18px 55px rgba(24, 51, 46, .08)' },
    },
  },
  plugins: [],
};
