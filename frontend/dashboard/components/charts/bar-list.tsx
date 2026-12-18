import { cn } from "@/utils/cn";
import { full } from "./utils";

export interface BarItem {
  label: string;
  value: number;
  color?: string;
  sub?: string;
}

/** Horizontal ranked bars, pure CSS. */
export function BarList({
  items,
  format = full,
  color = "#8b5cf6",
  max,
  className,
  labelClassName,
  emptyText = "Nothing to show yet.",
}: {
  items: BarItem[];
  format?: (n: number) => string;
  color?: string;
  max?: number;
  className?: string;
  labelClassName?: string;
  emptyText?: string;
}) {
  const m = max ?? Math.max(1, ...items.map((i) => i.value));
  if (!items.length) return <p className="py-6 text-center text-sm text-zinc-500">{emptyText}</p>;
  return (
    <ul className={cn("space-y-1.5", className)}>
      {items.map((it, i) => (
        <li key={`${it.label}-${i}`} className="relative flex h-8 items-center justify-between gap-3 overflow-hidden rounded-lg px-2.5">
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 rounded-lg"
            style={{ width: `${Math.max(2, (it.value / m) * 100)}%`, background: (it.color ?? color) + "2e" }}
          />
          <span className={cn("relative min-w-0 truncate text-sm text-zinc-200", labelClassName)}>
            {it.label}
            {it.sub && <span className="ml-2 text-xs text-zinc-500">{it.sub}</span>}
          </span>
          <span className="relative shrink-0 text-xs font-medium tabular text-zinc-400">{format(it.value)}</span>
        </li>
      ))}
    </ul>
  );
}
