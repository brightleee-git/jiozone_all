/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        jio: {
          blue:  '#3B7FE8',
          teal:  '#1D9E75',
          amber: '#F59E0B',
          coral: '#EF4444',
        },
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        slideInLeft: {
          from: { transform: 'translateX(-100%)' },
          to:   { transform: 'translateX(0)' },
        },
        slideOutLeft: {
          from: { transform: 'translateX(0)' },
          to:   { transform: 'translateX(-100%)' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to:   { opacity: '1' },
        },
        fadeOut: {
          from: { opacity: '1' },
          to:   { opacity: '0' },
        },
        modalEnter: {
          from: { opacity: '0', transform: 'scale(0.95) translateY(16px)' },
          to:   { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        modalExit: {
          from: { opacity: '1', transform: 'scale(1) translateY(0)' },
          to:   { opacity: '0', transform: 'scale(0.97) translateY(8px)' },
        },
        backdropEnter: {
          from: { opacity: '0' },
          to:   { opacity: '1' },
        },
        backdropExit: {
          from: { opacity: '1' },
          to:   { opacity: '0' },
        },
      },
      animation: {
        'slide-in-left':   'slideInLeft 280ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'slide-out-left':  'slideOutLeft 220ms cubic-bezier(0.4, 0, 1, 1) both',
        'fade-in':         'fadeIn 200ms ease-out both',
        'fade-out':        'fadeOut 180ms ease-in both',
        'modal-enter':     'modalEnter 260ms cubic-bezier(0.16, 1, 0.3, 1) both',
        'modal-exit':      'modalExit 200ms cubic-bezier(0.4, 0, 1, 1) both',
        'backdrop-enter':  'backdropEnter 220ms ease-out both',
        'backdrop-exit':   'backdropExit 200ms ease-in both',
      },
    },
  },
  plugins: [],
}
