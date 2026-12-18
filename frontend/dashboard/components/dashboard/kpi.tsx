import type { RemixiconComponentType } from "@remixicon/react";
import { cn } from "@/utils/cn";

export function Kpi({
  label,
  value,
  sub,
  icon: Icon,
  accent,
  className,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon?: RemixiconComponentType;
  accent?: string;
  className?: string;
}) {
  return (
    <div className={cn("card relative overflow-hidden p-4", className)}>
      <div className="flex items-center gap-2 text-xs text-zinc-400">
        {Icon && <Icon className="h-4 w-4" aria-hidden={true} />}
        {label}
      </div>
      <p
        className="mt-2 text-2xl font-semibold tracking-tight tabular text-white sm:text-[28px]"
        style={accent ? { color: accent } : undefined}
      >
        {value}
      </p>
      {sub && <p className="mt-1 truncate text-xs text-zinc-500">{sub}</p>}
    </div>
  );
}
