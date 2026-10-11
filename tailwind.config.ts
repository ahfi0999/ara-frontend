import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./features/lead-management/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#101C30", 2: "#304358" },
        // `ink: { 2: … }` only ever generated `text-ink-2`, but the codebase has
        // always written `text-ink2` (207 usages) — which Tailwind emitted no rule
        // for, so every "secondary" text silently fell back to inherited full-ink.
        // Aliasing it here fixes them all at once; `text-ink-2` keeps working too.
        ink2: "#304358",
        mute: "#526174",
        hint: "#8899AB",
        paper: "#FFFFFF",
        canvas: "#F5FAFD",
        warm: "#FFFFFF",
        warm2: "#E4F5FD",
        rule: "#DCEAF2",
        rule2: "#C4DCE9",
        brand: {
          blue: "#007CB5",
          violet: "#008BC7",
          magenta: "#00AEEF",
          ochre: "#C69A3A",
        },
        state: {
          ok: "#2E9E6A",
          warn: "#D9534F",
          amber: "#E08A1E",
        },
      },
      fontFamily: {
        // The var() is populated by next/font in layout.tsx; the rest of each
        // list is the fallback used before the font swaps in (display: "swap").
        sans: ["var(--font-sans)", '"Inter Tight"', "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", '"Instrument Serif"', "Georgia", "serif"],
        mono: ["var(--font-mono)", '"JetBrains Mono"', "ui-monospace", "monospace"],
      },
      backgroundImage: {
        grad: "linear-gradient(120deg,#007CB5 0%,#008BC7 100%)",
        "grad-soft":
          "linear-gradient(120deg,rgba(0,124,181,.1),rgba(0,174,239,.08))",
        "grad-blue": "linear-gradient(135deg,#007CB5,#40B9F5)",
        "grad-violet": "linear-gradient(135deg,#007CB5,#008BC7)",
        "grad-magenta": "linear-gradient(135deg,#008BC7,#00AEEF)",
        "grad-ochre": "linear-gradient(135deg,#C69A3A,#e0b658)",
        "grad-vm": "linear-gradient(135deg,#007CB5,#008BC7)",
        "grad-ok": "linear-gradient(135deg,#2E9E6A,#5fd39a)",
        "grad-mute": "linear-gradient(135deg,#304358,#526174)",
      },
      boxShadow: {
        soft: "0 12px 40px rgba(14,10,20,.06)",
        card: "0 14px 34px rgba(14,10,20,.08)",
        glow: "0 6px 16px rgba(0,124,181,.22)",
        glowSoft: "0 0 0 1px rgba(0,174,239,.12)",
        rail: "0 6px 16px rgba(0,124,181,.3)",
      },
    },
  },
  plugins: [],
};

export default config;
