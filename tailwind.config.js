/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Figtree', 'system-ui', 'sans-serif'],
        display: ['"Bricolage Grotesque"', 'Figtree', 'system-ui', 'sans-serif'],
      },
      colors: { ink: '#0b2a43' },
      boxShadow: { soft: '0 1px 2px rgba(11,42,67,.06), 0 8px 24px -12px rgba(2,132,199,.25)' },
    },
  },
  plugins: [],
}
