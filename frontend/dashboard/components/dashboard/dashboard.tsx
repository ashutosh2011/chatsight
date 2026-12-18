"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { RiSparkling2Line, RiAddLine, RiErrorWarningLine, RiArrowDownSLine } from "@remixicon/react";
import type { AIInsights, ChatStats, ParsedChat } from "@/lib/types";
import { useChatAnalysis } from "@/lib/hooks";
import { formatDate, formatNumber } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LazyMount } from "@/components/ui/lazy-mount";
import { SectionErrorBoundary } from "./error-boundary";
import { SectionNav, type NavSection } from "./section-nav";
import { FilterPanel, FilterToggle } from "./filter-bar";
import { Overview } from "./overview";
import { Highlights } from "./highlights";
import { People } from "./people";
import { Activity } from "./activity";
import { Words } from "./words";
import { SearchSection } from "./search";
import { ShareSection } from "@/components/share/share-section";
import { chatTitle } from "@/components/share/share-card";

const AiLab = dynamic(() => import("@/components/ai/ai-lab"), {
  ssr: false,
  loading: () => <AiSkeleton />,
});
const Wrapped = dynamic(() => import("@/components/wrapped/wrapped"), { ssr: false });

function AiSkeleton() {
  return (
    <div className="grid gap-3 md:grid-cols-2" aria-hidden="true">
      <Skeleton className="h-64" />
      <Skeleton className="h-64" />
      <Skeleton className="h-64" />
      <Skeleton className="h-64" />
    </div>
  );
}

const SECTIONS: NavSection[] = [
  { id: "overview", label: "Overview" },
  { id: "highlights", label: "Highlights" },
  { id: "people", label: "People" },
  { id: "activity", label: "Activity" },
  { id: "words", label: "Words" },
  { id: "search", label: "Search" },
  { id: "ai", label: "AI Lab" },
  { id: "share", label: "Share" },
];

function Section({ id, name, children }: { id: string; name: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-label={name} className="scroll-mt-32 py-8 sm:py-10">
      <SectionErrorBoundary name={name}>{children}</SectionErrorBoundary>
    </section>
  );
}

export function Dashboard({ chat, stats }: { chat: ParsedChat; stats: ChatStats }) {
  const { filter, setFilter, progress, reset } = useChatAnalysis();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [wrappedOpen, setWrappedOpen] = useState(false);
  const [insights, setInsights] = useState<AIInsights | null>(null);

  // Remember every author's color so deselected people keep theirs in the filter chips.
  const colors = useRef(new Map<string, string>());
  stats.authors.forEach((a) => colors.current.set(a.author, a.color));
  const colorOf = (a: string) => colors.current.get(a) ?? "#71717a";

  const activeFilters = (filter.authors ? 1 : 0) + (filter.from || filter.to ? 1 : 0);
  const updating = progress.stage === "analyzing";
  const sections = useMemo(() => SECTIONS.filter((s) => s.id !== "highlights" || stats.highlights.length > 0), [stats.highlights.length]);
  const empty = stats.totals.messages === 0;
  const title = chatTitle(chat, stats);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [chat]);

  return (
    <main className="pb-24">
      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 sm:pt-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="eyebrow">{chat.isGroup ? `Group · ${chat.authors.length} people` : "Chat"}</p>
            <h1 className="mt-1 truncate text-2xl font-semibold tracking-tight text-white sm:text-3xl">{title}</h1>
            <p className="mt-1 text-sm text-zinc-400">
              {formatDate(chat.messages[0]?.ts ?? 0)} – {formatDate(chat.messages[chat.messages.length - 1]?.ts ?? 0)}
              {chat.format.platform !== "unknown" && <> · {chat.format.platform === "ios" ? "iPhone" : "Android"} export</>}
            </p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => setWrappedOpen(true)} disabled={empty}>
              <RiSparkling2Line className="h-4 w-4" aria-hidden="true" />
              Play Wrapped
            </Button>
            <Button variant="outline" onClick={reset}>
              <RiAddLine className="h-4 w-4" aria-hidden="true" />
              New chat
            </Button>
          </div>
        </div>
        {chat.warnings.length > 0 && <Warnings warnings={chat.warnings} />}
      </div>

      <div className="sticky top-14 z-30 mt-6 border-y border-white/[0.06] bg-ink-950/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2 sm:px-6">
          <SectionNav sections={sections} />
          <FilterToggle open={filtersOpen} onToggle={() => setFiltersOpen((v) => !v)} count={activeFilters} busy={updating} />
        </div>
        <FilterPanel
          chat={chat}
          filter={filter}
          setFilter={setFilter}
          colorOf={colorOf}
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
        />
      </div>

      <div className={`mx-auto max-w-7xl px-4 transition-opacity sm:px-6 ${updating ? "opacity-60" : ""}`}>
        {empty ? (
          <div className="card mt-10 p-10 text-center">
            <p className="text-lg font-semibold text-zinc-100">No messages match these filters</p>
            <p className="mt-1 text-sm text-zinc-400">Try a wider date range or include more people.</p>
            <Button className="mt-5" variant="secondary" onClick={() => setFilter({ authors: null, from: null, to: null })}>
              Clear filters
            </Button>
          </div>
        ) : (
          <>
            <Section id="overview" name="Overview">
              <Overview stats={stats} chat={chat} />
            </Section>
            {stats.highlights.length > 0 && (
              <Section id="highlights" name="Highlights">
                <Highlights highlights={stats.highlights} />
              </Section>
            )}
            <Section id="people" name="People">
              <People stats={stats} />
            </Section>
            <Section id="activity" name="Activity">
              <Activity stats={stats} />
            </Section>
            <Section id="words" name="Words">
              <Words stats={stats} />
            </Section>
            <Section id="search" name="Search">
              <SearchSection stats={stats} />
            </Section>
            <Section id="ai" name="AI Lab">
              <LazyMount fallback={<AiSkeleton />}>
                <AiLab stats={stats} onInsights={setInsights} />
              </LazyMount>
            </Section>
            <Section id="share" name="Share">
              <ShareSection stats={stats} chat={chat} onOpenWrapped={() => setWrappedOpen(true)} vibe={insights?.vibe} />
            </Section>
          </>
        )}
      </div>
      {wrappedOpen && <Wrapped stats={stats} chat={chat} insights={insights} onClose={() => setWrappedOpen(false)} />}
    </main>
  );
}

function Warnings({ warnings }: { warnings: string[] }) {
  return (
    <details className="group mt-4 rounded-xl border border-amber-400/20 bg-amber-400/[0.05] text-sm [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-3.5 py-2.5 text-amber-100">
        <RiErrorWarningLine className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="flex-1">{warnings.length === 1 ? "One note" : `${warnings.length} notes`} from reading this file</span>
        <RiArrowDownSLine className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <ul className="list-disc space-y-1 px-8 pb-3 text-amber-100/75">
        {warnings.map((w, i) => (
          <li key={i}>{w}</li>
        ))}
      </ul>
    </details>
  );
}
