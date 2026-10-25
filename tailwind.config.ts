import type { Config } from 'tailwindcss';

// Timeline design language. Every semantic colour resolves to the shared tokens in
// styles/fiona-system.css, so the CRM (Tailwind) and the LMS (Mantine) render alike.
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './features/lead-management/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: 'rgb(var(--ui-rgb-text) / <alpha-value>)', 2: '#3d4257' },
        // `ink: { 2: … }` only ever generated `text-ink-2`, but the codebase has
        // always written `text-ink2` (207 usages). Aliasing it keeps both working.
        ink2: '#3d4257',
        mute: 'rgb(var(--ui-rgb-muted) / <alpha-value>)',
        hint: 'rgb(var(--ui-rgb-muted) / <alpha-value>)',
        paper: 'rgb(var(--ui-rgb-surface) / <alpha-value>)',
        canvas: 'rgb(var(--ui-rgb-canvas) / <alpha-value>)',
        warm: 'rgb(var(--ui-rgb-surface) / <alpha-value>)',
        warm2: 'rgb(var(--ui-rgb-subtle) / <alpha-value>)',
        rule: 'rgb(var(--ui-rgb-border) / <alpha-value>)',
        rule2: 'rgb(var(--ui-rgb-input-border) / <alpha-value>)',
        signal: '#ff3347',
        brand: {
          blue: 'rgb(var(--ui-rgb-primary) / <alpha-value>)',
          violet: '#2f46ab',
          magenta: '#2f5cff',
          ochre: '#a86400',
        },
        state: {
          ok: 'rgb(var(--ui-rgb-success) / <alpha-value>)',
          warn: 'rgb(var(--ui-rgb-danger) / <alpha-value>)',
          amber: 'rgb(var(--ui-rgb-warning) / <alpha-value>)',
        },
        tl: {
          running: '#44e3b5',
          upcoming: '#a86400',
          completed: '#a3afff',
          cancelled: '#6e78a8',
        },
      },
      fontFamily: {
        // The var() is populated by next/font in layout.tsx; the rest of each
        // list is the fallback used before the font swaps in (display: "swap").
        sans: ['var(--font-sans)', '"Instrument Sans"', 'system-ui', 'sans-serif'],
        // Legacy heading class: now the display face.
        serif: ['var(--font-display)', '"Unbounded"', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', '"Unbounded"', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', '"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        card: '24px',
        sheet: '32px',
      },
      backgroundImage: {
        // Gradients are retired in this design; the names stay so old classes
        // render as calm solid fills instead of breaking.
        grad: 'linear-gradient(120deg,#011a6e 0%,#0b2c9e 100%)',
        'grad-soft': 'linear-gradient(120deg,rgba(1,26,110,.06),rgba(1,26,110,.03))',
        'grad-blue': 'linear-gradient(135deg,#011a6e,#0b2c9e)',
        'grad-violet': 'linear-gradient(135deg,#162f92,#2f46ab)',
        'grad-magenta': 'linear-gradient(135deg,#2f46ab,#2f5cff)',
        'grad-ochre': 'linear-gradient(135deg,#a86400,#c27a12)',
        'grad-vm': 'linear-gradient(135deg,#011a6e,#2f46ab)',
        'grad-ok': 'linear-gradient(135deg,#0b7a4b,#14965e)',
        'grad-mute': 'linear-gradient(135deg,#3d4257,#52576c)',
      },
      boxShadow: {
        soft: 'var(--ui-shadow-card)',
        card: 'var(--ui-shadow-card)',
        raised: 'var(--ui-shadow-raised)',
        overlay: 'var(--ui-shadow-overlay)',
        glow: '0 8px 20px rgba(1,26,110,.18)',
        glowSoft: '0 0 0 1px rgba(1,26,110,.08)',
        rail: '0 10px 30px rgba(17,19,34,.08)',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.22, 1, 0.36, 1)',
        spring: 'cubic-bezier(0.34, 1.4, 0.64, 1)',
      },
    },
  },
  plugins: [],
};

export default config;
