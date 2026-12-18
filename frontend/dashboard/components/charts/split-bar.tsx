import { cn } from "@/utils/cn";

export function SplitBar({
  parts,
  className,
  showLabels = true,
}: {
  parts: Array<{ label: string; value: number; color: string }>;
  className?: string;
  showLabels?: boolean;
}) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  return (
    <div className={className}>
      <div
        className="flex h-3 gap-[2px] overflow-hidden rounded-full"
        role="img"
        aria-label={parts.map((p) => `${p.label} ${Math.round((p.value / total) * 100)}%`).join(", ")}
      >
        {parts.map((p) => (
          <div
            key={p.label}
            style={{ width: `${(p.value / total) * 100}%`, background: p.color }}
            className="first:rounded-l-full last:rounded-r-full"
          />
        ))}
      </div>
      {showLabels && (
        <ul className={cn("mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs")}>
          {parts.map((p) => (
            <li key={p.label} className="flex items-center gap-1.5 text-zinc-400">
              <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
              <span className="max-w-[10rem] truncate text-zinc-200">{p.label}</span>
              <span className="tabular">{((p.value / total) * 100).toFixed(1)}%</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
