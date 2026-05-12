import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ThemeProvider, themeInitScript } from '@/components/theme/ThemeProvider';
import { Toaster } from '@/components/ui/toaster';
import { StoreProvider } from '@/store/StoreProvider';

export const metadata: Metadata = {
  title: 'TripKar — Travel Stories & Tourism Packages',
  description:
    "India's travel-first social network and customizable tourism marketplace. Share trips, discover packages, plan together.",
  applicationName: 'TripKar',
  keywords: ['travel', 'india', 'tourism', 'packages', 'social', 'trips', 'agency'],
  authors: [{ name: 'TripKar' }],
  // PWA / App Store metadata
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'TripKar',
  },
  formatDetection: {
    telephone: false,
  },
  openGraph: {
    type: 'website',
    siteName: 'TripKar',
    title: 'TripKar — Travel Stories & Tourism Packages',
    description: "India's travel social network. Share trips, book packages.",
  },
};

/**
 * Viewport export — separate from Metadata per Next.js 14+ recommendation.
 * themeColor drives the status bar tint on mobile (both iOS Safari and Android Chrome).
 * width=device-width, initial-scale=1 prevents auto-zoom on form focus on some Android devices.
 * viewport-fit=cover enables content to extend under iPhone notch / Dynamic Island.
 */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,       // prevent double-tap zoom (native app feel)
  userScalable: false,
  viewportFit: 'cover',  // full bleed behind notch (Capacitor)
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#1a1f2e' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/*
         * Pre-hydration theme bootstrap — reads localStorage BEFORE React hydrates
         * to avoid FOUC. Fully literal so it's safe to inline.
         */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {/* PWA manifest */}
        <link rel="manifest" href="/manifest.json" />
        {/* iOS Safari home-screen icon */}
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
        {/* Splash screen color */}
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body className="min-h-screen antialiased">
        <ThemeProvider>
          <StoreProvider>
            {children}
            <Toaster />
          </StoreProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
