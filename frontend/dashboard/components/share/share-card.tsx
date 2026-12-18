import { forwardRef } from "react";
import type { ChatStats, ParsedChat } from "@/lib/types";
import { formatDate, formatDuration, formatNumber, formatPercent } from "@/lib/format";
import { LogoMark } from "@/components/ui/logo";

export function chatTitle(chat: ParsedChat, stats?: ChatStats) {
  const raw = chat.title
    ?.replace(/^WhatsApp Chat (with|-)\s*/i, "")
    .replace(/\.(txt|zip)$/i, "")
    .trim();
  if (raw) return raw;
  const names = (stats?.authors.map((a) => a.author) ?? chat.authors).slice(0, 2);
  if (chat.authors.length > 2) return `${names.join(", ")} + ${chat.authors.length - 2} more`;
  return names.join(" & ") || "Your chat";
}

function peakHour(stats: ChatStats) {
  let best = 0;
  let bestH = 0;
  for (const row of stats.hourly) {
    const total = Object.entries(row).reduce((a, [k, v]) => (k === "hour" ? a : a + (Number(v) || 0)), 0);
    if (total > best) {
      best = total;
      bestH = row.hour;
    }
  }
  const h = bestH % 12 || 12;
  return `${h} ${bestH < 12 ? "AM" : "PM"}`;
}

/** Fixed 360x450 card (exported at 3x = 1080x1350). Contains names and numbers, never message text. */
export const ShareCard = forwardRef<HTMLDivElement, { stats: ChatStats; chat: ParsedChat; vibe?: string | null }>(function ShareCard(
  { stats, chat, vibe },
  ref,
) {
  const t = stats.totals;
  const top = stats.authors.slice(0, 4);
  const fastest = [...stats.authors]
    .filter((a) => a.medianReplyMinutes != null)
    .sort((a, b) => (a.medianReplyMinutes ?? 0) - (b.medianReplyMinutes ?? 0))[0];
  const cells: Array<[string, string]> = [
    ["Active days", formatPercent(t.days ? t.activeDays / t.days : 0)],
    ["Longest streak", `${formatNumber(stats.streaks.longest.days)} days`],
    ["Peak hour", peakHour(stats)],
    [
      fastest ? `Fastest: ${fastest.author.split(" ")[0]}` : "Words",
      fastest ? formatDuration(fastest.medianReplyMinutes) : formatNumber(t.words, { compact: true }),
    ],
  ];
  return (
    <div
      ref={ref}
      className="relative flex h-[450px] w-[360px] flex-col overflow-hidden rounded-[28px] p-6 text-white"
      style={{
        background: "radial-gradient(120% 80% at 0% 0%, #2e1065 0%, #0c0c12 55%), #0c0c12",
        fontFamily: "var(--font-inter), system-ui, sans-serif",
      }}
    >
      <div
        className="pointer-events-none absolute -bottom-24 -right-16 h-64 w-64 rounded-full"
        style={{ background: "radial-gradient(circle, rgba(245,158,11,0.28), transparent 70%)" }}
      />
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[13px] font-semibold">
          <LogoMark className="h-5 w-5" />
          ChatSight
        </div>
        <span className="text-[10px] text-white/50">
          {formatDate(stats.range.start)} – {formatDate(stats.range.end)}
        </span>
      </div>
      <p className="mt-6 truncate text-[15px] font-medium text-white/80">{chatTitle(chat, stats)}</p>
      <p className="mt-1 text-[52px] font-semibold leading-none tracking-tight tabular">{formatNumber(t.messages)}</p>
      <p className="mt-1 text-[13px] text-white/60">messages over {formatNumber(t.days)} days</p>

      <div className="mt-5">
        <div className="flex h-2.5 gap-[2px] overflow-hidden rounded-full">
          {top.map((a) => (
            <div key={a.author} style={{ width: `${a.share * 100}%`, background: a.color }} />
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-white/70">
          {top.map((a) => (
            <span key={a.author} className="flex max-w-[9rem] items-center gap-1">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: a.color }} />
              <span className="truncate">{a.author}</span>
              <span className="text-white/45">{Math.round(a.share * 100)}%</span>
            </span>
          ))}
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2">
        {cells.map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-white/[0.06] px-3 py-2.5">
            <p className="truncate text-[10px] text-white/50">{k}</p>
            <p className="mt-0.5 text-[17px] font-semibold tabular">{v}</p>
          </div>
        ))}
      </div>

      <div className="mt-auto flex items-end justify-between gap-3">
        <div className="min-w-0">
          {vibe ? (
            <>
              <p className="text-[10px] text-white/50">Vibe</p>
              <p className="truncate text-[13px] font-medium text-amber-200">{vibe}</p>
            </>
          ) : (
            <>
              <p className="text-[10px] text-white/50">Top emojis</p>
              <p className="text-[20px] leading-tight">
                {stats.topEmojis
                  .slice(0, 5)
                  .map((e) => e.label)
                  .join(" ") || "—"}
              </p>
            </>
          )}
        </div>
        <p className="shrink-0 text-right text-[9px] leading-tight text-white/40">
          Analyzed on-device
          <br />
          no chat text included
        </p>
      </div>
    </div>
  );
});
