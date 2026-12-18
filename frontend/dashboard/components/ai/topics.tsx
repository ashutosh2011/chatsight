"use client";
import { RiPriceTag3Line, RiArrowDownSLine } from "@remixicon/react";
import type { TopicsResult } from "@/lib/types";
import { useTopics } from "@/lib/hooks";
import { formatPercent } from "@/lib/format";
import { Sparkline } from "@/components/charts/sparkline";
import { AITaskCard } from "./task-card";
import { Placeholder } from "./sentiment";

const TONES = ["#8b5cf6", "#f59e0b", "#22d3ee", "#f472b6", "#34d399", "#a3e635", "#fb7185", "#60a5fa"];

export function TopicsCard() {
  const task = useTopics();
  return (
    <AITaskCard
      task={task}
      title="Topics"
      icon={RiPriceTag3Line}
      description="MiniLM sentence embeddings, computed on your device, group conversation snippets by meaning into the themes you keep returning to."
      runLabel="Find topics"
      className="lg:col-span-3"
      empty={<Placeholder text="Discover the recurring themes in your chat, with keywords, examples and when each one peaked." />}
    >
      {(r) => <TopicGrid r={r} />}
    </AITaskCard>
  );
}

export function TopicGrid({ r }: { r: TopicsResult }) {
  return (
    <div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {r.clusters.map((c, i) => {
          const color = TONES[i % TONES.length];
          const months = Object.keys(c.months).sort();
          return (
            <li key={c.id} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold capitalize text-zinc-100">{c.label}</p>
                <span
                  className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium tabular"
                  style={{ background: color + "22", color }}
                >
                  {formatPercent(c.share)}
                </span>
              </div>
              <ul className="mt-2 flex flex-wrap gap-1">
                {c.keywords.slice(0, 6).map((k) => (
                  <li key={k} className="rounded-md bg-white/[0.05] px-1.5 py-0.5 text-[11px] text-zinc-300">
                    {k}
                  </li>
                ))}
              </ul>
              {months.length > 1 && (
                <Sparkline
                  values={months.map((m) => c.months[m])}
                  color={color}
                  className="mt-3 h-8 w-full"
                  label={`Monthly volume for ${c.label}`}
                />
              )}
              {c.sampleMessages.length > 0 && (
                <details className="group mt-2 [&_summary::-webkit-details-marker]:hidden">
                  <summary className="flex cursor-pointer list-none items-center gap-1 rounded text-xs text-zinc-400 hover:text-zinc-200">
                    Examples
                    <RiArrowDownSLine className="h-3.5 w-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <ul className="mt-2 space-y-1.5">
                    {c.sampleMessages.slice(0, 4).map((m, j) => (
                      <li key={j} className="line-clamp-2 rounded-lg bg-white/[0.03] px-2.5 py-1.5 text-xs text-zinc-300">
                        {m}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-[11px] text-zinc-500">Model: {r.model}</p>
    </div>
  );
}
