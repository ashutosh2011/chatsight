/** Small display helpers for the UI. */

export function formatNumber(n: number | null | undefined, opts: { compact?: boolean; decimals?: number } = {}): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "–";
  if (opts.compact && Math.abs(n) >= 10000) {
    return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);
  }
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: opts.decimals ?? (Math.abs(n) < 10 && n % 1 ? 1 : 0) }).format(n);
}

/** 0.4 -> "24 sec", 12 -> "12 min", 95 -> "1 h 35 min", 3000 -> "2 days 2 h" */
export function formatDuration(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || Number.isNaN(minutes)) return "–";
  const m = Math.max(0, minutes);
  if (m < 1) return `${Math.max(1, Math.round(m * 60))} sec`;
  if (m < 60) return `${Math.round(m)} min`;
  if (m < 1440) {
    const h = Math.floor(m / 60);
    const r = Math.round(m - h * 60);
    return r ? `${h} h ${r} min` : `${h} h`;
  }
  const d = Math.floor(m / 1440);
  const h = Math.round((m - d * 1440) / 60);
  return `${d} day${d === 1 ? "" : "s"}` + (h && d < 10 ? ` ${h} h` : "");
}

export function formatPercent(x: number, decimals = 0): string {
  return `${(x * 100).toFixed(decimals)}%`;
}

export function formatDate(ts: number, style: "short" | "long" = "short"): string {
  return new Date(ts).toLocaleDateString("en-US", style === "long" ? { day: "numeric", month: "long", year: "numeric" } : { day: "numeric", month: "short", year: "numeric" });
}

/** "2024-03" -> "Mar 2024" */
export function formatMonth(month: string, short = false): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(y, (m || 1) - 1, 1).toLocaleDateString("en-US", short ? { month: "short", year: "2-digit" } : { month: "short", year: "numeric" });
}
