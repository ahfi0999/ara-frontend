import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './features/lead-management/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: 'rgb(var(--ui-rgb-text) / <alpha-value>)', 2: '#304358' },
        // `ink: { 2: … }` only ever generated `text-ink-2`, but the codebase has
        // always written `text-ink2` (207 usages) — which Tailwind emitted no rule
        // for, so every "secondary" text silently fell back to inherited full-ink.
        // Aliasing it here fixes them all at once; `text-ink-2` keeps working too.
        ink2: '#304358',
        mute: 'rgb(var(--ui-rgb-muted) / <alpha-value>)',
        hint: 'rgb(var(--ui-rgb-muted) / <alpha-value>)',
        paper: 'rgb(var(--ui-rgb-surface) / <alpha-value>)',
        canvas: 'rgb(var(--ui-rgb-canvas) / <alpha-value>)',
        warm: 'rgb(var(--ui-rgb-surface) / <alpha-value>)',
        warm2: 'rgb(var(--ui-rgb-subtle) / <alpha-value>)',
        rule: 'rgb(var(--ui-rgb-border) / <alpha-value>)',
        rule2: 'rgb(var(--ui-rgb-input-border) / <alpha-value>)',
        brand: {
          blue: 'rgb(var(--ui-rgb-primary) / <alpha-value>)',
          violet: '#008BC7',
          magenta: '#00AEEF',
          ochre: '#C69A3A',
        },
        state: {
          ok: 'rgb(var(--ui-rgb-success) / <alpha-value>)',
          warn: 'rgb(var(--ui-rgb-danger) / <alpha-value>)',
          amber: 'rgb(var(--ui-rgb-warning) / <alpha-value>)',
        },
      },
      fontFamily: {
        // The var() is populated by next/font in layout.tsx; the rest of each
        // list is the fallback used before the font swaps in (display: "swap").
        sans: ['var(--ui-font)', 'system-ui', 'sans-serif'],
        // Legacy application heading class now shares the application type scale.
        serif: ['var(--ui-font)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', '"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      backgroundImage: {
        grad: 'linear-gradient(120deg,#007CB5 0%,#008BC7 100%)',
        'grad-soft': 'linear-gradient(120deg,rgba(0,124,181,.1),rgba(0,174,239,.08))',
        'grad-blue': 'linear-gradient(135deg,#007CB5,#40B9F5)',
        'grad-violet': 'linear-gradient(135deg,#007CB5,#008BC7)',
        'grad-magenta': 'linear-gradient(135deg,#008BC7,#00AEEF)',
        'grad-ochre': 'linear-gradient(135deg,#C69A3A,#e0b658)',
        'grad-vm': 'linear-gradient(135deg,#007CB5,#008BC7)',
        'grad-ok': 'linear-gradient(135deg,#2E9E6A,#5fd39a)',
        'grad-mute': 'linear-gradient(135deg,#304358,#526174)',
      },
      boxShadow: {
        soft: 'var(--ui-shadow-card)',
        card: 'var(--ui-shadow-card)',
        glow: '0 6px 16px rgba(0,124,181,.22)',
        glowSoft: '0 0 0 1px rgba(0,174,239,.12)',
        rail: '0 6px 16px rgba(0,124,181,.3)',
      },
    },
  },
  plugins: [],
};

export default config;
