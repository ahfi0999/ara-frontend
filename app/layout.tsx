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

// Timeline design faces, bundled so builds need no font network access:
// Instrument Sans for everything you read and press, Unbounded for titles and
// large figures, JetBrains Mono kept for record numbers in the CRM.
// Each is exposed as a CSS variable that tailwind.config and globals.css consume.
const instrumentSans = localFont({
  src: './fonts/instrument-sans.ttf',
  weight: '400 700',
  variable: '--font-sans',
  display: 'swap',
});
const unbounded = localFont({
  src: './fonts/unbounded.ttf',
  weight: '200 900',
  variable: '--font-display',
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
      className={`${instrumentSans.variable} ${unbounded.variable} ${jetbrainsMono.variable}`}
    >
      <body className="bg-canvas font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
