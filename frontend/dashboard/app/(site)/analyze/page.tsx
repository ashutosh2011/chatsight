"use client";
import dynamic from "next/dynamic";
import { useChatAnalysis } from "@/lib/hooks";
import { UploadView } from "@/components/analyze/upload-view";
import { DashboardSkeleton } from "@/components/ui/skeleton";

// The dashboard is only needed once a chat is loaded, so keep it out of the upload page's first load.
const Dashboard = dynamic(() => import("@/components/dashboard/dashboard").then((m) => m.Dashboard), {
  ssr: false,
  loading: () => <DashboardSkeleton />,
});

export default function AnalyzePage() {
  const { chat, stats, progress } = useChatAnalysis();
  if (chat && stats) return <Dashboard chat={chat} stats={stats} />;
  if (chat && progress.stage !== "error") return <DashboardSkeleton />;
  return <UploadView />;
}
