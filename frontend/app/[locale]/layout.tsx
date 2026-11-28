import type { Metadata, Viewport } from "next";
import { Anek_Bangla, Hind_Siliguri, Instrument_Sans, Noto_Sans_Arabic, Schibsted_Grotesk } from "next/font/google";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { isLocale, locales, rtlLocales } from "@/i18n/routing";
import { MotionProvider } from "@/components/Motion";
import { RevealController } from "@/components/Reveal";
import { ServiceWorker } from "@/components/ServiceWorker";
import { SmoothScroll } from "@/components/SmoothScroll";
import { motionArmScript, revealArmScript } from "@/lib/reveal"; // server-safe: no "use client"
import "../globals.css";

// next/font downloads these at build time and serves them from this site. `subsets` only picks what is preloaded;
// latin-ext (Haitian Creole, Spanish) still loads by unicode-range when a page needs it.
const instrument = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument", display: "swap" });
const schibsted = Schibsted_Grotesk({ subsets: ["latin"], variable: "--font-schibsted", display: "swap" });
const hind = Hind_Siliguri({ subsets: ["bengali"], weight: ["400", "600", "700"], variable: "--font-hind", display: "swap", preload: false });
const anek = Anek_Bangla({ subsets: ["bengali"], variable: "--font-anek", display: "swap", preload: false });
const arabic = Noto_Sans_Arabic({ subsets: ["arabic"], variable: "--font-arabic", display: "swap", preload: false });
const fonts = [instrument, schibsted, hind, anek, arabic].map((f) => f.variable).join(" ");

const themeScript = `(function(){try{var q=new URLSearchParams(location.search).get('theme');var t=q||localStorage.getItem('theme');if(t==='light'||t==='dark'){document.documentElement.setAttribute('data-theme',t)}}catch(e){}})();`;

export const metadata: Metadata = {
  title: "Rootline",
  description: "One shared, safe record for immigrant families, their legal help and their employers.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F3F6F5" }, { media: "(prefers-color-scheme: dark)", color: "#0A141B" }],
};

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const messages = await getMessages();
  return (
    <html lang={locale} dir={rtlLocales.includes(locale) ? "rtl" : "ltr"} className={fonts} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript + revealArmScript + motionArmScript }} />
      </head>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <MotionProvider>{children}</MotionProvider>
          <RevealController />
          <SmoothScroll />
          <ServiceWorker />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
