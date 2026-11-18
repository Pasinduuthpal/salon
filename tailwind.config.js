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
        'fade-in':        'fadeIn 0.35s ease-out both',
        'fade-in-fast':   'fadeIn 0.18s ease-out both',
        'slide-up':       'slideUp 0.4s cubic-bezier(0.16,1,0.3,1) both',
        'slide-up-sm':    'slideUpSm 0.3s cubic-bezier(0.16,1,0.3,1) both',
        'slide-down':     'slideDown 0.35s cubic-bezier(0.16,1,0.3,1) both',
        'slide-in-left':  'slideInLeft 0.35s cubic-bezier(0.16,1,0.3,1) both',
        'slide-in-right': 'slideInRight 0.35s cubic-bezier(0.16,1,0.3,1) both',
        'slide-out-left': 'slideOutLeft 0.35s cubic-bezier(0.16,1,0.3,1) both',
        'slide-out-right':'slideOutRight 0.35s cubic-bezier(0.16,1,0.3,1) both',
        'zoom-in':        'zoomIn 0.3s cubic-bezier(0.16,1,0.3,1) both',
        'bounce-in':      'bounceIn 0.5s cubic-bezier(0.34,1.56,0.64,1) both',
        'shimmer':        'shimmer 2.2s linear infinite',
        'pulse-subtle':   'pulseSubtle 3s ease-in-out infinite',
        'float':          'float 3s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%':   { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%':   { opacity: '0', transform: 'translateY(24px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideUpSm: {
          '0%':   { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideDown: {
          '0%':   { opacity: '0', transform: 'translateY(-16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideInLeft: {
          '0%':   { opacity: '0', transform: 'translateX(-28px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        slideInRight: {
          '0%':   { opacity: '0', transform: 'translateX(28px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        slideOutLeft: {
          '0%':   { opacity: '1', transform: 'translateX(0)' },
          '100%': { opacity: '0', transform: 'translateX(-28px)' },
        },
        slideOutRight: {
          '0%':   { opacity: '1', transform: 'translateX(0)' },
          '100%': { opacity: '0', transform: 'translateX(28px)' },
        },
        zoomIn: {
          '0%':   { opacity: '0', transform: 'scale(0.92)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        bounceIn: {
          '0%':   { opacity: '0', transform: 'scale(0.6)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        shimmer: {
          '0%':   { backgroundPosition: '-200% center' },
          '100%': { backgroundPosition: '200% center' },
        },
        pulseSubtle: {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%':      { opacity: '0.85', transform: 'scale(1.02)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%':      { transform: 'translateY(-6px)' },
        },
      },
      transitionTimingFunction: {
        'spring': 'cubic-bezier(0.16,1,0.3,1)',
      },
    },
  },
  plugins: [],
}
