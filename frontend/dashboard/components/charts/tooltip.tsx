import { cn } from "@/utils/cn";
import type { Series } from "./utils";

export function ChartTooltip({
  x,
  containerWidth,
  title,
  rows,
  total,
  format,
  top = 8,
}: {
  x: number;
  containerWidth: number;
  title: string;
  rows: Array<{ s: Series; v: number }>;
  total?: number;
  format: (n: number) => string;
  top?: number;
}) {
  const w = 184;
  const left = Math.min(Math.max(8, x + 14), Math.max(8, containerWidth - w - 8));
  const flip = x + 14 + w > containerWidth ? Math.max(8, x - w - 14) : left;
  return (
    <div
      className={cn(
        "pointer-events-none absolute z-10 rounded-xl border border-white/10 bg-ink-800/95 px-3 py-2 text-xs shadow-xl backdrop-blur",
      )}
      style={{ left: flip, top, width: w }}
      role="presentation"
    >
      <p className="mb-1.5 font-medium text-zinc-200">{title}</p>
      <ul className="space-y-1">
        {rows.map(({ s, v }) => (
          <li key={s.key} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-1.5 text-zinc-400">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: s.color }} />
              <span className="truncate">{s.label}</span>
            </span>
            <span className="tabular font-medium text-zinc-100">{format(v)}</span>
          </li>
        ))}
      </ul>
      {total != null && rows.length > 1 && (
        <p className="mt-1.5 flex justify-between border-t border-white/10 pt-1.5 text-zinc-400">
          Total <span className="tabular font-medium text-zinc-100">{format(total)}</span>
        </p>
      )}
    </div>
  );
}
