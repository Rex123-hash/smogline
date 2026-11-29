import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, IBM_Plex_Sans_Devanagari, Source_Serif_4 } from "next/font/google";
import { LanguageProvider } from "@/features/i18n/LanguageProvider";
import { SiteFooter, SiteHeader } from "@/features/i18n/SiteChrome";
import "@/styles/globals.css";

// Fonts are downloaded at build time and served from this origin (no request to Google at runtime).
const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-source-serif", display: "swap" });
const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-plex-sans",
  display: "swap",
});
const deva = IBM_Plex_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "600"],
  variable: "--font-plex-deva",
  display: "swap",
  preload: false,
});
const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Smogline: a clean-air day planner for smog season",
  description:
    "Smogline turns the smog forecast into a family timetable, and shows how much cleaner air each choice buys you.",
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = { themeColor: "#faf7f2" };

// Every page renders per request so src/proxy.ts can give its scripts a fresh CSP nonce.
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${deva.variable} ${mono.variable}`}>
      <body>
        <LanguageProvider>
          <SiteHeader />
          <main id="main" className="page" tabIndex={-1}>
            {children}
          </main>
          <SiteFooter />
        </LanguageProvider>
      </body>
    </html>
  );
}
