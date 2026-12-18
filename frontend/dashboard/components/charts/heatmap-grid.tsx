"use client";
import { useState } from "react";
import { hexToRgba, full } from "./utils";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const hourLabel = (h: number) => (h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`);

/** 7 x 24 weekday-by-hour heatmap. matrix[0]=Mon. */
export function WeekHourHeatmap({ matrix, color = "#8b5cf6", label }: { matrix: number[][]; color?: string; label: string }) {
  const max = Math.max(1, ...matrix.flat());
  const [hover, setHover] = useState<{ d: number; h: number } | null>(null);
  const cell = hover ? (matrix[hover.d]?.[hover.h] ?? 0) : null;
  return (
    <div>
      <div className="flex gap-2" role="img" aria-label={label}>
        <div className="grid shrink-0 grid-rows-7 gap-[3px] pr-1 text-[10px] text-zinc-500">
          {DAYS.map((d) => (
            <span key={d} className="flex items-center leading-none">
              {d}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div
            className="grid gap-[3px]"
            style={{ gridTemplateColumns: "repeat(24, minmax(0, 1fr))" }}
            onPointerLeave={() => setHover(null)}
          >
            {matrix.map((row, d) =>
              row.map((v, h) => {
                const t = v / max;
                return (
                  <div
                    key={`${d}-${h}`}
                    onPointerEnter={() => setHover({ d, h })}
                    onPointerDown={() => setHover({ d, h })}
                    className="aspect-square rounded-[3px] transition-transform hover:scale-110"
                    style={{
                      background: v === 0 ? "rgba(255,255,255,0.035)" : hexToRgba(color, 0.12 + Math.pow(t, 0.75) * 0.88),
                      outline: hover && hover.d === d && hover.h === h ? "1px solid rgba(255,255,255,0.7)" : undefined,
                    }}
                  />
                );
              }),
            )}
          </div>
          <div className="mt-1.5 grid text-[10px] text-zinc-500" style={{ gridTemplateColumns: "repeat(24, minmax(0, 1fr))" }}>
            {Array.from({ length: 24 }).map((_, h) => (
              <span key={h} className="text-center">
                {h % 6 === 0 ? hourLabel(h) : ""}
              </span>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-3 h-4 text-xs text-zinc-400" aria-live="polite">
        {hover && cell != null
          ? `${DAYS[hover.d]} ${String(hover.h).padStart(2, "0")}:00–${String(hover.h).padStart(2, "0")}:59 · ${full(cell)} messages`
          : "Hover or tap a cell for details"}
      </p>
    </div>
  );
}
