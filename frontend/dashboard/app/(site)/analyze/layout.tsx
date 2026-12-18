import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Analyze a chat · ChatSight",
  description: "Drop in a WhatsApp chat export (.txt or .zip). Everything is analyzed in your browser; nothing is uploaded.",
};

export default function AnalyzeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
