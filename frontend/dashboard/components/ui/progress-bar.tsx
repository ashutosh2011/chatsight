import { cn } from "@/utils/cn";

/** value 0..1, or null for indeterminate */
export function ProgressBar({
  value,
  className,
  label,
  tone = "violet",
}: {
  value: number | null;
  className?: string;
  label?: string;
  tone?: "violet" | "amber";
}) {
  const pct = value == null ? null : Math.max(0, Math.min(1, value)) * 100;
  const fill = tone === "amber" ? "bg-amber-400" : "bg-gradient-to-r from-violet-500 to-fuchsia-400";
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct == null ? undefined : Math.round(pct)}
      className={cn("relative h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]", className)}
    >
      {pct == null ? (
        <div className="absolute inset-y-0 left-0 w-1/3 animate-[indeterminate_1.3s_ease-in-out_infinite] rounded-full bg-violet-400/80" />
      ) : (
        <div className={cn("h-full rounded-full transition-[width] duration-300", fill)} style={{ width: `${pct}%` }} />
      )}
    </div>
  );
}
