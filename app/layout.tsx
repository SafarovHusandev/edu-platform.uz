import type { Metadata } from 'next';
import { Geist_Mono, Onest, Unbounded } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/providers/theme-provider';
import { QueryProvider } from '@/providers/query-provider';
import { AuthProvider } from '@/providers/auth-provider';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';
import NextTopLoader from 'nextjs-toploader';
import Script from 'next/script';
import { TelegramWebAppGate } from '@/components/auth/telegram-webapp-gate';
import { TgWebBackButton } from '@/components/tg/tg-web-back-button';
import { SITE_URL } from '@/lib/config';
import { PageViewTracker } from '@/components/analytics/page-view-tracker';
import { Snowfall } from '@/components/effects/snowfall';

const onest = Onest({
  variable: '--font-onest',
  subsets: ['latin', 'cyrillic'],
});

// Sarlavhalar va katta raqamlar uchun (font-heading)
const unbounded = Unbounded({
  variable: '--font-display',
  subsets: ['latin', 'cyrillic'],
  weight: ['500', '600', '700'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Edu Platform — zamonaviy ta'lim platformasi",
    template: '%s · Edu Platform',
  },
  description:
    "Edu Platform — kurslar, testlar, kitoblar, sertifikatlar va mukofotlar bilan zamonaviy o'quv platformasi.",
  // Sarlavha va tavsif har sahifaning o'zinikidan olinadi
  openGraph: { type: 'website', siteName: 'Edu Platform', locale: 'uz_UZ' },
  twitter: { card: 'summary_large_image' },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="uz"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${onest.variable} ${unbounded.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {/* Telegram Mini App ichida ochilganda initData va WebApp API'si uchun */}
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <QueryProvider>
            <AuthProvider>
              <TooltipProvider delay={200}>
                <NextTopLoader showSpinner={false} />
                {children}
                <TelegramWebAppGate />
                <TgWebBackButton />
                <PageViewTracker />
                <Snowfall />
                <Toaster position="top-center" richColors closeButton />
              </TooltipProvider>
            </AuthProvider>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
