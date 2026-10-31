/** @type {import('tailwindcss').Config} */
// All colors are driven by CSS variables (see src/index.css) so that every
// component adapts to the active theme automatically.
const withAlpha = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: ['class', '.dark'],
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: withAlpha('bg'),
        surface: withAlpha('surface'),
        'surface-2': withAlpha('surface-2'),
        primary: withAlpha('primary'),
        'primary-strong': withAlpha('primary-strong'),
        accent: withAlpha('accent'),
        ink: withAlpha('text'),
        muted: withAlpha('muted'),
        line: withAlpha('line'),
        success: withAlpha('success'),
        warning: withAlpha('warning'),
        danger: withAlpha('danger'),
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Sora', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 8px 30px -12px rgb(var(--shadow) / 0.45)',
        glow: '0 0 0 1px rgb(var(--primary) / 0.35), 0 10px 40px -10px rgb(var(--primary) / 0.55)',
      },
      backgroundImage: {
        'brand-gradient': 'linear-gradient(135deg, rgb(var(--primary)) 0%, rgb(var(--accent)) 100%)',
        'brand-gradient-soft':
          'linear-gradient(135deg, rgb(var(--primary) / 0.18) 0%, rgb(var(--accent) / 0.14) 100%)',
      },
      keyframes: {
        float: {
          '0%,100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-400px 0' },
          '100%': { backgroundPosition: '400px 0' },
        },
        dash: {
          to: { strokeDashoffset: '-28' },
        },
      },
      animation: {
        float: 'float 6s ease-in-out infinite',
        'fade-up': 'fadeUp .45s ease-out both',
        shimmer: 'shimmer 1.4s linear infinite',
        dash: 'dash 1.6s linear infinite',
      },
    },
  },
  plugins: [],
};
