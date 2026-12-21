/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./public/**/*.html', './public/js/**/*.js'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        script: ['Caveat', 'cursive'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        gold: {
          50: '#fffbeb',
          100: '#fdf3d3',
          200: '#f9e39e',
          300: '#f3cb63',
          400: '#e8b33c',
          500: '#d99a26',
          600: '#b87d1a',
          700: '#925f16',
          800: '#764b17',
          900: '#613d16',
        },
        cream: {
          50: '#faf9f6',
          100: '#f5f1e8',
          200: '#ebe3d0',
          300: '#dfd1b3',
        },
        obsidian: {
          800: '#1f1f24',
          900: '#16161a',
          950: '#0b0b0d',
        },
      },
      boxShadow: {
        soft: '0 8px 30px -12px rgba(17, 17, 17, 0.08)',
        gold: '0 10px 30px -10px rgba(217, 154, 38, 0.35)',
        'dark-soft': '0 12px 35px -12px rgba(0, 0, 0, 0.65)',
      },
      animation: {
        float: 'float 6s ease-in-out infinite',
        'fade-in': 'fadeIn 0.45s ease-out both',
        'slide-up': 'slideUp 0.55s cubic-bezier(0.16, 1, 0.3, 1) both',
        shimmer: 'shimmer 1.8s linear infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(18px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
    },
  },
  plugins: [],
};
