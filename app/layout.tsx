import "./globals.scss";
import { Suspense } from "react";
import { SiteHeader } from "@/app/components/SiteHeader";
import { ReferralCapture } from "@/app/components/referral/ReferralCapture";

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://region-club-faqs-offered.trycloudflare.com"),
  title: "SOL STRIKER by Sol Striker",
  description: "Predict the World Cup. 0.1 SOL to enter. 90% to prize pot, 10% to treasury.",
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/favicon.ico"],
  },
  openGraph: {
    title: "SOL STRIKER by Sol Striker",
    description: "Predict the World Cup. 0.1 SOL to enter. 90% to prize pot, 10% to treasury.",
    images: [{ url: "/android-chrome-512x512.png", width: 512, height: 512, alt: "Sol Striker icon" }],
  },
  twitter: {
    card: "summary",
    title: "SOL STRIKER by Sol Striker",
    description: "Predict the World Cup. 0.1 SOL to enter. 90% to prize pot, 10% to treasury.",
    images: ["/android-chrome-512x512.png"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Suspense fallback={null}>
          <ReferralCapture />
        </Suspense>
        {/* Global top header (no left sidebar) on every page. */}
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
