/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'Plus Jakarta Sans', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        campus: {
          bg: '#F7F8FA',
          primary: '#4F46E5',
          secondary: '#818CF8',
          card: '#FFFFFF',
          text: '#111827',
          muted: '#64748B',
          available: '#16A34A',
          pending: '#F59E0B',
          booked: '#EF4444',
        },
      },
      boxShadow: {
        card: '0 1px 3px 0 rgb(17 24 39 / 0.05), 0 1px 2px -1px rgb(17 24 39 / 0.04)',
        'card-hover': '0 10px 25px -5px rgb(17 24 39 / 0.08), 0 4px 10px -4px rgb(17 24 39 / 0.04)',
      },
    },
  },
  plugins: [],
}
