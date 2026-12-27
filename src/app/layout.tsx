import type { Metadata, Viewport } from "next";
import {
  Fraunces,
  Noto_Sans,
  Noto_Sans_Arabic,
  Noto_Sans_Bengali,
  Noto_Sans_Devanagari,
  Noto_Sans_Gujarati,
  Noto_Sans_Gurmukhi,
  Noto_Sans_JP,
  Noto_Sans_Kannada,
  Noto_Sans_Malayalam,
  Noto_Sans_Oriya,
  Noto_Sans_SC,
  Noto_Sans_Tamil,
  Noto_Sans_Telugu,
  Noto_Nastaliq_Urdu,
  Source_Sans_3,
} from "next/font/google";
import { APP_NAME } from "@/lib/brand";
import "./globals.css";

const sourceSans = Source_Sans_3({
  variable: "--font-sans",
  subsets: ["latin"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

const notoSans = Noto_Sans({ subsets: ["latin", "cyrillic"], weight: ["400", "600"], variable: "--font-noto", preload: false, display: "swap" });
const notoDeva = Noto_Sans_Devanagari({ subsets: ["devanagari"], weight: ["400", "600"], variable: "--font-deva", preload: false, display: "swap" });
const notoBengali = Noto_Sans_Bengali({ subsets: ["bengali"], weight: ["400", "600"], variable: "--font-bengali", preload: false, display: "swap" });
const notoTelugu = Noto_Sans_Telugu({ subsets: ["telugu"], weight: ["400", "600"], variable: "--font-telugu", preload: false, display: "swap" });
const notoTamil = Noto_Sans_Tamil({ subsets: ["tamil"], weight: ["400", "600"], variable: "--font-tamil", preload: false, display: "swap" });
const notoGujarati = Noto_Sans_Gujarati({ subsets: ["gujarati"], weight: ["400", "600"], variable: "--font-gujarati", preload: false, display: "swap" });
const notoKannada = Noto_Sans_Kannada({ subsets: ["kannada"], weight: ["400", "600"], variable: "--font-kannada", preload: false, display: "swap" });
const notoMalayalam = Noto_Sans_Malayalam({ subsets: ["malayalam"], weight: ["400", "600"], variable: "--font-malayalam", preload: false, display: "swap" });
const notoOriya = Noto_Sans_Oriya({ subsets: ["oriya"], weight: ["400", "600"], variable: "--font-oriya", preload: false, display: "swap" });
const notoGurmukhi = Noto_Sans_Gurmukhi({ subsets: ["gurmukhi"], weight: ["400", "600"], variable: "--font-gurmukhi", preload: false, display: "swap" });
const notoUrdu = Noto_Nastaliq_Urdu({ subsets: ["arabic"], weight: ["400", "600"], variable: "--font-urdu", preload: false, display: "swap" });
const notoArabic = Noto_Sans_Arabic({ subsets: ["arabic"], weight: ["400", "600"], variable: "--font-arabic", preload: false, display: "swap" });
const notoSc = Noto_Sans_SC({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-sc", preload: false, display: "swap" });
const notoJp = Noto_Sans_JP({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-jp", preload: false, display: "swap" });
const scriptFontClass = [
  notoSans,
  notoDeva,
  notoBengali,
  notoTelugu,
  notoTamil,
  notoGujarati,
  notoKannada,
  notoMalayalam,
  notoOriya,
  notoGurmukhi,
  notoUrdu,
  notoArabic,
  notoSc,
  notoJp,
]
  .map((font) => font.variable)
  .join(" ");

export const metadata: Metadata = {
  title: `${APP_NAME} — Vedic kundli`,
  description:
    "Cast a Lahiri sidereal kundli from date, exact time, and birth place, then ask about rashi, nakshatra, dasha, and remedies.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: APP_NAME,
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
    <html lang="en" className={`${sourceSans.variable} ${fraunces.variable} ${scriptFontClass} h-full antialiased`}>
      <head>
        <meta property="og:title" content={APP_NAME} />
        <meta property="og:image" content="/og.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
      </head>
      <body className="naksha-shell min-h-full font-sans text-[#f7f1e8]">{children}</body>
    </html>
  );
}
