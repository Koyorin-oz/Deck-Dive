import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, VT323 } from "next/font/google";
import { cookies, headers } from "next/headers";
import { Scene } from "@/components/sea/scene";
import { Sprite } from "@/components/sea/sprite";
import { Chrome } from "@/components/site/chrome";
import { Toaster } from "@/components/ui/sonner";
import { pickLocale } from "@/lib/i18n/messages";
import { I18nProvider, LOCALE_COOKIE } from "@/lib/i18n/provider";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const vt323 = VT323({ variable: "--font-vt323", subsets: ["latin", "latin-ext"], weight: "400" });

const siteHost = process.env.SITE_URL ?? process.env.VERCEL_PROJECT_PRODUCTION_URL;
const siteUrl = siteHost ? new URL(siteHost.startsWith("http") ? siteHost : `https://${siteHost}`) : undefined;

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: "DeckDive · plonge dans tes cours",
  description:
    "Dépose jusqu'à 5 PowerPoint de cours, défie ta classe sur des questions chronométrées, et repars avec ta fiche de révision.",
  openGraph: {
    title: "DeckDive · plonge dans tes cours",
    description: "Le quiz de révision multijoueur tiré de tes propres slides.",
    type: "website",
    siteName: "DeckDive",
    url: "/",
  },
};

export const viewport: Viewport = {
  themeColor: "#050a14",
};

function Boot() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4">
      <Sprite id="angler" size={72} className="animate-bob" />
      <p className="animate-blink font-display text-2xl tracking-[0.3em] text-drift">descente…</p>
    </div>
  );
}

/** Reads the visitor's language at request time; everything above it is static. */
async function Shell({ children }: { children: React.ReactNode }) {
  const [jar, head] = await Promise.all([cookies(), headers()]);
  const locale = pickLocale(jar.get(LOCALE_COOKIE)?.value, head.get("accept-language"));
  return (
    <I18nProvider initialLocale={locale}>
      <Chrome />
      <main className="flex flex-1 flex-col">{children}</main>
      <Toaster />
    </I18nProvider>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} ${vt323.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <Scene />
        <Suspense fallback={<Boot />}>
          <Shell>{children}</Shell>
        </Suspense>
        <div aria-hidden className="vignette" />
        <div aria-hidden className="scanlines" />
      </body>
    </html>
  );
}
