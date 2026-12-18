"use client";
import { useState } from "react";
import type { Highlight } from "@/lib/types";
import { SectionHeader } from "@/components/ui/section-header";
import { cn } from "@/utils/cn";

const INITIAL = 8;

export function Highlights({ highlights }: { highlights: Highlight[] }) {
  const [all, setAll] = useState(false);
  if (!highlights.length) return null;
  const extra = highlights.length - INITIAL;
  return (
    <div>
      <SectionHeader
        eyebrow="Highlights"
        title="What stands out"
        description="Quick reads on how this chat really works."
        actions={
          extra > 0 ? (
            <button
              type="button"
              onClick={() => setAll((v) => !v)}
              aria-expanded={all}
              className="hidden rounded-lg px-3 py-1.5 text-sm font-medium text-violet-300 hover:bg-white/[0.05] hover:text-violet-200 sm:inline-flex"
            >
              {all ? "Show fewer" : `Show all ${highlights.length}`}
            </button>
          ) : undefined
        }
      />
      <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3 xl:grid-cols-4">
        {highlights.map((h, i) => (
          <li key={h.id} className={cn("card card-pad w-[78%] shrink-0 snap-start sm:w-auto", !all && i >= INITIAL && "sm:hidden")}>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-xl" aria-hidden="true">
                {h.icon}
              </span>
              <div className="min-w-0">
                <p className="text-xs text-zinc-500">{h.title}</p>
                <p className="truncate font-semibold text-zinc-100">{h.value}</p>
              </div>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400">{h.detail}</p>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-center text-[11px] text-zinc-500 sm:hidden">Swipe for more · {highlights.length} highlights</p>
    </div>
  );
}
