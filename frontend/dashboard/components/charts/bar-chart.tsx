"use client";
import { useMemo, useState } from "react";
import { ChartTooltip } from "./tooltip";
import { compact, full, labelEvery, niceMax, seriesValue, useWidth, type Series } from "./utils";

type Row = Record<string, unknown>;

/** Vertical bars, stacked by series. Hover/tap a column for a breakdown. */
export function BarChart({
  data,
  xKey,
  series,
  height = 240,
  formatX = (v) => String(v),
  formatTooltipX,
  formatValue = full,
  ariaLabel,
  minLabelPx = 52,
}: {
  data: Row[];
  xKey: string;
  series: Series[];
  height?: number;
  formatX?: (v: string) => string;
  formatTooltipX?: (v: string) => string;
  formatValue?: (n: number) => string;
  ariaLabel: string;
  minLabelPx?: number;
}) {
  const { ref, width } = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const padL = 36;
  const padB = 22;
  const padT = 8;
  const innerW = Math.max(0, width - padL);
  const innerH = height - padB - padT;

  const stacks = useMemo(() => data.map((row) => series.map((s) => seriesValue(row, s, series))), [data, series]);
  const totals = stacks.map((st) => st.reduce((a, b) => a + b, 0));
  const { max, step } = niceMax(Math.max(0, ...totals));
  const n = data.length;
  const band = n ? innerW / n : 0;
  const barW = Math.max(1, Math.min(42, band * 0.72));
  const every = labelEvery(n, innerW, minLabelPx);
  const y = (v: number) => padT + innerH - (v / max) * innerH;

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.floor((e.clientX - rect.left - padL) / band);
    setHover(i >= 0 && i < n ? i : null);
  };

  return (
    <div ref={ref} className="relative w-full select-none" style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={ariaLabel}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
          className="touch-pan-y"
        >
          {Array.from({ length: Math.round(max / step) + 1 }).map((_, i) => {
            const v = i * step;
            return (
              <g key={i}>
                <line x1={padL} x2={width} y1={y(v)} y2={y(v)} stroke="rgba(255,255,255,0.06)" />
                <text x={padL - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-zinc-500 text-[10px] tabular">
                  {compact(v)}
                </text>
              </g>
            );
          })}
          {stacks.map((st, i) => {
            let acc = 0;
            const x = padL + i * band + (band - barW) / 2;
            const dim = hover != null && hover !== i;
            return (
              <g key={i} opacity={dim ? 0.45 : 1} style={{ transition: "opacity 120ms" }}>
                {hover === i && <rect x={padL + i * band} y={padT} width={band} height={innerH} fill="rgba(255,255,255,0.03)" />}
                {st.map((v, si) => {
                  if (v <= 0) return null;
                  const y0 = y(acc);
                  acc += v;
                  const y1 = y(acc);
                  const isTop = st.slice(si + 1).every((x) => x <= 0);
                  const r = isTop ? Math.min(3, barW / 2) : 0;
                  const h = Math.max(0.5, y0 - y1);
                  return <path key={si} d={roundedTop(x, y1, barW, h, r)} fill={series[si].color} />;
                })}
              </g>
            );
          })}
          {data.map((row, i) =>
            i % every === 0 ? (
              <text key={i} x={padL + i * band + band / 2} y={height - 6} textAnchor="middle" className="fill-zinc-500 text-[10px]">
                {formatX(String(row[xKey]))}
              </text>
            ) : null,
          )}
        </svg>
      )}
      {hover != null && data[hover] && (
        <ChartTooltip
          x={padL + hover * band + band / 2}
          containerWidth={width}
          title={(formatTooltipX ?? formatX)(String(data[hover][xKey]))}
          rows={series.map((s, si) => ({ s, v: stacks[hover][si] })).filter((r) => series.length === 1 || r.v > 0)}
          total={totals[hover]}
          format={formatValue}
        />
      )}
    </div>
  );
}

function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  if (r <= 0 || h < r) return `M${x},${y}h${w}v${h}h${-w}z`;
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}z`;
}
