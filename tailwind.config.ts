import type { Config } from 'tailwindcss';

export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    container: { center: true, screens: { '2xl': '1240px' } },
    extend: {
      colors: {
        background: '#060B16',
        foreground: '#F4F7FB',
        card: '#0E1A33',
        muted: { DEFAULT: '#1A2747', foreground: '#B9C6DE' },
        primary: { DEFAULT: '#D7263D', foreground: '#FFFFFF' },
        gold: '#FFC61A',
        pine: '#1F7A4D',
      },
      fontFamily: {
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
        sans: ['var(--font-body)', 'system-ui', 'sans-serif'],
        hand: ['var(--font-hand)', 'cursive'],
      },
    },
  },
  plugins: [],
} satisfies Config;
