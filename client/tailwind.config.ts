import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      // Height-based breakpoint: laptops (1366x768, 1280x720) and phones are "short" and get a compact layout.
      screens: {
        short: { raw: '(max-height: 840px)' },
        // Opposite of landscape phones: enough height to show the hero above the form.
        roomy: { raw: '(min-height: 521px)' },
      },
      colors: {
        brand: {
          50: '#f0fdfa',
          100: '#ccfbf1',
          200: '#99f6e4',
          300: '#5eead4',
          400: '#2dd4bf',
          500: '#14b8a6',
          600: '#0d9488',
          700: '#0f766e',
          800: '#115e59',
          900: '#134e4a',
        },
        navy: {
          900: '#0f172a',
          800: '#1e293b',
          700: '#334155',
        },
        sage: {
          50: '#f0fdf4',
          100: '#dcfce7',
          600: '#16a34a',
          700: '#15803d',
        },
        // Authentication experience palette (headings, body copy and soft blue surfaces)
        ink: {
          900: '#0b1b3a',
          800: '#14284b',
          600: '#3f5373',
          500: '#5b6b88',
          400: '#8493ad',
          300: '#b3bfd2',
        },
        mist: {
          50: '#f5fafd',
          100: '#eaf5fa',
          200: '#d8ebf4',
          300: '#c3dfec',
        },
        mint: {
          50: '#effbf8',
          100: '#d9f5ef',
          200: '#b7ebe0',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 3px 0 rgba(15, 23, 42, 0.04), 0 1px 2px -1px rgba(15, 23, 42, 0.03)',
        elevated: '0 8px 24px -4px rgba(15, 23, 42, 0.08)',
        glass: '0 30px 70px -28px rgba(13, 148, 136, 0.35), 0 10px 30px -12px rgba(11, 27, 58, 0.14)',
        teal: '0 12px 26px -10px rgba(13, 148, 136, 0.65)',
        'teal-lg': '0 16px 32px -10px rgba(13, 148, 136, 0.75)',
        field: '0 1px 2px rgba(11, 27, 58, 0.04)',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        'float-slow': {
          '0%, 100%': { transform: 'translateY(0) rotate(0deg)' },
          '50%': { transform: 'translateY(-6px) rotate(-1.2deg)' },
        },
        sway: {
          '0%, 100%': { transform: 'rotate(-2.5deg)' },
          '50%': { transform: 'rotate(2.5deg)' },
        },
        twinkle: {
          '0%, 100%': { opacity: '0.25', transform: 'scale(0.8)' },
          '50%': { opacity: '1', transform: 'scale(1.1)' },
        },
        'pulse-glow': {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
        'fade-up': {
          '0%': { opacity: '0.4', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        float: 'float 6s ease-in-out infinite',
        'float-slow': 'float-slow 7.5s ease-in-out infinite',
        sway: 'sway 5.5s ease-in-out infinite',
        twinkle: 'twinkle 3.2s ease-in-out infinite',
        'pulse-glow': 'pulse-glow 3s ease-in-out infinite',
        'fade-up': 'fade-up 0.6s cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
};

export default config;
