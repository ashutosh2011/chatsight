"use client";
import { useMemo, useRef, useState } from "react";
import { ChartTooltip } from "./tooltip";
import { compact, full, hexToRgba, labelEvery, niceMax, seriesValue, useWidth, type Series } from "./utils";

type Row = Record<string, unknown>;

function path(points: Array<[number, number]>, smooth: boolean) {
  if (!points.length) return "";
  if (!smooth || points.length < 3) return "M" + points.map((p) => p.join(",")).join("L");
  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const cx = (x0 + x1) / 2;
    d += `C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
  }
  return d;
}

/**
 * Multi-series line/area chart. Optional brush: drag across the overview strip to zoom.
 * `domain` lets callers fix the y range (e.g. -1..1 for sentiment).
 */
export function LineChart({
  data,
  xKey,
  series,
  height = 240,
  area = true,
  smooth = true,
  brush = false,
  formatX = (v) => String(v),
  formatTooltipX,
  formatValue = full,
  formatY = compact,
  domain,
  ariaLabel,
}: {
  data: Row[];
  xKey: string;
  series: Series[];
  height?: number;
  area?: boolean;
  smooth?: boolean;
  brush?: boolean;
  formatX?: (v: string) => string;
  formatTooltipX?: (v: string) => string;
  formatValue?: (n: number) => string;
  formatY?: (n: number) => string;
  domain?: [number, number];
  ariaLabel: string;
}) {
  const { ref, width } = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const [win, setWin] = useState<[number, number] | null>(null);

  const [lo, hi] = win ?? [0, Math.max(0, data.length - 1)];
  const view = useMemo(() => data.slice(lo, hi + 1), [data, lo, hi]);
  const values = useMemo(() => view.map((row) => series.map((s) => seriesValue(row, s, series))), [view, series]);

  const padL = 38;
  const padB = 22;
  const padT = 10;
  const innerW = Math.max(0, width - padL - 6);
  const innerH = height - padB - padT;
  const flat = values.flat();
  const nm = niceMax(Math.max(0, ...flat));
  const [dMin, dMax] = domain ?? [0, nm.max];
  const ticks = domain ? [dMin, (dMin + dMax) / 2, dMax] : Array.from({ length: Math.round(nm.max / nm.step) + 1 }, (_, i) => i * nm.step);
  const n = view.length;
  const x = (i: number) => padL + (n <= 1 ? innerW / 2 : (i / (n - 1)) * innerW);
  const y = (v: number) => padT + innerH - ((v - dMin) / (dMax - dMin || 1)) * innerH;
  const every = labelEvery(n, innerW, 64);

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left - padL;
    const i = n <= 1 ? 0 : Math.round((px / innerW) * (n - 1));
    setHover(i >= 0 && i < n ? i : null);
  };

  const base = y(Math.max(dMin, 0));

  return (
    <div className="w-full">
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
            <defs>
              {series.map((s, si) => (
                <linearGradient key={s.key} id={`lg-${si}-${s.color.slice(1)}`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor={s.color} stopOpacity={series.length > 2 ? 0.12 : 0.28} />
                  <stop offset="1" stopColor={s.color} stopOpacity="0" />
                </linearGradient>
              ))}
            </defs>
            {ticks.map((v, i) => (
              <g key={i}>
                <line
                  x1={padL}
                  x2={width}
                  y1={y(v)}
                  y2={y(v)}
                  stroke={v === 0 && domain ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.06)"}
                />
                <text x={padL - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-zinc-500 text-[10px] tabular">
                  {formatY(v)}
                </text>
              </g>
            ))}
            {series.map((s, si) => {
              const pts = values.map((vs, i) => [x(i), y(vs[si])] as [number, number]);
              const d = path(pts, smooth);
              return (
                <g key={s.key}>
                  {area && pts.length > 1 && (
                    <path d={`${d}L${pts[pts.length - 1][0]},${base}L${pts[0][0]},${base}Z`} fill={`url(#lg-${si}-${s.color.slice(1)})`} />
                  )}
                  <path d={d} fill="none" stroke={s.color} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" />
                </g>
              );
            })}
            {hover != null && (
              <g>
                <line x1={x(hover)} x2={x(hover)} y1={padT} y2={padT + innerH} stroke="rgba(255,255,255,0.18)" strokeDasharray="3 3" />
                {series.map((s, si) => (
                  <circle key={s.key} cx={x(hover)} cy={y(values[hover][si])} r={3.5} fill={s.color} stroke="#07070b" strokeWidth={1.5} />
                ))}
              </g>
            )}
            {view.map((row, i) =>
              i % every === 0 ? (
                <text key={i} x={x(i)} y={height - 6} textAnchor="middle" className="fill-zinc-500 text-[10px]">
                  {formatX(String(row[xKey]))}
                </text>
              ) : null,
            )}
          </svg>
        )}
        {hover != null && view[hover] && (
          <ChartTooltip
            x={x(hover)}
            containerWidth={width}
            title={(formatTooltipX ?? formatX)(String(view[hover][xKey]))}
            rows={series.map((s, si) => ({ s, v: values[hover][si] }))}
            format={formatValue}
          />
        )}
      </div>
      {brush && data.length > 20 && (
        <Brush
          data={data}
          series={series}
          win={win}
          onChange={setWin}
          width={width}
          padL={padL}
          labels={[formatX(String(data[lo]?.[xKey] ?? "")), formatX(String(data[hi]?.[xKey] ?? ""))]}
        />
      )}
    </div>
  );
}

function Brush({
  data,
  series,
  win,
  onChange,
  width,
  padL,
  labels,
}: {
  data: Row[];
  series: Series[];
  win: [number, number] | null;
  onChange: (w: [number, number] | null) => void;
  width: number;
  padL: number;
  labels: [string, string];
}) {
  const h = 44;
  const innerW = Math.max(0, width - padL - 6);
  const totals = data.map((r) => Number(r.total ?? 0) || series.reduce((a, s) => a + seriesValue(r, s, series), 0));
  const max = Math.max(1, ...totals);
  const n = data.length;
  const x = (i: number) => padL + (i / (n - 1)) * innerW;
  const idx = (px: number) => Math.max(0, Math.min(n - 1, Math.round(((px - padL) / innerW) * (n - 1))));
  const anchor = useRef<number | null>(null);
  const d = "M" + totals.map((v, i) => `${x(i)},${h - 4 - (v / max) * (h - 10)}`).join("L") + `L${x(n - 1)},${h - 4}L${x(0)},${h - 4}Z`;

  const pos = (e: React.PointerEvent<SVGSVGElement>) => e.clientX - e.currentTarget.getBoundingClientRect().left;

  const keyStep = (e: React.KeyboardEvent) => {
    const [a, b] = win ?? [0, n - 1];
    const span = b - a;
    const stepBy = Math.max(1, Math.round(span * 0.1));
    if (e.key === "ArrowLeft") {
      const na = Math.max(0, a - stepBy);
      onChange([na, na + span]);
      e.preventDefault();
    } else if (e.key === "ArrowRight") {
      const nb = Math.min(n - 1, b + stepBy);
      onChange([nb - span, nb]);
      e.preventDefault();
    } else if (e.key === "Escape") onChange(null);
  };

  const [a, b] = win ?? [0, n - 1];
  return (
    <div className="mt-2">
      <div className="flex items-center justify-between text-[11px] text-zinc-500">
        <span>{win ? `${labels[0]} – ${labels[1]}` : "Drag across the strip to zoom"}</span>
        {win && (
          <button type="button" onClick={() => onChange(null)} className="rounded px-1.5 py-0.5 text-violet-300 hover:text-violet-200">
            Reset zoom
          </button>
        )}
      </div>
      {width > 0 && (
        <svg
          width={width}
          height={h}
          className="mt-1 cursor-crosshair touch-none"
          role="slider"
          tabIndex={0}
          aria-label="Zoom range. Drag to select, arrow keys to pan, Escape to reset."
          aria-valuemin={0}
          aria-valuemax={n - 1}
          aria-valuenow={a}
          aria-valuetext={`${labels[0]} to ${labels[1]}`}
          onKeyDown={keyStep}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            anchor.current = idx(pos(e));
          }}
          onPointerMove={(e) => {
            if (anchor.current == null) return;
            const j = idx(pos(e));
            const lo = Math.min(anchor.current, j);
            const hi = Math.max(anchor.current, j);
            if (hi - lo >= 2) onChange([lo, hi]);
          }}
          onPointerUp={() => {
            anchor.current = null;
          }}
          onDoubleClick={() => onChange(null)}
        >
          <rect x={padL} y={0} width={innerW} height={h} rx={8} fill="rgba(255,255,255,0.02)" />
          <path d={d} fill={hexToRgba(series[0]?.color ?? "#8b5cf6", 0.25)} />
          {win && (
            <>
              <rect x={padL} y={0} width={x(a) - padL} height={h} fill="rgba(7,7,11,0.6)" />
              <rect x={x(b)} y={0} width={padL + innerW - x(b)} height={h} fill="rgba(7,7,11,0.6)" />
              <rect x={x(a)} y={0.5} width={Math.max(2, x(b) - x(a))} height={h - 1} rx={6} fill="none" stroke="rgba(167,139,250,0.7)" />
            </>
          )}
        </svg>
      )}
    </div>
  );
}
