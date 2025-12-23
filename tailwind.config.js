/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        gold: '#FFD700',
        christmas: {
          red: '#C41E3A',
          green: '#228B22',
          gold: '#FFD700',
        }
      },
      animation: {
        'pulse-glow': 'pulse-glow 2s ease-in-out infinite',
        'float': 'float 3s ease-in-out infinite',
        'shake': 'shake 0.5s ease-in-out infinite',
        'fall': 'fall 2s ease-in forwards',
        'number-reveal': 'number-reveal 1s ease-out forwards',
      },
      keyframes: {
        'pulse-glow': {
          '0%, 100%': { textShadow: '0 0 20px #FFD700, 0 0 40px #FFD700' },
          '50%': { textShadow: '0 0 40px #FFD700, 0 0 80px #FFD700, 0 0 120px #FFD700' },
        },
        'float': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-20px)' },
        },
        'shake': {
          '0%, 100%': { transform: 'translateX(0) rotate(0deg)' },
          '25%': { transform: 'translateX(-10px) rotate(-5deg)' },
          '75%': { transform: 'translateX(10px) rotate(5deg)' },
        },
        'fall': {
          '0%': { transform: 'translateY(0) rotate(0deg)', opacity: 1 },
          '100%': { transform: 'translateY(300px) rotate(720deg)', opacity: 1 },
        },
        'number-reveal': {
          '0%': { transform: 'scale(0) rotate(-180deg)', opacity: 0 },
          '50%': { transform: 'scale(1.2) rotate(0deg)', opacity: 1 },
          '100%': { transform: 'scale(1) rotate(0deg)', opacity: 1 },
        },
      }
    },
  },
  plugins: [],
}
