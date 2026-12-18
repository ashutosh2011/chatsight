"use client";
import { Fragment, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { RiSearchLine, RiCloseLine, RiImageLine } from "@remixicon/react";
import type { ChatStats, Message } from "@/lib/types";
import { useSearch } from "@/lib/hooks";
import { formatNumber } from "@/lib/format";
import { SectionHeader, CardTitle } from "@/components/ui/section-header";
import { LineChart } from "@/components/charts/line-chart";
import { Legend } from "@/components/charts/legend";
import { authorSeries, dateLabel, monthLabel } from "@/components/charts/utils";
import { cn } from "@/utils/cn";

function terms(q: string) {
  const out: string[] = [];
  const re = /"([^"]+)"|“([^”]+)”|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(q))) {
    const t = (m[1] || m[2] || m[3] || "").trim();
    if (t) out.push(t);
  }
  return out;
}

function Highlighted({ text, q }: { text: string; q: string[] }) {
  if (!q.length) return <>{text}</>;
  const re = new RegExp(`(${q.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "giu");
  const parts = text.split(re);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="rounded bg-amber-400/25 px-0.5 text-amber-100">
            {p}
          </mark>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </>
  );
}

export function SearchSection({ stats }: { stats: ChatStats }) {
  const { search, trend, context } = useSearch();
  const colorOf = useMemo(() => new Map(stats.authors.map((a) => [a.author, a.color])), [stats.authors]);
  const [query, setQuery] = useState("");
  const [author, setAuthor] = useState<string>("");
  const dq = useDeferredValue(query);
  const results = useMemo(() => (dq.trim().length >= 2 ? search(dq, { author: author || null, limit: 100 }) : []), [dq, author, search]);
  const q = useMemo(() => terms(dq), [dq]);
  const [open, setOpen] = useState<number | null>(null);

  const defaultTerms = stats.topWords
    .slice(0, 2)
    .map((w) => w.label)
    .join(", ");
  const [trendInput, setTrendInput] = useState(defaultTerms);
  useEffect(() => setTrendInput((v) => v || defaultTerms), [defaultTerms]);
  const dTrend = useDeferredValue(trendInput);
  const trendTerms = useMemo(
    () =>
      dTrend
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8),
    [dTrend],
  );
  const trendRows = useMemo(() => (trendTerms.length ? trend(trendTerms) : []), [trend, trendTerms]);
  const series = useMemo(() => authorSeries(stats.authors), [stats.authors]);
  const trendTotal = trendRows.reduce((a, r) => a + (Number(r.total) || 0), 0);

  return (
    <div>
      <SectionHeader
        eyebrow="Search"
        title="Find anything"
        description={
          <>
            Searches the whole chat on your device. Use quotes for an exact phrase, like{" "}
            <span className="text-zinc-300">&quot;see you&quot;</span>.
          </>
        }
      />
      <div className="grid gap-3 lg:grid-cols-5">
        <div className="card card-pad lg:col-span-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="relative flex-1">
              <span className="sr-only">Search messages</span>
              <RiSearchLine
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search messages…"
                className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.04] pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-400/50"
              />
            </label>
            {stats.authors.length > 1 && (
              <label>
                <span className="sr-only">Only messages from</span>
                <select
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="h-11 w-full rounded-xl border border-white/10 bg-ink-850 px-3 text-sm text-zinc-200 sm:w-44"
                >
                  <option value="">Anyone</option>
                  {stats.authors.map((a) => (
                    <option key={a.author} value={a.author}>
                      {a.author}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <p className="mt-3 text-xs text-zinc-500" aria-live="polite">
            {dq.trim().length < 2
              ? "Type at least two characters."
              : `${results.length >= 100 ? "100+" : formatNumber(results.length)} matches${results.length ? ", newest first" : ""}`}
          </p>
          {results.length > 0 && (
            <ul className="scroll-thin mt-3 max-h-[28rem] space-y-1.5 overflow-y-auto pr-1">
              {results.map((m) => (
                <li key={m.i}>
                  <button
                    type="button"
                    onClick={() => setOpen(m.i)}
                    className="w-full rounded-xl border border-transparent bg-white/[0.02] p-3 text-left transition-colors hover:border-white/10 hover:bg-white/[0.04]"
                  >
                    <span className="flex items-center gap-2 text-[11px] text-zinc-500">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ background: colorOf.get(m.author ?? "") ?? "#71717a" }}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-zinc-300">{m.author}</span>
                      <span>{dateLabel(m.ts, true)}</span>
                    </span>
                    <span className="mt-1 line-clamp-3 block whitespace-pre-wrap break-words text-sm text-zinc-200">
                      <Highlighted text={m.text} q={q} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card card-pad lg:col-span-2">
          <CardTitle title="Word trend" hint="Monthly messages that mention any of these words" />
          <label className="block">
            <span className="sr-only">Words to chart, separated by commas</span>
            <input
              value={trendInput}
              onChange={(e) => setTrendInput(e.target.value)}
              placeholder="e.g. love, sorry, chai"
              className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-400/50"
            />
          </label>
          <p className="mt-2 text-xs text-zinc-500">Separate words with commas · {formatNumber(trendTotal)} matching messages</p>
          <div className="mt-3">
            {trendRows.length > 0 ? (
              <>
                <LineChart
                  data={trendRows}
                  xKey="month"
                  series={series}
                  height={200}
                  formatX={(m) => monthLabel(m)}
                  formatTooltipX={(m) => monthLabel(m, true)}
                  ariaLabel={`Monthly trend for ${trendTerms.join(", ")}`}
                />
                <Legend series={series} className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-400" />
              </>
            ) : (
              <p className="py-10 text-center text-sm text-zinc-500">Add a word to see its trend.</p>
            )}
          </div>
        </div>
      </div>
      <ContextDialog index={open} onClose={() => setOpen(null)} context={context} colorOf={colorOf} q={q} />
    </div>
  );
}

function ContextDialog({
  index,
  onClose,
  context,
  colorOf,
  q,
}: {
  index: number | null;
  onClose: () => void;
  context: (i: number, r?: number) => Message[];
  colorOf: Map<string, string>;
  q: string[];
}) {
  const msgs = useMemo(() => (index == null ? [] : context(index, 8)), [index, context]);
  return (
    <Transition show={index != null} as={Fragment}>
      <Dialog onClose={onClose} className="relative z-50">
        <Transition.Child
          as={Fragment}
          enter="duration-150 ease-out"
          enterFrom="opacity-0"
          leave="duration-100 ease-in"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" aria-hidden="true" />
        </Transition.Child>
        <div className="fixed inset-0 flex items-end justify-center p-0 sm:items-center sm:p-6">
          <Transition.Child
            as={Fragment}
            enter="duration-200 ease-out"
            enterFrom="opacity-0 translate-y-6"
            leave="duration-100 ease-in"
            leaveTo="opacity-0 translate-y-6"
          >
            <Dialog.Panel className="flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-3xl border border-white/10 bg-ink-900 shadow-2xl sm:rounded-3xl">
              <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
                <Dialog.Title className="font-semibold text-zinc-100">In context</Dialog.Title>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
                >
                  <RiCloseLine className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <ol className="scroll-thin flex-1 space-y-2 overflow-y-auto p-4">
                {msgs.map((m) => {
                  const color = colorOf.get(m.author ?? "") ?? "#71717a";
                  const isHit = m.i === index;
                  if (m.kind === "system")
                    return (
                      <li key={m.i} className="py-1 text-center text-[11px] text-zinc-500">
                        {m.text}
                      </li>
                    );
                  return (
                    <li
                      key={m.i}
                      ref={isHit ? (el) => el?.scrollIntoView({ block: "center" }) : undefined}
                      className={cn(
                        "rounded-2xl border px-3.5 py-2.5",
                        isHit ? "border-amber-400/40 bg-amber-400/[0.06]" : "border-white/[0.05] bg-white/[0.02]",
                      )}
                    >
                      <p className="flex items-center gap-2 text-[11px]">
                        <span className="font-medium" style={{ color }}>
                          {m.author}
                        </span>
                        <span className="text-zinc-500">{dateLabel(m.ts, true)}</span>
                      </p>
                      <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-zinc-200">
                        {m.kind === "media" ? (
                          <span className="inline-flex items-center gap-1 italic text-zinc-500">
                            <RiImageLine className="h-4 w-4" aria-hidden="true" /> {m.media ?? "media"}
                          </span>
                        ) : m.kind === "deleted" ? (
                          <span className="italic text-zinc-500">Message deleted</span>
                        ) : isHit ? (
                          <Highlighted text={m.text} q={q} />
                        ) : (
                          m.text
                        )}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </Dialog.Panel>
          </Transition.Child>
        </div>
      </Dialog>
    </Transition>
  );
}
