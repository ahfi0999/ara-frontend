import { MantineThemeOverride } from '@mantine/core';

const brand: [string, string, string, string, string, string, string, string, string, string] = [
  '#edf8fe',
  '#dff3fd',
  '#bbe7fa',
  '#8ed6f8',
  '#40b9f5',
  '#00aeef',
  '#007cb5',
  '#006c9d',
  '#07577d',
  '#103b54',
];
const theme: MantineThemeOverride = {
  colorScheme: 'light',
  fontFamily: "var(--ui-font, 'Fiona Sans'), sans-serif",
  fontFamilyMonospace: "var(--ui-mono, 'Fiona Mono'), monospace",
  fontSizes: { xs: '12px', sm: '14px', md: '16px', lg: '18px', xl: '20px' },
  headings: {
    fontFamily: "var(--ui-font, 'Fiona Sans'), sans-serif",
    fontWeight: 600,
    sizes: {
      h1: { fontSize: '30px', lineHeight: 1.3 },
      h2: { fontSize: '24px', lineHeight: 1.3 },
      h3: { fontSize: '20px', lineHeight: 1.4 },
    },
  },
  primaryColor: 'blue',
  primaryShade: 7,
  colors: { blue: brand, indigo: brand },
  spacing: { xs: '8px', sm: '12px', md: '16px', lg: '24px', xl: '32px' },
  breakpoints: { xs: '36em', sm: '48em', md: '62em', lg: '75em', xl: '88em' },
  radius: { xs: '4px', sm: '8px', md: '12px', lg: '16px', xl: '24px' },
  shadows: {
    xs: 'var(--ui-shadow-card)',
    sm: 'var(--ui-shadow-card)',
    md: 'var(--ui-shadow-overlay)',
    lg: 'var(--ui-shadow-overlay)',
    xl: 'var(--ui-shadow-overlay)',
  },
  focusRing: 'auto',
  focusRingStyles: {
    styles: () => ({ outline: '3px solid var(--ui-focus)', outlineOffset: 3 }),
    resetStyles: () => ({ outline: 'none' }),
    inputStyles: () => ({
      borderColor: 'var(--ui-focus)',
      outline: '3px solid var(--ui-focus)',
      outlineOffset: 2,
    }),
  },
  respectReducedMotion: true,
  components: {
    Paper: {
      defaultProps: { shadow: 'xs', radius: 'md', withBorder: true },
      styles: { root: { borderColor: 'var(--ui-border)' } },
    },
    Button: {
      defaultProps: { radius: 'sm', size: 'sm' },
      styles: { root: { minHeight: 40, fontWeight: 600 } },
    },
    ActionIcon: { defaultProps: { size: 40, radius: 'sm' } },
    Input: {
      defaultProps: { radius: 'sm', size: 'sm' },
      styles: {
        input: {
          minHeight: 40,
          borderColor: 'var(--ui-input-border)',
          '&:focus': { borderColor: 'var(--ui-focus)' },
          '&::placeholder': { color: 'var(--ui-muted)' },
        },
      },
    },
    InputWrapper: {
      styles: {
        label: { fontSize: 14, fontWeight: 600, marginBottom: 4 },
        description: { color: 'var(--ui-muted)', fontSize: 12 },
        error: { color: 'var(--ui-danger)', fontSize: 12, marginTop: 4 },
      },
    },
    Text: {
      styles: (_theme, params) => ({
        root: params.color === 'dimmed' ? { color: 'var(--ui-muted)' } : {},
      }),
    },
    Badge: {
      defaultProps: { radius: 'xl', variant: 'light' },
      styles: { root: { textTransform: 'none', fontWeight: 600 } },
    },
    Table: {
      defaultProps: { verticalSpacing: 'sm', horizontalSpacing: 'md', highlightOnHover: true },
      styles: {
        root: {
          '& thead tr th': {
            background: 'var(--ui-subtle)',
            color: 'var(--ui-muted)',
            fontSize: 12,
            fontWeight: 600,
          },
          '& tbody tr td': { fontSize: 14, borderColor: 'var(--ui-border)' },
        },
      },
    },
    Modal: {
      defaultProps: {
        centered: true,
        radius: 'lg',
        padding: 'lg',
        closeButtonProps: { 'aria-label': 'Close dialog' },
      },
      styles: { title: { fontSize: 20, fontWeight: 600 } },
    },
    Drawer: {
      defaultProps: { padding: 'lg', closeButtonProps: { 'aria-label': 'Close panel' } },
      styles: { title: { fontSize: 20, fontWeight: 600 } },
    },
    Notification: {
      defaultProps: { radius: 'md', withBorder: true },
      styles: { description: { color: 'var(--ui-text)' } },
    },
    Alert: { defaultProps: { radius: 'md' } },
    Skeleton: { defaultProps: { radius: 'sm' } },
    Loader: { defaultProps: { size: 'sm', role: 'status', 'aria-label': 'Loading' } },
    Tabs: { styles: { tab: { minHeight: 40 } } },
  },
};
export default theme;
