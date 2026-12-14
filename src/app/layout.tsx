import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { auth } from "@/lib/auth";
import AuthProvider from "@/components/auth-provider";
import ThemeProvider from "@/components/theme-provider";
import TabBar from "@/components/tab-bar";
import PageTransition from "@/components/page-transition";
import OnboardingGate from "@/components/onboarding-gate";
import NavHistory from "@/components/nav-history";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "POznaj — Nudisz się? Nie dziś.",
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION,
  },
  manifest: "/manifest.json",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: SITE_NAME },
  openGraph: {
    type: "website",
    locale: "pl_PL",
    siteName: SITE_NAME,
    url: "/",
    title: "POznaj — Nudisz się? Nie dziś.",
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "POznaj — Nudisz się? Nie dziś.",
    description: SITE_DESCRIPTION,
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  return (
    <html lang="pl" className="h-full">
      <head>
        <meta name="theme-color" content="#1A1B20" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <link rel="icon" type="image/svg+xml" href="/icon.svg" />
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/icon-180.png" />
        {/* Self-hosted brand fonts: preload the two faces that paint first. */}
        <link rel="preload" href="/fonts/inter-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/instrument-serif-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />

      </head>
      <body className="h-full overflow-hidden">
        <a href="#main-content" className="pz-skip-link">Przejdź do treści</a>
        <div className="pz-stage">
          <ThemeProvider>
            <AuthProvider session={session}>
              <OnboardingGate />
              <NavHistory />
              <PageTransition><div id="main-content" role="main">{children}</div></PageTransition>
              <TabBar />
              <Analytics />
              <SpeedInsights />
            </AuthProvider>
          </ThemeProvider>
        </div>
      </body>
    </html>
  );
}
