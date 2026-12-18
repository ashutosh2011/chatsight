import {
  RiChat3Line,
  RiText,
  RiImageLine,
  RiLinksLine,
  RiEmotionHappyLine,
  RiCalendarCheckLine,
  RiChatSmile3Line,
  RiFireLine,
} from "@remixicon/react";
import type { ChatStats, ParsedChat } from "@/lib/types";
import { formatDate, formatDuration, formatNumber, formatPercent } from "@/lib/format";
import { SplitBar } from "@/components/charts/split-bar";
import { SectionHeader } from "@/components/ui/section-header";
import { dayLabel } from "@/components/charts/utils";
import { Kpi } from "./kpi";

export function Overview({ stats, chat }: { stats: ChatStats; chat: ParsedChat }) {
  const t = stats.totals;
  const top = stats.authors.slice(0, 6);
  const rest = stats.authors.slice(6).reduce((a, x) => a + x.messages, 0);
  const parts = [
    ...top.map((a) => ({ label: a.author, value: a.messages, color: a.color })),
    ...(rest ? [{ label: `${stats.authors.length - 6} others`, value: rest, color: "#52525b" }] : []),
  ];
  const perDay = t.activeDays ? t.messages / t.activeDays : 0;
  const lc = stats.longestConversation;

  return (
    <div>
      <SectionHeader
        eyebrow="Overview"
        title="The big picture"
        description={`${formatDate(stats.range.start, "long")} to ${formatDate(stats.range.end, "long")} · ${formatNumber(t.days)} days`}
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi
          icon={RiChat3Line}
          label="Messages"
          value={formatNumber(t.messages)}
          sub={`${formatNumber(perDay, { decimals: 1 })} per active day`}
        />
        <Kpi
          icon={RiText}
          label="Words"
          value={formatNumber(t.words, { compact: true })}
          sub={`${formatNumber(t.messages ? t.words / t.messages : 0, { decimals: 1 })} per message`}
        />
        <Kpi icon={RiImageLine} label="Media" value={formatNumber(t.media)} sub={`${formatNumber(t.deleted)} deleted messages`} />
        <Kpi
          icon={RiLinksLine}
          label="Links"
          value={formatNumber(t.links)}
          sub={stats.topDomains[0] ? `Mostly ${stats.topDomains[0].label}` : "No links shared"}
        />
        <Kpi
          icon={RiEmotionHappyLine}
          label="Emojis"
          value={formatNumber(t.emojis)}
          sub={stats.topEmojis[0] ? `Favourite ${stats.topEmojis[0].label}` : undefined}
        />
        <Kpi
          icon={RiCalendarCheckLine}
          label="Active days"
          value={
            <>
              {formatNumber(t.activeDays)}
              <span className="text-sm font-medium text-zinc-500"> / {formatNumber(t.days)}</span>
            </>
          }
          sub={`Talked on ${formatPercent(t.days ? t.activeDays / t.days : 0)} of days`}
        />
        <Kpi icon={RiChatSmile3Line} label="Conversations" value={formatNumber(t.conversations)} sub="Separated by 4+ hours of quiet" />
        <Kpi
          icon={RiFireLine}
          label="Longest streak"
          accent="#fbbf24"
          value={`${formatNumber(stats.streaks.longest.days)}d`}
          sub={stats.streaks.longest.days ? `${dayLabel(stats.streaks.longest.start)} – ${dayLabel(stats.streaks.longest.end)}` : undefined}
        />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <div className="card card-pad lg:col-span-2">
          <p className="mb-3 text-sm font-semibold text-zinc-100">Who sends more</p>
          <SplitBar parts={parts} />
        </div>
        <div className="card card-pad grid grid-cols-2 gap-4 text-sm">
          <Fact
            label="Busiest day"
            value={stats.busiestDay ? dayLabel(stats.busiestDay.date) : "–"}
            sub={stats.busiestDay ? `${formatNumber(stats.busiestDay.count)} messages` : undefined}
          />
          <Fact
            label="Longest silence"
            value={stats.quietestGap ? `${formatNumber(stats.quietestGap.days)} days` : "–"}
            sub={stats.quietestGap ? `from ${formatDate(stats.quietestGap.from)}` : undefined}
          />
          <Fact
            label="Longest conversation"
            value={lc ? `${formatNumber(lc.messages)} msgs` : "–"}
            sub={lc ? `${formatDuration((lc.end - lc.start) / 60000)} on ${formatDate(lc.start)}` : undefined}
          />
          <Fact
            label="Current streak"
            value={`${formatNumber(stats.streaks.current)} days`}
            sub={chat.isGroup ? `${chat.authors.length} members` : "1-to-1 chat"}
          />
        </div>
      </div>
    </div>
  );
}

function Fact({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-zinc-500">{label}</p>
      <p className="mt-0.5 truncate font-semibold text-zinc-100">{value}</p>
      {sub && <p className="truncate text-xs text-zinc-500">{sub}</p>}
    </div>
  );
}
