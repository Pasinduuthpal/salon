/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        salon: {
          950: '#0a0b0e',
          900: '#12141a',
          850: '#181b24',
          800: '#202430',
          700: '#2f3545',
          600: '#464f66',
          500: '#64718f',
          400: '#94a0b8',
          300: '#cbd3e1',
          200: '#e2e7f0',
          100: '#f1f4f9',
          50: '#f8fafc',
        },
        gold: {
          50: '#faf8f0',
          100: '#f3eecf',
          200: '#e9dda2',
          300: '#dcc46d',
          400: '#cfa93e',
          500: '#b88e28',
          600: '#9b711e',
          700: '#7c541b',
          800: '#66431c',
          900: '#56381b',
        },
        emerald: {
          400: '#34d399',
          500: '#10b981',
          900: '#064e3b',
        }
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        'glow-gold': '0 0 25px -5px rgba(212, 175, 55, 0.25)',
        'glow-emerald': '0 0 25px -5px rgba(16, 185, 129, 0.25)',
        'glass': '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'slide-up': 'slideUp 0.4s ease-out',
        'pulse-subtle': 'pulseSubtle 3s infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseSubtle: {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.85', transform: 'scale(1.02)' },
        },
      },
    },
  },
  plugins: [],
}
