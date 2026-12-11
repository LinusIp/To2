import type { Metadata, Viewport } from "next";
import "./globals.css";
import { brand } from "@/config/brand";
import OldBrowserBanner from "@/components/ui/OldBrowserBanner";
import A11yRoot from "@/components/a11y/A11yRoot";
import TabShell from "@/components/ui/TabShell";
import { t } from "@/i18n/uz";

export const metadata: Metadata = {
  title: `${brand.name} — ${t.meta.title}`,
  description: t.meta.description,
  applicationName: brand.name,
  manifest: "/manifest.webmanifest",
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }] },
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
      </head>
      <body>
        {/* the app chrome (sidebar / tab bar / toasts), mounted once and chosen per route — pages render only content */}
        <TabShell>{children}</TabShell>
        <OldBrowserBanner />
        <A11yRoot />
      </body>
    </html>
  );
}
