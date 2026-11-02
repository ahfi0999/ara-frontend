import { MantineThemeOverride } from '@mantine/core';

// Logo navy scale. Shade 7 is the exact ARA navy (#011a6e) used for primary actions.
const navy: [string, string, string, string, string, string, string, string, string, string] = [
  '#eef1fb',
  '#dfe4f6',
  '#bcc6ec',
  '#8e9ddc',
  '#5b6fc6',
  '#2f46ab',
  '#162f92',
  '#011a6e',
  '#011559',
  '#010f42',
];

const display = "var(--ui-display, 'Fiona Display'), sans-serif";

const theme: MantineThemeOverride = {
  colorScheme: 'light',
  fontFamily: "var(--ui-font, 'Fiona Sans'), sans-serif",
  fontFamilyMonospace: "var(--ui-mono, 'Fiona Mono'), monospace",
  fontSizes: { xs: '13px', sm: '15px', md: '16px', lg: '18px', xl: '20px' },
  headings: {
    fontFamily: display,
    fontWeight: 600,
    sizes: {
      h1: { fontSize: '40px', lineHeight: 1.05 },
      h2: { fontSize: '26px', lineHeight: 1.15 },
      h3: { fontSize: '19px', lineHeight: 1.25 },
      h4: { fontSize: '16px', lineHeight: 1.3 },
    },
  },
  primaryColor: 'blue',
  primaryShade: 7,
  colors: { blue: navy, indigo: navy },
  black: '#111322',
  spacing: { xs: '8px', sm: '12px', md: '16px', lg: '24px', xl: '32px' },
  breakpoints: { xs: '36em', sm: '48em', md: '62em', lg: '75em', xl: '88em' },
  radius: { xs: '8px', sm: '12px', md: '18px', lg: '24px', xl: '28px' },
  shadows: {
    xs: 'var(--ui-shadow-card)',
    sm: 'var(--ui-shadow-card)',
    md: 'var(--ui-shadow-raised)',
    lg: 'var(--ui-shadow-overlay)',
    xl: 'var(--ui-shadow-overlay)',
  },
  focusRing: 'auto',
  focusRingStyles: {
    styles: () => ({ outline: '2px solid var(--ui-focus)', outlineOffset: 3 }),
    resetStyles: () => ({ outline: 'none' }),
    inputStyles: () => ({
      borderColor: 'var(--ui-focus)',
      outline: '2px solid var(--ui-focus)',
      outlineOffset: 2,
    }),
  },
  respectReducedMotion: true,
  defaultRadius: 'sm',
  components: {
    Paper: {
      defaultProps: { shadow: 'xs', radius: 'lg', withBorder: true },
      styles: { root: { borderColor: 'var(--ui-border)' } },
    },
    Card: {
      defaultProps: { shadow: 'xs', radius: 'lg', withBorder: true },
      styles: { root: { borderColor: 'var(--ui-border)' } },
    },
    Button: {
      defaultProps: { radius: 'xl', size: 'sm' },
      styles: (_theme, _params, context: { variant?: string }) => ({
        root: {
          minHeight: 44,
          paddingLeft: 22,
          paddingRight: 22,
          fontWeight: 700,
          fontSize: 14.5,
          transition:
            'transform var(--ui-dur-fast) var(--ui-ease-spring), background-color var(--ui-dur-base) ease, border-color var(--ui-dur-base) ease, color var(--ui-dur-base) ease',
          // Outline buttons: white with a light warm border, navy on hover.
          ...(context?.variant === 'default'
            ? {
                borderColor: 'var(--ui-border)',
                color: 'var(--ui-text)',
                background: 'var(--ui-surface)',
                '&:hover': { borderColor: 'var(--ui-primary)', color: 'var(--ui-primary)', background: 'var(--ui-surface)' },
              }
            : {}),
        },
        // Primary buttons: a trailing icon sits in a small red circle.
        rightIcon:
          context?.variant === 'filled' || context?.variant === undefined
            ? {
                width: 26,
                height: 26,
                marginLeft: 10,
                marginRight: -12,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                background: 'var(--ui-signal)',
                color: '#ffffff',
                transition: 'transform var(--ui-dur-base) var(--ui-ease-out)',
                '& svg': { width: 15, height: 15 },
              }
            : {},
      }),
    },
    ActionIcon: { defaultProps: { size: 44, radius: 'xl' } },
    Input: {
      defaultProps: { radius: 'sm', size: 'sm' },
      styles: {
        // Light warm border; navy with a soft ring on focus.
        input: {
          minHeight: 46,
          fontSize: 15,
          background: 'var(--ui-surface)',
          borderColor: 'var(--ui-border)',
          transition: 'border-color var(--ui-dur-base) ease, box-shadow var(--ui-dur-base) ease',
          '&:hover': { borderColor: 'var(--ui-navy-line)' },
          '&:focus, &:focus-within': {
            borderColor: 'var(--ui-primary)',
            boxShadow: '0 0 0 4px var(--ui-primary-soft)',
          },
          '&::placeholder': { color: 'var(--ui-muted)' },
        },
      },
    },
    InputWrapper: {
      styles: {
        label: { fontSize: 15, fontWeight: 600, marginBottom: 6 },
        description: { color: 'var(--ui-muted)', fontSize: 13 },
        error: { color: 'var(--ui-danger)', fontSize: 13, marginTop: 6 },
      },
    },
    Text: {
      styles: (_theme, params) => ({
        root: params.color === 'dimmed' ? { color: 'var(--ui-muted)' } : {},
      }),
    },
    Title: {
      styles: { root: { letterSpacing: '-0.03em' } },
    },
    Badge: {
      defaultProps: { radius: 'xl', variant: 'light', size: 'lg' },
      styles: { root: { textTransform: 'none', fontWeight: 600, fontSize: 13 } },
    },
    Table: {
      defaultProps: { verticalSpacing: 'md', horizontalSpacing: 'md', highlightOnHover: true },
      styles: {
        root: {
          '& thead tr th': {
            background: 'transparent',
            color: 'var(--ui-muted)',
            fontSize: 12.5,
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            whiteSpace: 'nowrap',
            borderBottom: '1px solid var(--ui-border)',
          },
          '& tbody tr:hover': { background: '#fcfbf8' },
          '& tbody tr td': { fontSize: 15, borderColor: 'var(--ui-border)' },
          '& tbody tr': { transition: 'background-color var(--ui-dur-base) ease' },
        },
      },
    },
    // Pill tabs: a white rounded bar, the active tab a navy pill.
    Tabs: {
      defaultProps: { variant: 'pills', radius: 'xl' },
      styles: (_theme, params: { orientation?: string }) => ({
        tabsList:
          params.orientation === 'vertical'
            ? {}
            : {
                display: 'inline-flex',
                flexWrap: 'wrap',
                gap: 4,
                padding: 5,
                background: 'var(--ui-surface)',
                border: '1px solid var(--ui-border)',
                borderRadius: 999,
              },
        tab: {
          minHeight: 38,
          fontSize: 14,
          fontWeight: 600,
          color: 'var(--ui-text-2)',
          transition: 'background-color var(--ui-dur-base) ease, color var(--ui-dur-base) ease',
          '&:hover': { background: 'var(--ui-canvas)', color: 'var(--ui-primary)' },
          '&[data-active], &[data-active]:hover': { background: 'var(--ui-primary)', color: '#ffffff' },
        },
      }),
    },
    Pagination: {
      defaultProps: { radius: 'xl', color: 'blue', size: 'md' },
      styles: {
        control: {
          minWidth: 40,
          height: 40,
          fontWeight: 600,
          borderColor: 'var(--ui-border)',
          '&[data-active]': { background: 'var(--ui-primary)', borderColor: 'var(--ui-primary)' },
        },
      },
    },
    SegmentedControl: {
      defaultProps: { radius: 'xl' },
      styles: {
        root: { background: 'var(--ui-subtle)', padding: 4 },
        indicator: { background: 'var(--ui-primary)' },
        label: {
          fontWeight: 600,
          '&[data-active], &[data-active]:hover': { color: '#ffffff' },
        },
      },
    },
    Modal: {
      defaultProps: {
        centered: true,
        radius: 'xl',
        padding: 'xl',
        overlayProps: { opacity: 0.18, color: '#111322', blur: 6 },
        transitionProps: { transition: 'pop', duration: 220 },
        closeButtonProps: { 'aria-label': 'Close dialog' },
      },
      styles: {
        title: {
          fontFamily: display,
          fontSize: 22,
          fontWeight: 500,
          letterSpacing: '-0.03em',
        },
      },
    },
    Drawer: {
      defaultProps: {
        padding: 'xl',
        transitionProps: { duration: 260 },
        closeButtonProps: { 'aria-label': 'Close panel' },
      },
      styles: {
        title: { fontFamily: display, fontSize: 22, fontWeight: 500, letterSpacing: '-0.03em' },
      },
    },
    Menu: {
      defaultProps: {
        radius: 'lg',
        shadow: 'lg',
        transitionProps: { transition: 'pop-top-right' },
      },
      styles: {
        dropdown: {
          background: '#ffffff',
          border: '1px solid rgba(255,255,255,.85)',
          '@supports (backdrop-filter: blur(12px))': {
            background: 'rgba(255,255,255,.92)',
            backdropFilter: 'blur(12px)',
          },
        },
        item: { borderRadius: 12, fontSize: 15, minHeight: 40 },
      },
    },
    Popover: { defaultProps: { radius: 'lg', shadow: 'lg' } },
    Tooltip: {
      defaultProps: { radius: 'md', color: 'dark', withArrow: true },
      styles: { tooltip: { background: '#111322', fontSize: 13 } },
    },
    // Confirmation messages: dark, compact, bottom-right (set in pages/_app.tsx).
    Notification: {
      defaultProps: { radius: 'lg', withBorder: false },
      styles: {
        root: {
          background: '#111322',
          boxShadow: '0 18px 40px rgba(17, 19, 34, 0.25)',
          paddingTop: 14,
          paddingBottom: 14,
        },
        title: { color: '#ffffff', fontWeight: 600 },
        description: { color: 'rgba(255, 255, 255, 0.82)' },
        closeButton: { color: 'rgba(255, 255, 255, 0.7)', '&:hover': { background: 'rgba(255, 255, 255, 0.1)' } },
      },
    },
    Alert: { defaultProps: { radius: 'lg' } },
    Skeleton: { defaultProps: { radius: 'sm' } },
    Loader: { defaultProps: { size: 'sm', role: 'status', 'aria-label': 'Loading' } },
    Progress: {
      defaultProps: { radius: 'xl', color: 'blue' },
      styles: { root: { background: 'var(--ui-subtle)' } },
    },
    Checkbox: { defaultProps: { radius: 'sm' } },
    Switch: { defaultProps: { radius: 'xl' } },
  },
};
export default theme;
