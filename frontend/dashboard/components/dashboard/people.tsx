"use client";
import { useMemo, useState } from "react";
import { RiArrowUpDownLine, RiArrowDownSLine } from "@remixicon/react";
import type { AuthorStats, ChatStats, MediaType } from "@/lib/types";
import { formatDate, formatDuration, formatNumber, formatPercent } from "@/lib/format";
import { SectionHeader } from "@/components/ui/section-header";
import { cn } from "@/utils/cn";

const MEDIA_LABEL: Record<MediaType, string> = {
  image: "Photos",
  video: "Videos",
  audio: "Voice notes",
  sticker: "Stickers",
  gif: "GIFs",
  document: "Documents",
  contact: "Contacts",
  location: "Locations",
  poll: "Polls",
  other: "Other",
};

export function People({ stats }: { stats: ChatStats }) {
  const many = stats.authors.length > 4;
  const [selected, setSelected] = useState<string | null>(null);
  const selectedAuthor = stats.authors.find((a) => a.author === selected) ?? null;
  return (
    <div>
      <SectionHeader
        eyebrow="People"
        title={many ? "Leaderboard" : "Who's who"}
        description={many ? "Sort by any column. Tap a row for the full profile." : "How each person texts, side by side."}
      />
      {many ? (
        <>
          <Leaderboard authors={stats.authors} selected={selected} onSelect={(a) => setSelected((s) => (s === a ? null : a))} />
          {selectedAuthor && (
            <div className="mt-3 max-w-2xl">
              <AuthorCard a={selectedAuthor} />
            </div>
          )}
        </>
      ) : (
        <div className={cn("grid gap-3", stats.authors.length > 1 && "md:grid-cols-2", stats.authors.length > 2 && "xl:grid-cols-3")}>
          {stats.authors.map((a) => (
            <AuthorCard key={a.author} a={a} />
          ))}
        </div>
      )}
    </div>
  );
}

function Avatar({ name, color }: { name: string; color: string }) {
  const initials = name
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-sm font-semibold text-white"
      style={{ background: `linear-gradient(135deg, ${color}, ${color}99)` }}
    >
      {initials || "#"}
    </span>
  );
}

export function AuthorCard({ a }: { a: AuthorStats }) {
  const media = Object.entries(a.media).filter(([, v]) => (v ?? 0) > 0) as Array<[MediaType, number]>;
  const rows: Array<[string, string]> = [
    ["Messages", formatNumber(a.messages)],
    ["Words / message", formatNumber(a.avgWordsPerMessage, { decimals: 1 })],
    ["Median reply", formatDuration(a.medianReplyMinutes)],
    ["Started convos", formatNumber(a.conversationsStarted)],
    ["Ended convos", formatNumber(a.conversationsEnded)],
    ["Double texts", formatNumber(a.doubleTexts)],
    ["Late-night msgs", formatNumber(a.lateNight)],
    ["Questions", formatNumber(a.questions)],
    ["Laughs", formatNumber(a.laughs)],
    ["Links", formatNumber(a.links)],
    ["Emojis", formatNumber(a.emojis)],
    ["Vocabulary", `${formatNumber(a.vocabularySize)} words`],
  ];
  return (
    <article className="card card-pad" style={{ boxShadow: `inset 0 1px 0 0 ${a.color}40` }}>
      <header className="flex items-center gap-3">
        <Avatar name={a.author} color={a.color} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold text-zinc-100">{a.author}</h3>
          <p className="text-xs text-zinc-500">
            Active {formatDate(a.firstMessageTs)} – {formatDate(a.lastMessageTs)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xl font-semibold tabular" style={{ color: a.color }}>
            {formatPercent(a.share)}
          </p>
          <p className="text-[11px] text-zinc-500">of messages</p>
        </div>
      </header>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
        <div className="h-full rounded-full" style={{ width: `${a.share * 100}%`, background: a.color }} />
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        {rows.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="truncate text-[11px] text-zinc-500">{k}</dt>
            <dd className="truncate text-sm font-semibold tabular text-zinc-100">{v}</dd>
          </div>
        ))}
      </dl>
      {(media.length > 0 || a.topEmojis.length > 0) && (
        <div className="mt-4 space-y-3 border-t border-white/[0.06] pt-4">
          {media.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] text-zinc-500">Media sent · {formatNumber(a.mediaTotal)}</p>
              <ul className="flex flex-wrap gap-1.5">
                {media
                  .sort((x, y) => y[1] - x[1])
                  .map(([k, v]) => (
                    <li key={k} className="rounded-full bg-white/[0.05] px-2.5 py-1 text-xs text-zinc-300">
                      {MEDIA_LABEL[k] ?? k} <span className="tabular text-zinc-500">{formatNumber(v)}</span>
                    </li>
                  ))}
              </ul>
            </div>
          )}
          {a.topEmojis.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] text-zinc-500">Go-to emojis</p>
              <p
                className="flex flex-wrap gap-2 text-xl"
                aria-label={`Top emojis: ${a.topEmojis
                  .slice(0, 8)
                  .map((e) => e.label)
                  .join(" ")}`}
              >
                {a.topEmojis.slice(0, 8).map((e) => (
                  <span key={e.label} title={`${e.count} times`}>
                    {e.label}
                  </span>
                ))}
              </p>
            </div>
          )}
        </div>
      )}
      {a.longestMessage && (
        <details className="group mt-4 rounded-xl border border-white/[0.06] bg-white/[0.02] [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm text-zinc-300">
            <span>
              Longest message · <span className="tabular text-zinc-500">{formatNumber(a.longestMessage.words)} words</span>
            </span>
            <RiArrowDownSLine className="h-4 w-4 text-zinc-500 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="px-3 pb-3">
            <p className="text-[11px] text-zinc-500">{formatDate(a.longestMessage.ts, "long")}</p>
            <p className="scroll-thin mt-1.5 max-h-48 overflow-y-auto whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-300">
              {a.longestMessage.text}
            </p>
          </div>
        </details>
      )}
    </article>
  );
}

type SortKey =
  | "messages"
  | "share"
  | "avgWordsPerMessage"
  | "medianReplyMinutes"
  | "conversationsStarted"
  | "mediaTotal"
  | "lateNight"
  | "laughs"
  | "emojis";

const COLS: Array<{ key: SortKey; label: string; fmt: (a: AuthorStats) => string }> = [
  { key: "messages", label: "Messages", fmt: (a) => formatNumber(a.messages) },
  { key: "share", label: "Share", fmt: (a) => formatPercent(a.share, 1) },
  { key: "avgWordsPerMessage", label: "Words/msg", fmt: (a) => formatNumber(a.avgWordsPerMessage, { decimals: 1 }) },
  { key: "medianReplyMinutes", label: "Reply", fmt: (a) => formatDuration(a.medianReplyMinutes) },
  { key: "conversationsStarted", label: "Started", fmt: (a) => formatNumber(a.conversationsStarted) },
  { key: "mediaTotal", label: "Media", fmt: (a) => formatNumber(a.mediaTotal) },
  { key: "lateNight", label: "Late night", fmt: (a) => formatNumber(a.lateNight) },
  { key: "laughs", label: "Laughs", fmt: (a) => formatNumber(a.laughs) },
  { key: "emojis", label: "Emojis", fmt: (a) => formatNumber(a.emojis) },
];

function Leaderboard({ authors, selected, onSelect }: { authors: AuthorStats[]; selected: string | null; onSelect: (a: string) => void }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "messages", dir: -1 });
  const [limit, setLimit] = useState(15);
  const sorted = useMemo(() => {
    const val = (a: AuthorStats) => {
      const v = a[sort.key];
      return v == null ? (sort.dir === -1 ? -Infinity : Infinity) : (v as number);
    };
    return [...authors].sort((a, b) => (val(a) - val(b)) * sort.dir);
  }, [authors, sort]);
  const max = Math.max(1, ...authors.map((a) => a.messages));

  return (
    <div className="card overflow-hidden">
      <div className="scroll-thin overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-white/[0.06] text-left text-xs text-zinc-500">
              <th scope="col" className="sticky left-0 z-[1] bg-ink-900 px-4 py-3 font-medium">
                #&nbsp;&nbsp;Name
              </th>
              {COLS.map((c) => {
                const active = sort.key === c.key;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    className="px-3 py-3 text-right font-medium"
                    aria-sort={active ? (sort.dir === -1 ? "descending" : "ascending") : "none"}
                  >
                    <button
                      type="button"
                      onClick={() => setSort((s) => ({ key: c.key, dir: s.key === c.key ? ((s.dir * -1) as 1 | -1) : -1 }))}
                      className={cn("inline-flex items-center gap-1 rounded hover:text-zinc-200", active && "text-zinc-100")}
                    >
                      {c.label}
                      <RiArrowUpDownLine className="h-3 w-3 opacity-60" aria-hidden="true" />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sorted.slice(0, limit).map((a, i) => (
              <tr
                key={a.author}
                onClick={() => onSelect(a.author)}
                className={cn(
                  "cursor-pointer border-b border-white/[0.04] transition-colors last:border-0 hover:bg-white/[0.03]",
                  selected === a.author && "bg-white/[0.05]",
                )}
              >
                <th scope="row" className="sticky left-0 z-[1] bg-ink-900 px-4 py-2.5 text-left font-normal">
                  <button
                    type="button"
                    className="flex max-w-[14rem] items-center gap-2.5 rounded text-left"
                    aria-expanded={selected === a.author}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect(a.author);
                    }}
                  >
                    <span className="w-5 text-xs tabular text-zinc-500">{i + 1}</span>
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: a.color }} aria-hidden="true" />
                    <span className="truncate text-zinc-100">{a.author}</span>
                  </button>
                  <span
                    className="ml-[3.1rem] mt-1 block h-1 max-w-[10rem] overflow-hidden rounded-full bg-white/[0.05]"
                    aria-hidden="true"
                  >
                    <span className="block h-full rounded-full" style={{ width: `${(a.messages / max) * 100}%`, background: a.color }} />
                  </span>
                </th>
                {COLS.map((c) => (
                  <td key={c.key} className="px-3 py-2.5 text-right tabular text-zinc-300">
                    {c.fmt(a)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {authors.length > limit && (
        <div className="border-t border-white/[0.06] p-2 text-center">
          <button
            type="button"
            onClick={() => setLimit((l) => l + 25)}
            className="rounded-lg px-3 py-1.5 text-sm text-violet-300 hover:text-violet-200"
          >
            Show more ({authors.length - limit} left)
          </button>
        </div>
      )}
    </div>
  );
}
