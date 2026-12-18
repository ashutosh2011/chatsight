"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/utils/cn";

export interface NavSection {
  id: string;
  label: string;
}

/** Horizontal section tabs with scrollspy. */
export function SectionNav({ sections }: { sections: NavSection[] }) {
  const [active, setActive] = useState(sections[0]?.id);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    const visible = new Map<string, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) visible.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0);
        const best = sections.find((s) => (visible.get(s.id) ?? 0) > 0);
        if (best) setActive(best.id);
      },
      { rootMargin: "-140px 0px -55% 0px", threshold: [0, 0.01, 0.2] },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections]);

  useEffect(() => {
    // Scroll only the tab strip (not the page) so it never interrupts a smooth page scroll.
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>(`[data-id="${active}"]`);
    if (list && el) list.scrollTo({ left: el.offsetLeft - list.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
  }, [active]);

  return (
    <nav aria-label="Dashboard sections" className="min-w-0 flex-1">
      <ul ref={listRef} className="no-scrollbar relative flex gap-1 overflow-x-auto">
        {sections.map((s) => (
          <li key={s.id} data-id={s.id}>
            <a
              href={`#${s.id}`}
              aria-current={active === s.id ? "true" : undefined}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                history.replaceState(null, "", `#${s.id}`);
                setActive(s.id);
              }}
              className={cn(
                "block whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                active === s.id ? "bg-white/[0.1] text-white" : "text-zinc-400 hover:text-zinc-100",
              )}
            >
              {s.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
