"use client";
import { useEffect, useMemo, useState } from "react";
import { RiFilter3Line, RiLoader4Line, RiCloseLine, RiCheckLine } from "@remixicon/react";
import type { ChatFilter } from "@/lib/contract";
import type { ParsedChat } from "@/lib/types";
import { cn } from "@/utils/cn";
import { Segmented } from "@/components/ui/segmented";

type Preset = "all" | "12m" | "30d" | "custom";
const DAY = 86_400_000;

const toInput = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const fromInput = (s: string, endOfDay = false) => {
  const [y, m, d] = s.split("-").map(Number);
  if (!y || !m || !d) return null;
  return endOfDay ? new Date(y, m - 1, d, 23, 59, 59, 999).getTime() : new Date(y, m - 1, d).getTime();
};

export function useChatRange(chat: ParsedChat) {
  return useMemo(() => {
    const msgs = chat.messages;
    return { start: msgs[0]?.ts ?? Date.now(), end: msgs[msgs.length - 1]?.ts ?? Date.now() };
  }, [chat]);
}

export function FilterPanel({
  chat,
  filter,
  setFilter,
  colorOf,
  open,
  onClose,
}: {
  chat: ParsedChat;
  filter: ChatFilter;
  setFilter: (f: Partial<ChatFilter>) => void;
  colorOf: (a: string) => string;
  open: boolean;
  onClose: () => void;
}) {
  const range = useChatRange(chat);
  const [preset, setPreset] = useState<Preset>(filter.from || filter.to ? "custom" : "all");
  const [showAll, setShowAll] = useState(false);
  // Clearing filters elsewhere (e.g. the empty state) resets the preset too.
  useEffect(() => {
    if (!filter.from && !filter.to) setPreset("all");
  }, [filter.from, filter.to]);
  const authors = chat.authors;
  const visibleAuthors = showAll ? authors : authors.slice(0, 12);
  const selected = filter.authors;

  const toggle = (a: string) => {
    if (!selected) return setFilter({ authors: [a] });
    const next = selected.includes(a) ? selected.filter((x) => x !== a) : [...selected, a];
    setFilter({ authors: next.length === 0 || next.length === authors.length ? null : next });
  };

  const applyPreset = (p: Preset) => {
    setPreset(p);
    if (p === "all") setFilter({ from: null, to: null });
    if (p === "12m") setFilter({ from: Math.max(range.start, range.end - 365 * DAY), to: null });
    if (p === "30d") setFilter({ from: Math.max(range.start, range.end - 30 * DAY), to: null });
    if (p === "custom") setFilter({ from: filter.from ?? range.start, to: filter.to ?? range.end });
  };

  return (
    <div id="filter-panel" hidden={!open} className="border-t border-white/[0.06] bg-ink-950/95 backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-10">
          <fieldset className="min-w-0 flex-1">
            <legend className="eyebrow mb-2">People</legend>
            <div className="flex flex-wrap gap-1.5">
              <Chip active={!selected} onClick={() => setFilter({ authors: null })}>
                Everyone
              </Chip>
              {visibleAuthors.map((a) => (
                <Chip key={a} active={!!selected?.includes(a)} onClick={() => toggle(a)} color={colorOf(a)}>
                  {a}
                </Chip>
              ))}
              {authors.length > 12 && (
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="rounded-full px-3 py-1.5 text-xs text-violet-300 hover:text-violet-200"
                >
                  {showAll ? "Show fewer" : `+${authors.length - 12} more`}
                </button>
              )}
            </div>
          </fieldset>
          <fieldset>
            <legend className="eyebrow mb-2">Date range</legend>
            <Segmented<Preset>
              label="Date range"
              value={preset}
              onChange={applyPreset}
              options={[
                { value: "all", label: "All time" },
                { value: "12m", label: "Last 12 months" },
                { value: "30d", label: "Last 30 days" },
                { value: "custom", label: "Custom" },
              ]}
            />
            {preset === "custom" && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <label className="flex items-center gap-2 text-zinc-400">
                  From
                  <input
                    type="date"
                    className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-zinc-100"
                    min={toInput(range.start)}
                    max={toInput(range.end)}
                    value={toInput(filter.from ?? range.start)}
                    onChange={(e) => {
                      const v = fromInput(e.target.value);
                      if (v != null) setFilter({ from: v });
                    }}
                  />
                </label>
                <label className="flex items-center gap-2 text-zinc-400">
                  To
                  <input
                    type="date"
                    className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-zinc-100"
                    min={toInput(range.start)}
                    max={toInput(range.end)}
                    value={toInput(filter.to ?? range.end)}
                    onChange={(e) => {
                      const v = fromInput(e.target.value, true);
                      if (v != null) setFilter({ to: v });
                    }}
                  />
                </label>
              </div>
            )}
            <p className="mt-2 text-[11px] text-zinc-500">Relative ranges count back from the last message in the chat.</p>
          </fieldset>
        </div>
        <div className="mt-4 flex justify-end lg:hidden">
          <button type="button" onClick={onClose} className="rounded-lg bg-white/[0.08] px-3 py-1.5 text-sm font-medium text-zinc-100">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function Chip({ active, onClick, color, children }: { active: boolean; onClick: () => void; color?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex max-w-[14rem] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
        active
          ? "border-white/20 bg-white/[0.1] text-white"
          : "border-white/[0.08] text-zinc-400 hover:border-white/15 hover:text-zinc-200",
      )}
    >
      {color ? (
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" />
      ) : active ? (
        <RiCheckLine className="h-3.5 w-3.5" aria-hidden="true" />
      ) : null}
      <span className="truncate">{children}</span>
    </button>
  );
}

export function FilterToggle({ open, onToggle, count, busy }: { open: boolean; onToggle: () => void; count: number; busy: boolean }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls="filter-panel"
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors",
        open || count ? "border-violet-400/30 bg-violet-500/10 text-violet-100" : "border-white/10 text-zinc-300 hover:bg-white/[0.06]",
      )}
    >
      {busy ? (
        <RiLoader4Line className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : open ? (
        <RiCloseLine className="h-4 w-4" aria-hidden="true" />
      ) : (
        <RiFilter3Line className="h-4 w-4" aria-hidden="true" />
      )}
      <span className="hidden sm:inline">Filters</span>
      {count > 0 && (
        <span className="rounded-full bg-violet-500 px-1.5 text-[10px] font-semibold leading-4 text-white" aria-label={`${count} active`}>
          {count}
        </span>
      )}
      <span className="sr-only" aria-live="polite">
        {busy ? "Updating results" : ""}
      </span>
    </button>
  );
}
