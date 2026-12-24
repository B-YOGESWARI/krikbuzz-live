/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'media',
  theme: {
    extend: {
      colors: {
        navy: { 950: '#050a17', 900: '#0a1222', 800: '#101a30', 700: '#18243f', 600: '#223152', 500: '#2e4069' },
        pitch: { 400: '#4ade80', 500: '#22c55e', 600: '#16a34a' },
        boundary: '#f59e0b',
        maximum: '#a855f7',
        wicket: '#ef4444',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Barlow Condensed"', 'Inter', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        flash: { '0%': { backgroundColor: 'rgba(59,130,246,0.35)' }, '100%': { backgroundColor: 'transparent' } },
        pop: { '0%': { transform: 'scale(0.6)', opacity: '0' }, '60%': { transform: 'scale(1.08)', opacity: '1' }, '100%': { transform: 'scale(1)' } },
        slidein: { '0%': { transform: 'translateY(-6px)', opacity: '0' }, '100%': { transform: 'translateY(0)', opacity: '1' } },
      },
      animation: {
        flash: 'flash 1.2s ease-out',
        pop: 'pop 0.45s ease-out',
        slidein: 'slidein 0.3s ease-out',
      },
    },
  },
  plugins: [],
};
