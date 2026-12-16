/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'void-black': '#0B090B',
        'dark-plum': '#20151D',
        'deep-magenta': '#70264F',
        'electric-magenta': '#D14D91',
        'soft-white': '#F8F0F5',
        'muted-gray': '#A58D9C',
        /* Elevated Dark-Plum Semantic Scale */
        'dark-canvas': '#140E13',
        'dark-surface': '#1F171E',
        'dark-elevated': '#291E27',
        'dark-inset': '#160F15',
        'dark-muted': '#CFBAC7',
        'accent-bright': '#F279B8',
      },
      fontFamily: {
        display: ['"Bebas Neue"', 'Anton', 'Impact', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        'magenta-glow': '0 0 25px rgba(209, 77, 145, 0.45)',
        'magenta-glow-lg': '0 0 50px rgba(209, 77, 145, 0.35)',
        'stage-card': '0 10px 30px -10px rgba(0, 0, 0, 0.7)',
      },
      transitionTimingFunction: {
        cinematic: 'cubic-bezier(0.86, 0, 0.07, 1)',
      },
      animation: {
        'spin-slow': 'spin 20s linear infinite',
      },
    },
  },
  plugins: [],
};
