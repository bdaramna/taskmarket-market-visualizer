import localFont from 'next/font/local';
import './globals.css';

// The brand kit's fonts, self-hosted (subset to Latin by .github/workflows/fonts.yml),
// so a build never depends on a font service.
// Body text uses 'optional': it paints at once in the metric-matched fallback and never
// re-flows, which keeps a phone's largest paint early; the font is preloaded and used
// whenever it arrives in time (almost always, and always once cached).
const inter = localFont({
  src: './fonts/InterTight-500-700-latin.woff2', weight: '500 700', variable: '--font-body', display: 'optional',
  fallback: ['system-ui', 'Arial', 'sans-serif'],
});
const serif = localFont({
  src: [
    { path: './fonts/InstrumentSerif-Regular-latin.woff2', style: 'normal', weight: '400' },
    { path: './fonts/InstrumentSerif-Italic-latin.woff2', style: 'italic', weight: '400' },
  ],
  variable: '--font-serif', display: 'swap', fallback: ['Georgia', 'serif'],
});
const mono = localFont({ src: './fonts/DepartureMono-Regular.woff2', variable: '--font-mono', display: 'swap', fallback: ['ui-monospace', 'monospace'] });

function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return 'http://localhost:3000';
}

export const metadata = {
  metadataBase: new URL(siteUrl()),
  title: 'Taskmarket, live: a market visualizer',
  description: 'A live picture of Taskmarket on Tempo and Base: where reward money goes, who posts, how crowded tasks are, and when the market is busy. Made for a paid Taskmarket bounty; not an official Taskmarket product.',
  openGraph: {
    title: 'Taskmarket, live',
    description: 'Where the reward money goes, who posts the work, and when the market is busy. Public data, refreshed on the server.',
    images: [{ url: '/og/flow', width: 1200, height: 630 }],
    type: 'website',
  },
  twitter: { card: 'summary_large_image', images: ['/og/flow'] },
  icons: { icon: '/brand/taskmarket-mark.png' },
};

export const viewport = { themeColor: '#12100E', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${serif.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
