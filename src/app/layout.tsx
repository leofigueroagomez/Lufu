import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Footer, Header, ResponsibleBar } from "@/components/site";
import { Analytics } from "@/components/analytics";
import { SITE } from "@/lib/site";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${SITE.name} — ${SITE.tagline}`, template: `%s · ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: ["pronósticos Liga MX", "picks Liga MX", "apuestas deportivas México", "BTTS", "Over 2.5", "Liga MX Femenil", "valor esperado", "edge apuestas", "CLV"],
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: SITE.locale, siteName: SITE.name, url: siteUrl, title: SITE.name, description: SITE.description },
  twitter: { card: "summary_large_image", site: SITE.twitter, title: SITE.name, description: SITE.description },
  robots: { index: true, follow: true },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#0d2b1e", width: "device-width", initialScale: 1 };

const orgJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE.name,
  url: siteUrl,
  logo: `${siteUrl}/icon.svg`,
  sameAs: [SITE.instagram, SITE.tiktok],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-MX" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <ResponsibleBar />
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
        <Analytics
          meta={process.env.NEXT_PUBLIC_META_PIXEL_ID}
          tiktok={process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID}
          ga4={process.env.NEXT_PUBLIC_GA4_ID}
        />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }} />
      </body>
    </html>
  );
}
