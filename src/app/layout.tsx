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
  themeColor: "#120e18",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sourceSans.variable} ${fraunces.variable} h-full antialiased`}>
      <body className="naksha-shell min-h-full font-sans text-[#f7f1e8]">{children}</body>
    </html>
  );
}
