import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { GoogleAnalytics } from "@next/third-parties/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://chatsight.ashuj.com";

const description =
  "Private WhatsApp chat analyzer. Drop in an exported chat and get stats, heatmaps, reply times, on-device AI sentiment, topics and a Wrapped-style story. Nothing is uploaded: it all runs in your browser.";

export const metadata: Metadata = {
  metadataBase: siteUrl ? new URL(siteUrl) : undefined,
  title: "ChatSight · WhatsApp Chat Analyzer",
  description,
  applicationName: "ChatSight",
  keywords: ["WhatsApp chat analyzer", "chat statistics", "WhatsApp wrapped", "on-device AI", "privacy"],
  authors: [{ name: "Ashutosh Jha", url: "https://www.ashuj.com" }],
  openGraph: {
    type: "website",
    title: "ChatSight · WhatsApp Chat Analyzer",
    description,
    siteName: "ChatSight",
  },
  twitter: {
    card: "summary_large_image",
    title: "ChatSight · WhatsApp Chat Analyzer",
    description,
  },
};

export const viewport: Viewport = {
  themeColor: "#07070b",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="font-sans">
        <GoogleAnalytics gaId="G-FHFWK8GTYZ" />
        {children}
      </body>
    </html>
  );
}
