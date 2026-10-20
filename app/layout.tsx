import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import '../styles/fiona-system.css';
import { browserIcon, browserTitle } from '../lib/branding';

export const metadata: Metadata = {
  title: browserTitle,
  description: 'Ara Solutions learning management system',
  icons: { icon: { url: browserIcon, type: 'image/png' } },
};

// The design system is drawn in these three faces — Inter Tight for body,
// Instrument Serif for display headings, JetBrains Mono for the uppercase
// labels (.mono-cap: ADVISOR, RATING, TODAY · 12 JUL, LEAD-####). They were
// dropped when Next 15 rejected the old CSS @import, which left the whole app
// falling back to the system stack and looking heavier than the mockups.
// Bundled fonts avoid a network dependency during builds and expose
// exposes each as a CSS variable that tailwind.config + globals.css consume.
const interTight = localFont({
  src: './fonts/inter-tight.ttf',
  weight: '100 900',
  variable: '--font-sans',
  display: 'swap',
});
const instrumentSerif = localFont({
  src: './fonts/instrument-serif.ttf',
  weight: '400',
  variable: '--font-serif',
  display: 'swap',
});
const jetbrainsMono = localFont({
  src: './fonts/jetbrains-mono.ttf',
  weight: '100 800',
  variable: '--font-mono',
  display: 'swap',
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Authentication is inherited from the live Beta session.
  return (
    <html
      lang="en"
      className={`${interTight.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable}`}
    >
      <body className="bg-canvas font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
