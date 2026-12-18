"use client";
import { useMemo } from "react";
import { RiEmotionLine } from "@remixicon/react";
import type { ChatStats, SentimentResult } from "@/lib/types";
import { useSentiment } from "@/lib/hooks";
import { formatNumber } from "@/lib/format";
import { LineChart } from "@/components/charts/line-chart";
import { Legend } from "@/components/charts/legend";
import { monthLabel, type Series } from "@/components/charts/utils";
import { AITaskCard } from "./task-card";

const signed = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(2)}`;

export function SentimentCard({ stats }: { stats: ChatStats }) {
  const task = useSentiment();
  return (
    <AITaskCard
      task={task}
      title="Mood over time"
      icon={RiEmotionLine}
      description="A multilingual DistilBERT sentiment model scores a sample of up to 2,000 messages, month by month and person by person. Downloads once; the size shows while it loads."
      runLabel="Analyze mood"
      className="lg:col-span-2"
      empty={<Placeholder text="See how positive or tense the chat felt each month, and who brings the good vibes." />}
    >
      {(r) => <SentimentResultView r={r} stats={stats} />}
    </AITaskCard>
  );
}

export function Placeholder({ text }: { text: string }) {
  return (
    <div className="flex h-full min-h-[8rem] items-center justify-center rounded-xl border border-dashed border-white/[0.08] p-6 text-center text-sm text-zinc-500">
      {text}
    </div>
  );
}

export function SentimentResultView({ r, stats }: { r: SentimentResult; stats: ChatStats }) {
  const authors = stats.authors.filter((a) => r.byAuthor[a.author]).slice(0, 5);
  const series: Series[] = useMemo(
    () =>
      authors.length > 1
        ? authors.map((a) => ({ key: a.author, label: a.author, color: a.color }))
        : [{ key: "__overall", label: "Overall", color: "#8b5cf6" }],
    [authors],
  );
  const rows = useMemo(() => {
    return r.overall.map((p) => {
      const row: Record<string, number | string> = { month: p.month, __overall: p.score };
      for (const a of authors) row[a.author] = r.byAuthor[a.author]?.find((x) => x.month === p.month)?.score ?? 0;
      return row;
    });
  }, [r, authors]);
  const avgs = stats.authors.filter((a) => r.authorAverage[a.author] != null).slice(0, 8);

  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Tile label="Happiest month" value={r.happiestMonth ? monthLabel(r.happiestMonth, true) : "–"} tone="text-emerald-300" />
        <Tile label="Toughest month" value={r.toughestMonth ? monthLabel(r.toughestMonth, true) : "–"} tone="text-rose-300" />
        <Tile label="Messages scored" value={formatNumber(r.sampled)} />
      </div>
      {rows.length > 1 ? (
        <div className="mt-5">
          <LineChart
            data={rows}
            xKey="month"
            series={series}
            height={220}
            domain={[-1, 1]}
            area={series.length === 1}
            formatX={(m) => monthLabel(m)}
            formatTooltipX={(m) => monthLabel(m, true)}
            formatValue={signed}
            formatY={(v) => (v === 0 ? "0" : signed(v))}
            ariaLabel="Sentiment score per month, from -1 negative to +1 positive"
          />
          <Legend series={series} className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-400" />
        </div>
      ) : null}
      {avgs.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 text-xs text-zinc-500">Average mood per person</p>
          <ul className="space-y-2">
            {avgs.map((a) => {
              const v = r.authorAverage[a.author] ?? 0;
              return (
                <li key={a.author} className="flex items-center gap-3 text-sm">
                  <span className="w-24 truncate text-zinc-300 sm:w-32">{a.author}</span>
                  <span className="relative h-2 flex-1 rounded-full bg-white/[0.05]">
                    <span className="absolute left-1/2 top-[-3px] h-[14px] w-px bg-white/20" aria-hidden="true" />
                    <span
                      className="absolute top-0 h-2 rounded-full"
                      style={{
                        background: a.color,
                        left: v >= 0 ? "50%" : `${50 + v * 50}%`,
                        width: `${Math.abs(v) * 50}%`,
                      }}
                    />
                  </span>
                  <span className="w-12 text-right text-xs tabular text-zinc-400">{signed(v)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <p className="mt-4 text-[11px] text-zinc-500">Model: {r.model}. Scores range from −1 (negative) to +1 (positive).</p>
    </div>
  );
}

export function Tile({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
      <p className="text-[11px] text-zinc-500">{label}</p>
      <p className={`mt-0.5 truncate font-semibold ${tone ?? "text-zinc-100"}`}>{value}</p>
    </div>
  );
}
