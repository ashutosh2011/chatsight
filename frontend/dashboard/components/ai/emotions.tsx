"use client";
import { RiHeart3Line } from "@remixicon/react";
import type { ChatStats, EmotionResult } from "@/lib/types";
import { useEmotions } from "@/lib/hooks";
import { formatPercent } from "@/lib/format";
import { RadarChart } from "@/components/charts/radar-chart";
import { Legend } from "@/components/charts/legend";
import { BarList } from "@/components/charts/bar-list";
import type { Series } from "@/components/charts/utils";
import { AITaskCard } from "./task-card";
import { Placeholder } from "./sentiment";

const EMOJI: Record<string, string> = {
  joy: "😄",
  love: "❤️",
  anger: "😠",
  sadness: "😢",
  fear: "😨",
  surprise: "😮",
  neutral: "😐",
  disgust: "🤢",
};

export function EmotionsCard({ stats }: { stats: ChatStats }) {
  const task = useEmotions();
  return (
    <AITaskCard
      task={task}
      title="Emotions"
      icon={RiHeart3Line}
      description="An open emotion classifier tags sampled messages with joy, anger, sadness, fear, surprise and more."
      runLabel="Detect emotions"
      empty={<Placeholder text="Find out who brings the joy and who brings the drama." />}
    >
      {(r) => <EmotionView r={r} stats={stats} />}
    </AITaskCard>
  );
}

export function EmotionView({ r, stats }: { r: EmotionResult; stats: ChatStats }) {
  const axes = Object.keys(r.overall).filter((k) => k !== "neutral");
  const people = stats.authors.filter((a) => r.byAuthor[a.author]).slice(0, 4);
  const series: Series[] =
    people.length > 1
      ? people.map((a) => ({ key: a.author, label: a.author, color: a.color }))
      : [{ key: "__overall", label: "Everyone", color: "#8b5cf6" }];
  const values: Record<string, Record<string, number>> = { __overall: r.overall, ...r.byAuthor };
  const sorted = Object.entries(r.overall).sort((a, b) => b[1] - a[1]);
  return (
    <div>
      {axes.length >= 3 ? (
        <>
          <RadarChart axes={axes} series={series} values={values} ariaLabel="Emotion profile per person" />
          <Legend series={series} className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-zinc-400" />
        </>
      ) : null}
      <BarList
        className="mt-4"
        items={sorted.map(([k, v]) => ({ label: `${EMOJI[k] ?? "•"}  ${k[0].toUpperCase()}${k.slice(1)}`, value: v }))}
        format={(v) => formatPercent(v)}
        max={1}
      />
      <p className="mt-3 text-[11px] text-zinc-500">Model: {r.model}</p>
    </div>
  );
}
