"use client";
import { cn } from "@/utils/cn";

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  size = "sm",
  className,
}: {
  options: Array<{ value: T; label: React.ReactNode }>;
  value: T;
  onChange: (v: T) => void;
  label: string;
  size?: "sm" | "xs";
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("inline-flex rounded-xl border border-white/[0.08] bg-white/[0.03] p-0.5", className)}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "rounded-[10px] font-medium transition-colors",
              size === "sm" ? "px-3 py-1.5 text-xs" : "px-2.5 py-1 text-[11px]",
              active ? "bg-white/[0.1] text-white shadow-sm" : "text-zinc-400 hover:text-zinc-200",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
