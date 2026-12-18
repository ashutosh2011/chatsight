"use client";
import { useState } from "react";
import type { ChatStats } from "@/lib/types";
import { SectionHeader, CardTitle } from "@/components/ui/section-header";
import { Segmented } from "@/components/ui/segmented";
import { BarList } from "@/components/charts/bar-list";
import { WordCloud } from "@/components/charts/word-cloud";
import { monthLabel } from "@/components/charts/utils";
import { formatNumber } from "@/lib/format";

export function Words({ stats }: { stats: ChatStats }) {
  const [who, setWho] = useState("__all");
  const [view, setView] = useState<"cloud" | "bars">("cloud");
  const author = stats.authors.find((a) => a.author === who);
  const words = author ? author.topWords : stats.topWords;
  const color = author?.color ?? "#8b5cf6";
  const people = stats.authors.slice(0, 5);
  const emojiPeople = stats.authors.slice(0, 4).filter((a) => a.topEmojis.length);
  const keywords = [...stats.monthlyKeywords].filter((m) => m.words.length).reverse();

  return (
    <div>
      <SectionHeader
        eyebrow="Words & emojis"
        title="What you say"
        description="Common filler words in English and Hinglish are left out."
      />
      <div className="grid gap-3 lg:grid-cols-5">
        <div className="card card-pad lg:col-span-3">
          <CardTitle
            title="Top words"
            right={
              <Segmented
                size="xs"
                label="Word view"
                value={view}
                onChange={setView}
                options={[
                  { value: "cloud", label: "Cloud" },
                  { value: "bars", label: "Bars" },
                ]}
              />
            }
          />
          {people.length > 1 && (
            <div className="no-scrollbar -mx-1 mb-3 overflow-x-auto px-1">
              <Segmented
                size="xs"
                label="Words for"
                value={who}
                onChange={setWho}
                options={[{ value: "__all", label: "Everyone" }, ...people.map((a) => ({ value: a.author, label: a.author }))]}
              />
            </div>
          )}
          {view === "cloud" ? (
            <WordCloud words={words} />
          ) : (
            <BarList items={words.slice(0, 15).map((w) => ({ label: w.label, value: w.count }))} color={color} />
          )}
        </div>
        <div className="card card-pad lg:col-span-2">
          <CardTitle title="Top phrases" hint="Two and three word combinations" />
          <BarList
            items={stats.topPhrases.slice(0, 10).map((w) => ({ label: w.label, value: w.count }))}
            color="#f59e0b"
            emptyText="No repeated phrases yet."
          />
        </div>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-5">
        <div className="card card-pad lg:col-span-3">
          <CardTitle title="Emojis" hint={`${formatNumber(stats.totals.emojis)} sent in total`} />
          {stats.topEmojis.length === 0 ? (
            <p className="py-6 text-center text-sm text-zinc-500">No emojis in this range.</p>
          ) : (
            <>
              <ul className="grid grid-cols-5 gap-2 sm:grid-cols-10">
                {stats.topEmojis.slice(0, 10).map((e, i) => (
                  <li key={e.label} className="flex flex-col items-center rounded-xl bg-white/[0.03] py-2.5">
                    <span className="text-2xl leading-none" aria-hidden="true">
                      {e.label}
                    </span>
                    <span className="mt-1.5 text-[11px] tabular text-zinc-400">
                      <span className="sr-only">
                        {e.label} rank {i + 1}:{" "}
                      </span>
                      {formatNumber(e.count, { compact: true })}
                    </span>
                  </li>
                ))}
              </ul>
              {emojiPeople.length > 1 && (
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {emojiPeople.map((a) => (
                    <div key={a.author} className="rounded-xl border border-white/[0.06] p-3">
                      <p className="mb-2 flex items-center gap-2 text-xs text-zinc-400">
                        <span className="h-2 w-2 rounded-full" style={{ background: a.color }} aria-hidden="true" />
                        <span className="truncate">{a.author}</span>
                        <span className="ml-auto tabular">{formatNumber(a.emojis)}</span>
                      </p>
                      <p className="flex flex-wrap gap-x-2.5 gap-y-1 text-lg">
                        {a.topEmojis.slice(0, 8).map((e) => (
                          <span key={e.label} title={`${e.count} times`}>
                            {e.label}
                          </span>
                        ))}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
        <div className="card card-pad lg:col-span-2">
          <CardTitle title="Most shared sites" hint={`${formatNumber(stats.totals.links)} links`} />
          <BarList
            items={stats.topDomains.slice(0, 8).map((d) => ({ label: d.label, value: d.count }))}
            color="#38bdf8"
            emptyText="No links shared."
          />
        </div>
      </div>

      {keywords.length > 0 && (
        <div className="card card-pad mt-3">
          <CardTitle title="Month by month" hint="Words that set each month apart from the rest of the chat" />
          <ol className="scroll-thin max-h-96 space-y-0 overflow-y-auto pr-1">
            {keywords.map((m) => (
              <li key={m.month} className="relative flex gap-4 border-l border-white/[0.08] pb-4 pl-4 last:pb-0">
                <span className="absolute -left-[4.5px] top-1.5 h-2 w-2 rounded-full bg-violet-400" aria-hidden="true" />
                <span className="w-20 shrink-0 text-xs font-medium tabular text-zinc-400">{monthLabel(m.month, true)}</span>
                <span className="flex flex-wrap gap-1.5">
                  {m.words.slice(0, 6).map((w) => (
                    <span key={w} className="rounded-md bg-white/[0.05] px-2 py-0.5 text-xs text-zinc-200">
                      {w}
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
