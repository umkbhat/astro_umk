import type { Metadata, Viewport } from "next";
import { Fraunces, Source_Sans_3 } from "next/font/google";
import "./globals.css";

const sourceSans = Source_Sans_3({
  variable: "--font-sans",
  subsets: ["latin"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Naksha — Vedic kundli",
  description:
    "Cast a Lahiri sidereal kundli from date, exact time, and birth place, then ask about rashi, nakshatra, dasha, and remedies.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Naksha",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f6f0e6",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sourceSans.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#f6f0e6] font-sans text-[#2a2118]">{children}</body>
    </html>
  );
}
