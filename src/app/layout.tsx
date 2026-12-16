import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";
import "./globals.css";

const SITE = "https://www.tklm.live";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: {
    default: `${BRAND.name} — تدرّب على الإنجليزية بصوتك`,
    template: `%s · ${BRAND.name}`,
  },
  description: BRAND.tagline,
  keywords: [
    "تعلم الإنجليزية",
    "محادثة إنجليزية",
    "ممارسة الإنجليزية",
    "تحدث الإنجليزية",
    "مدرب إنجليزي",
  ],
  // بدون هذي، الرابط ينشارك في واتساب وتويتر بدون صورة ولا وصف
  openGraph: {
    type: "website",
    locale: "ar_SA",
    url: SITE,
    siteName: BRAND.name,
    title: `${BRAND.name} — تدرّب على الإنجليزية بصوتك`,
    description: BRAND.tagline,
    images: [
      {
        url: "/banner-1600.jpg",
        width: 1600,
        height: 900,
        alt: BRAND.tagline,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND.name} — تدرّب على الإنجليزية بصوتك`,
    description: BRAND.tagline,
    images: ["/banner-1600.jpg"],
  },
  robots: { index: true, follow: true },
};

export const viewport = {
  themeColor: "#080b18",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Readex+Pro:wght@200;300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
