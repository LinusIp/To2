import type { Metadata, Viewport } from "next";
import "./globals.css";
import { brand } from "@/config/brand";
import OldBrowserBanner from "@/components/ui/OldBrowserBanner";
import A11yRoot from "@/components/a11y/A11yRoot";
import { t } from "@/i18n/uz";

export const metadata: Metadata = {
  title: `${brand.name} — ${t.meta.title}`,
  description: t.meta.description,
  applicationName: brand.name,
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: brand.themeColor,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="uz">
      <head>
        {/* fonts are self-hosted (globals.css @font-face, public/fonts): no Google Fonts at runtime */}
        <link rel="preload" href="/fonts/nunito/nunito-latin.woff2" as="font" type="font/woff2" crossOrigin="" />
        <link rel="preload" href="/fonts/outfit/outfit-latin.woff2" as="font" type="font/woff2" crossOrigin="" />
        {/* interim: Kalam (chalk UI captions) still comes from Google Fonts, as before v2, until its OFL woff2 is
            self-hosted at /fonts/kalam/kalam-700.woff2 (globals.css already prefers local + that file) */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Kalam:wght@700&display=swap" />
      </head>
      <body>
        {children}
        <OldBrowserBanner />
        <A11yRoot />
      </body>
    </html>
  );
}
