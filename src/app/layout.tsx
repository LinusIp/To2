import type { Metadata, Viewport } from "next";
import "./globals.css";
import { brand } from "@/config/brand";
import OldBrowserBanner from "@/components/ui/OldBrowserBanner";
import A11yRoot from "@/components/a11y/A11yRoot";
import TabShell from "@/components/ui/TabShell";
import { INSTALL_CAPTURE_JS } from "@/lib/client/install";
import { t } from "@/i18n/uz";

export const metadata: Metadata = {
  title: `${brand.name} — ${t.meta.title}`,
  description: t.meta.description,
  applicationName: brand.name,
  manifest: "/manifest.webmanifest",
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }], apple: [{ url: "/app/apple-touch-icon.png", sizes: "180x180" }] },
  appleWebApp: { capable: true, title: brand.name, statusBarStyle: "default" },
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
        {/* keeps the browser's "install" event for the home card (lib/client/install.ts); it can fire before React loads */}
        <script dangerouslySetInnerHTML={{ __html: INSTALL_CAPTURE_JS }} />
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
