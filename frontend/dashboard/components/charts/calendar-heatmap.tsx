"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/utils/cn";
import { dayLabel, full, hexToRgba } from "./utils";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** GitHub-style year grid from a date -> count map. Weeks run Monday..Sunday. */
export function CalendarHeatmap({ calendar, color = "#8b5cf6" }: { calendar: Record<string, number>; color?: string }) {
  const years = useMemo(() => {
    const ys = new Set(Object.keys(calendar).map((d) => Number(d.slice(0, 4))));
    return Array.from(ys).sort((a, b) => b - a);
  }, [calendar]);
  const [year, setYear] = useState<number | null>(null);
  const y = year ?? years[0] ?? new Date().getFullYear();
  const [hover, setHover] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  // On narrow screens, start the newest year scrolled to its latest weeks.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = y === years[0] ? el.scrollWidth : 0;
  }, [y, years]);

  const { weeks, monthCols, max, total, active } = useMemo(() => {
    const start = new Date(y, 0, 1);
    const offset = (start.getDay() + 6) % 7; // Monday = 0
    const cursor = new Date(y, 0, 1 - offset);
    const weeks: Array<Array<{ date: string; v: number; inYear: boolean }>> = [];
    const monthCols: Array<{ col: number; label: string }> = [];
    let max = 0;
    let total = 0;
    let active = 0;
    let lastMonth = -1;
    const end = new Date(y, 11, 31);
    while (cursor <= end) {
      const week: Array<{ date: string; v: number; inYear: boolean }> = [];
      for (let d = 0; d < 7; d++) {
        const key = iso(cursor);
        const inYear = cursor.getFullYear() === y;
        const v = inYear ? (calendar[key] ?? 0) : 0;
        if (inYear) {
          max = Math.max(max, v);
          total += v;
          if (v > 0) active++;
          if (cursor.getMonth() !== lastMonth && cursor.getDate() <= 7) {
            lastMonth = cursor.getMonth();
            monthCols.push({ col: weeks.length, label: MONTHS[lastMonth] });
          }
        }
        week.push({ date: key, v, inYear });
        cursor.setDate(cursor.getDate() + 1);
      }
      weeks.push(week);
    }
    return { weeks, monthCols, max, total, active };
  }, [calendar, y]);

  const cell = 12;
  const gap = 3;
  const w = weeks.length * (cell + gap);
  const h = 7 * (cell + gap);
  const level = (v: number) => (v === 0 ? 0 : Math.ceil((v / Math.max(1, max)) * 4));
  const fill = (v: number) => (v === 0 ? "rgba(255,255,255,0.04)" : hexToRgba(color, [0, 0.28, 0.5, 0.75, 1][level(v)]));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-zinc-400">
          <span className="font-medium text-zinc-200">{full(total)}</span> messages on{" "}
          <span className="font-medium text-zinc-200">{active}</span> days in {y}
        </p>
        {years.length > 1 && (
          <div className="no-scrollbar flex max-w-full gap-1 overflow-x-auto" role="tablist" aria-label="Year">
            {years.map((yy) => (
              <button
                key={yy}
                role="tab"
                aria-selected={yy === y}
                onClick={() => setYear(yy)}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-medium tabular transition-colors",
                  yy === y ? "bg-white/[0.1] text-white" : "text-zinc-500 hover:text-zinc-200",
                )}
              >
                {yy}
              </button>
            ))}
          </div>
        )}
      </div>
      <div ref={scroller} className="scroll-thin -mx-1 overflow-x-auto px-1 pb-2">
        <svg width={w + 28} height={h + 18} role="img" aria-label={`Daily message calendar for ${y}`} onPointerLeave={() => setHover(null)}>
          <g transform="translate(28,16)">
            {monthCols.map((m) => (
              <text key={m.label} x={m.col * (cell + gap)} y={-5} className="fill-zinc-500 text-[10px]">
                {m.label}
              </text>
            ))}
            {["Mon", "Wed", "Fri"].map((d, i) => (
              <text key={d} x={-6} y={i * 2 * (cell + gap) + cell - 2} textAnchor="end" className="fill-zinc-500 text-[9px]">
                {d}
              </text>
            ))}
            {weeks.map((wk, wi) =>
              wk.map((c, di) =>
                c.inYear ? (
                  <rect
                    key={c.date}
                    x={wi * (cell + gap)}
                    y={di * (cell + gap)}
                    width={cell}
                    height={cell}
                    rx={3}
                    fill={fill(c.v)}
                    stroke={hover === c.date ? "rgba(255,255,255,0.8)" : "none"}
                    onPointerEnter={() => setHover(c.date)}
                    onPointerDown={() => setHover(c.date)}
                  />
                ) : null,
              ),
            )}
          </g>
        </svg>
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
        <span aria-live="polite" className="min-h-4">
          {hover ? `${dayLabel(hover)} · ${full(calendar[hover] ?? 0)} messages` : "Hover or tap a day"}
        </span>
        <span className="flex items-center gap-1">
          Less
          {[0, 1, 2, 3, 4].map((l) => (
            <span
              key={l}
              className="h-2.5 w-2.5 rounded-[3px]"
              style={{ background: l === 0 ? "rgba(255,255,255,0.04)" : hexToRgba(color, [0, 0.28, 0.5, 0.75, 1][l]) }}
            />
          ))}
          More
        </span>
      </div>
    </div>
  );
}
