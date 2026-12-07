/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#05080f',
          900: '#070c16',
          850: '#0a111e',
          800: '#0d1524',
          750: '#111b2d',
          700: '#16223a',
          600: '#1e2d49',
          500: '#2a3c5c',
        },
        mist: {
          100: '#eef4ff',
          200: '#d5e0f2',
          300: '#aab8d0',
          400: '#7d8ca6',
          500: '#5c6b85',
        },
        signal: {
          blue: '#3b82f6',
          cyan: '#38bdf8',
          yellow: '#f5c542',
          green: '#34d399',
          red: '#f87171',
          purple: '#a78bfa',
        },
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', '"Inter Variable"', 'sans-serif'],
      },
      boxShadow: {
        panel: '0 1px 0 0 rgba(255,255,255,0.04) inset, 0 18px 50px -18px rgba(0,0,0,0.8)',
        glow: '0 0 0 1px rgba(59,130,246,0.35), 0 0 28px -6px rgba(59,130,246,0.55)',
      },
    },
  },
  plugins: [],
}
