import type { Config } from 'tailwindcss';
const v = (n: string) => `rgb(var(--${n}) / <alpha-value>)`;
export default {
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: ['selector', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: { bg: v('bg'), surface: v('surface'), ink: v('ink'), ember: v('ember'), saffron: v('saffron'), leaf: v('leaf'), danger: v('danger'), onember: v('onember') },
      fontFamily: { display: ['"Bricolage Grotesque Variable"', 'system-ui', 'sans-serif'], serif: ['"Instrument Serif"', 'Georgia', 'serif'], sans: ['"Geist Variable"', 'system-ui', 'sans-serif'] },
      borderRadius: { '4xl': '2rem', '5xl': '2.5rem' },
      transitionTimingFunction: { spring: 'cubic-bezier(.2,.9,.25,1.1)', out: 'cubic-bezier(.16,1,.3,1)' },
    },
  },
  plugins: [],
} satisfies Config;
