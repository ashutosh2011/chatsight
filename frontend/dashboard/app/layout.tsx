import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/nav";
import { GoogleAnalytics } from '@next/third-parties/google'

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "ChatSight · WhatsApp Chat Analyzer",
  description: "Upload an exported WhatsApp chat and see who talks most, when, and how the conversation flows.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <GoogleAnalytics gaId="G-FHFWK8GTYZ" />
        <Navbar />
        {children}
        </body>
    </html>
  );
}
