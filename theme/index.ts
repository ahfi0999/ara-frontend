import { MantineThemeOverride } from '@mantine/core';

const fionaPalette: [string, string, string, string, string, string, string, string, string, string] = [
  '#EDF8FE', '#DFF3FD', '#BBE7FA', '#8ED6F8', '#40B9F5',
  '#00AEEF', '#007CB5', '#006C9D', '#07577D', '#103B54',
];

const theme: MantineThemeOverride = {
  colorScheme: 'light',
  fontFamily: "var(--fiona-body, 'Fiona Sans'), sans-serif",
  fontFamilyMonospace: "var(--fiona-label, 'Fiona Mono'), monospace",
  fontSizes: { xs: '11px', sm: '13px', md: '14px', lg: '16px', xl: '18px' },
  headings: {
    fontFamily: "var(--fiona-display, 'Fiona Display'), serif",
    fontWeight: 400,
  },
  primaryColor: 'indigo',
  primaryShade: 6,
  colors: {
    violet: fionaPalette,
    grape: fionaPalette,
    pink: fionaPalette,
    indigo: [
      '#EDF8FE',
      '#DFF3FD',
      '#BBE7FA',
      '#8ED6F8',
      '#40B9F5',
      '#00AEEF',
      '#007CB5',
      '#006C9D',
      '#07577D',
      '#103B54',
    ],
  },
  radius: {
    xs: '4px',
    sm: '8px',
    md: '12px',
    lg: '16px',
    xl: '24px',
  },
  shadows: {
    xs: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
    sm: '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)',
    md: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
    lg: '0 10px 15px -3px rgba(0, 0, 0, 0.07), 0 4px 6px -2px rgba(0, 0, 0, 0.04)',
    xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
  },
  components: {
    Paper: {
      defaultProps: {
        shadow: 'sm',
        radius: 'md',
        withBorder: true,
      },
    },
    Button: {
      defaultProps: {
        radius: 'sm',
      },
      styles: (_theme, params, context) => ({
        root: {
          fontWeight: 600,
          ...((context.variant === 'filled') && (!params.color || ['blue', 'indigo', 'cyan'].includes(params.color)) ? {
            background: 'linear-gradient(180deg, #0095d0, #007cb5)',
            borderColor: '#007cb5',
            color: '#fff',
            boxShadow: '0 1px 0 #07577d, 0 3px 7px rgba(0,124,181,.10)',
          } : {}),
        },
      }),
    },
    Badge: {
      defaultProps: {
        radius: 'xl',
      },
    },
  },
};

export default theme;
