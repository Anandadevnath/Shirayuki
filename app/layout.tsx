import type { Metadata, Viewport } from "next";
import { Manrope, Plus_Jakarta_Sans, Space_Grotesk, Zen_Kaku_Gothic_New } from "next/font/google";
import "./globals.css";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { Nav } from "@/components/layout/Nav";
import { Footer } from "@/components/layout/Footer";
import { RootEffects } from "@/components/layout/RootEffects";
import { TrackingProvider } from "@/components/layout/TrackingProvider";
import { SettingsApplier } from "@/components/layout/SettingsApplier";
import { BackToTop } from "@/components/ui/BackToTop";
import { ToastViewport } from "@/components/ui/ToastViewport";
import { AuthSessionProvider } from "@/components/layout/AuthSessionProvider";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});
const grotesk = Space_Grotesk({
  variable: "--font-grotesk",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});
const zen = Zen_Kaku_Gothic_New({
  variable: "--font-zen",
  subsets: ["latin"],
  weight: ["500", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Sode no Shirayuki — Anime, in pure focus",
    template: "%s · Shirayuki",
  },
  description:
    "A premium anime streaming experience with the cold elegance of fresh snow. Browse, discover, and watch with skip-intro, continue-watching, and a player that just works.",
  applicationName: "Sode no Shirayuki",
  icons: {
    icon: "/icon.png",
    shortcut: "/icon.png",
    apple: "/apple-icon.png",
  },
  openGraph: {
    title: "Sode no Shirayuki",
    description: "Anime, in pure focus.",
    type: "website",
  },
};

const PRECONNECT_HOSTS = [
  "https://anizara.store",
  "https://cdn.anizara.store",
  "https://anipixcdn.co",
];
const DNS_PREFETCH_HOSTS = [
  "https://cdn.anizone.tv",
  "https://asiancdn.com",
];

export const viewport: Viewport = {
  themeColor: "#0E1116",
  colorScheme: "dark",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${jakarta.variable} ${manrope.variable} ${grotesk.variable} ${zen.variable}`}
      suppressHydrationWarning
    >
      <head>
        {PRECONNECT_HOSTS.map((href) => (
          <link key={href} rel="preconnect" href={href} crossOrigin="anonymous" />
        ))}
        {DNS_PREFETCH_HOSTS.map((href) => (
          <link key={href} rel="dns-prefetch" href={href} />
        ))}
      </head>
      <body className="min-h-dvh overflow-x-clip antialiased">
        <MotionProvider>
          <AuthSessionProvider>
            <TrackingProvider />
            <SettingsApplier />
            <RootEffects />
            <ToastViewport />
            <BackToTop />
          <a href="#main" className="skip-link">Skip to content</a>
          <Nav />
          <main id="main" tabIndex={-1} className="page-shell page-container relative w-full outline-none">
            <div className="mx-auto w-full max-w-[1460px] px-4 pb-24 sm:px-6 lg:px-8">
              {children}
            </div>
          </main>
          <Footer />
          </AuthSessionProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
