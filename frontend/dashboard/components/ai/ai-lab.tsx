"use client";
import { RiShieldCheckLine, RiDownloadCloud2Line, RiCpuLine } from "@remixicon/react";
import type { AIInsights, ChatStats } from "@/lib/types";
import { SectionHeader } from "@/components/ui/section-header";
import { SentimentCard } from "./sentiment";
import { EmotionsCard } from "./emotions";
import { TopicsCard } from "./topics";
import { AskChat } from "./ask-chat";

export default function AiLab({ stats, onInsights }: { stats: ChatStats; onInsights?: (i: AIInsights | null) => void }) {
  return (
    <div>
      <SectionHeader
        eyebrow="AI Lab · on device"
        title="Let AI read between the lines"
        description="Free, open models run right in this tab. Nothing you analyze here is sent anywhere."
      />
      <ul className="mb-4 grid gap-2 text-xs text-zinc-400 sm:grid-cols-3">
        <li className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <RiDownloadCloud2Line className="h-4 w-4 shrink-0 text-violet-300" aria-hidden="true" />
          Models download once from a public model hub, then load from your browser cache.
        </li>
        <li className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <RiCpuLine className="h-4 w-4 shrink-0 text-violet-300" aria-hidden="true" />
          Runs with WebGPU when available, WebAssembly otherwise. Messages are sampled to stay quick.
        </li>
        <li className="flex items-center gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <RiShieldCheckLine className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
          Your messages stay on this device the whole time.
        </li>
      </ul>
      <div className="grid gap-3 lg:grid-cols-3">
        <SentimentCard stats={stats} />
        <EmotionsCard stats={stats} />
        <TopicsCard />
        <AskChat stats={stats} onInsights={onInsights} />
      </div>
    </div>
  );
}
