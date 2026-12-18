import type { Series } from "./utils";

/** Radar for a handful of axes. values[seriesKey][axis] in 0..1 */
export function RadarChart({
  axes,
  series,
  values,
  size = 280,
  ariaLabel,
}: {
  axes: string[];
  series: Series[];
  values: Record<string, Record<string, number>>;
  size?: number;
  ariaLabel: string;
}) {
  const c = size / 2;
  const r = c - 38;
  const max = Math.max(0.0001, ...series.flatMap((s) => axes.map((a) => values[s.key]?.[a] ?? 0)));
  const scale = max < 0.5 ? max * 1.15 : 1;
  const pt = (i: number, t: number) => {
    const ang = (Math.PI * 2 * i) / axes.length - Math.PI / 2;
    return [c + Math.cos(ang) * r * t, c + Math.sin(ang) * r * t] as const;
  };
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto w-full max-w-[320px]" role="img" aria-label={ariaLabel}>
      {[0.25, 0.5, 0.75, 1].map((t) => (
        <polygon key={t} points={axes.map((_, i) => pt(i, t).join(",")).join(" ")} fill="none" stroke="rgba(255,255,255,0.07)" />
      ))}
      {axes.map((a, i) => {
        const [x, y] = pt(i, 1);
        const [lx, ly] = pt(i, 1.17);
        return (
          <g key={a}>
            <line x1={c} y1={c} x2={x} y2={y} stroke="rgba(255,255,255,0.06)" />
            <text
              x={lx}
              y={ly}
              dy="0.32em"
              textAnchor={Math.abs(lx - c) < 4 ? "middle" : lx > c ? "start" : "end"}
              className="fill-zinc-400 text-[11px] capitalize"
            >
              {a}
            </text>
          </g>
        );
      })}
      {series.map((s) => (
        <polygon
          key={s.key}
          points={axes.map((a, i) => pt(i, Math.min(1, (values[s.key]?.[a] ?? 0) / scale)).join(",")).join(" ")}
          fill={s.color + "33"}
          stroke={s.color}
          strokeWidth={1.75}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
