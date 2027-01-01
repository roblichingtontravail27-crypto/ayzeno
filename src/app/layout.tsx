import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Orbitron } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "../context/LanguageContext";
import { AuthProvider } from "../context/AuthContext";
import PwaRegister from "../components/PwaRegister";
import ChatWidget from "../components/ChatWidget";
import VisitTracker from "../components/VisitTracker";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const orbitron = Orbitron({
  variable: "--font-gamer",
  subsets: ["latin"],
  weight: ["400", "500", "700", "900"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#06256e" },
    { media: "(prefers-color-scheme: dark)", color: "#050811" },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL("https://www.ayzeno.space"),
  alternates: {
    canonical: "https://www.ayzeno.space",
  },
  manifest: "/manifest.webmanifest",
  applicationName: "AYZENO",
  appleWebApp: {
    capable: true,
    title: "AYZENO",
    statusBarStyle: "black-translucent",
  },
  formatDetection: {
    telephone: false,
  },
  title: {
    default: "AYZENO — Power Your Play | Top-Up Jeux & Carte Meru en Haïti",
    template: "%s | AYZENO",
  },
  description:
    "AYZENO — La plateforme gaming en Haïti pour recharger Free Fire, PUBG Mobile, BloodStrike, Roblox et créer votre Carte de Débit Meru avec MonCash & NatCash.",
  keywords: [
    "AYZENO",
    "ayzeno.space",
    "Haiti gaming",
    "Free Fire recharge Haiti",
    "Diamants Free Fire",
    "Carte Meru",
    "MonCash",
    "NatCash",
    "Top-up Haïti",
    "PUBG Mobile",
    "BloodStrike",
    "Roblox",
  ],
  authors: [{ name: "AYZENO" }],
  creator: "AYZENO",
  publisher: "AYZENO",
  openGraph: {
    type: "website",
    locale: "fr_HT",
    url: "https://www.ayzeno.space",
    title: "AYZENO — Power Your Play | Recharge Tes Jeux Instantanément",
    description:
      "Recharge Free Fire, PUBG Mobile, BloodStrike, Roblox et crée ta Carte Meru (passeport requis) avec MonCash & NatCash en Haïti.",
    siteName: "AYZENO",
    images: [
      {
        url: "/assets/ayzeno-logo.jpg",
        width: 512,
        height: 512,
        alt: "AYZENO Gaming & Carte Meru",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "AYZENO | Top-Up Gaming & Carte Meru Haïti",
    description: "Recharge Free Fire, PUBG Mobile, BloodStrike, Roblox & Carte Meru avec MonCash & NatCash.",
    images: ["/assets/ayzeno-logo.jpg"],
  },
  icons: {
    icon: [
      { url: "/assets/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/assets/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/assets/icon-192.png", sizes: "180x180", type: "image/png" },
      { url: "/assets/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className="scroll-smooth dark">
      <head>
        <link rel="preconnect" href="https://xcgysalckytvcgvnnwpy.supabase.co" crossOrigin="" />
        <link rel="dns-prefetch" href="https://xcgysalckytvcgvnnwpy.supabase.co" />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${orbitron.variable} antialiased bg-white dark:bg-[#050505] text-black dark:text-white transition-colors duration-300 selection:bg-emerald-500 selection:text-white`}
      >
        <LanguageProvider>
          <AuthProvider>
            <PwaRegister />
            <ChatWidget />
            <VisitTracker />
            {children}
          </AuthProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
