"use client";
import { useMemo, useState } from "react";
import type { ChatStats } from "@/lib/types";
import { SectionHeader, CardTitle } from "@/components/ui/section-header";
import { Segmented } from "@/components/ui/segmented";
import { BarChart } from "@/components/charts/bar-chart";
import { LineChart } from "@/components/charts/line-chart";
import { WeekHourHeatmap } from "@/components/charts/heatmap-grid";
import { CalendarHeatmap } from "@/components/charts/calendar-heatmap";
import { Legend } from "@/components/charts/legend";
import { authorSeries, dayLabel, monthLabel, type Series } from "@/components/charts/utils";

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** daily only lists days with messages; fill gaps with zeros so the line is honest. */
function fillDaily(daily: ChatStats["daily"], series: Series[]) {
  if (daily.length < 2) return daily;
  const byDate = new Map(daily.map((d) => [d.date, d]));
  const [y0, m0, d0] = daily[0].date.split("-").map(Number);
  const [y1, m1, d1] = daily[daily.length - 1].date.split("-").map(Number);
  const cur = new Date(y0, m0 - 1, d0);
  const end = new Date(y1, m1 - 1, d1);
  const out: ChatStats["daily"] = [];
  while (cur <= end && out.length < 20000) {
    const k = iso(cur);
    const hit = byDate.get(k);
    if (hit) out.push(hit);
    else {
      const z: Record<string, number | string> = { date: k, total: 0 };
      for (const s of series) z[s.key] = 0;
      out.push(z as ChatStats["daily"][number]);
    }
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

const hourFmt = (h: string) => {
  const n = Number(h);
  return n === 0 ? "12am" : n < 12 ? `${n}am` : n === 12 ? "12pm" : `${n - 12}pm`;
};

export function Activity({ stats }: { stats: ChatStats }) {
  const series = useMemo(() => authorSeries(stats.authors), [stats.authors]);
  const totalSeries = useMemo<Series[]>(() => [{ key: "total", label: "Messages", color: "#8b5cf6" }], []);
  const [monthMode, setMonthMode] = useState<"bars" | "lines">("bars");
  const [dailyMode, setDailyMode] = useState<"total" | "people">("total");
  const [heatWho, setHeatWho] = useState<string>("__all");
  const daily = useMemo(() => fillDaily(stats.daily, series), [stats.daily, series]);
  const heatAuthors = stats.authors.slice(0, 5);
  const heatMatrix = heatWho === "__all" ? stats.heatmap : (stats.heatmapByAuthor[heatWho] ?? stats.heatmap);
  const heatColor = heatWho === "__all" ? "#8b5cf6" : (stats.authors.find((a) => a.author === heatWho)?.color ?? "#8b5cf6");
  const convSeries = useMemo<Series[]>(() => [{ key: "count", label: "Conversations", color: "#f59e0b" }], []);
  const multi = series.length > 1;

  return (
    <div>
      <SectionHeader eyebrow="Activity" title="When you talk" description="Every chart responds to the filters above." />
      <div className="grid gap-3">
        <div className="card card-pad">
          <CardTitle
            title="Messages per month"
            hint={`${stats.monthly.length} months`}
            right={
              multi ? (
                <Segmented
                  size="xs"
                  label="Monthly chart style"
                  value={monthMode}
                  onChange={setMonthMode}
                  options={[
                    { value: "bars", label: "Stacked" },
                    { value: "lines", label: "Lines" },
                  ]}
                />
              ) : undefined
            }
          />
          {monthMode === "bars" || !multi ? (
            <BarChart
              data={stats.monthly}
              xKey="month"
              series={series}
              height={260}
              formatX={(m) => monthLabel(m)}
              formatTooltipX={(m) => monthLabel(m, true)}
              ariaLabel="Stacked bar chart of messages per month by person"
            />
          ) : (
            <LineChart
              data={stats.monthly}
              xKey="month"
              series={series}
              height={260}
              formatX={(m) => monthLabel(m)}
              formatTooltipX={(m) => monthLabel(m, true)}
              ariaLabel="Line chart of messages per month by person"
            />
          )}
          <Legend series={series} className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-zinc-400" />
        </div>

        <div className="card card-pad">
          <CardTitle
            title="Daily activity"
            hint="Drag across the strip below to zoom into a period"
            right={
              multi ? (
                <Segmented
                  size="xs"
                  label="Daily chart series"
                  value={dailyMode}
                  onChange={setDailyMode}
                  options={[
                    { value: "total", label: "Total" },
                    { value: "people", label: "By person" },
                  ]}
                />
              ) : undefined
            }
          />
          <LineChart
            data={daily}
            xKey="date"
            series={dailyMode === "total" || !multi ? totalSeries : series}
            height={220}
            smooth={false}
            area={dailyMode === "total" || !multi}
            brush
            formatX={(d) => dayLabel(d, false)}
            formatTooltipX={(d) => dayLabel(d)}
            ariaLabel="Line chart of messages per day"
          />
        </div>

        <div className="card card-pad">
          <CardTitle title="Calendar" hint={stats.busiestDay ? `Busiest: ${dayLabel(stats.busiestDay.date)}` : undefined} />
          <CalendarHeatmap calendar={stats.calendar} />
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <div className="card card-pad">
            <CardTitle title="Weekday × hour" hint="Local time of the export" />
            {heatAuthors.length > 1 && (
              <div className="no-scrollbar -mx-1 mb-4 flex gap-1 overflow-x-auto px-1">
                <Segmented
                  size="xs"
                  label="Heatmap person"
                  value={heatWho}
                  onChange={setHeatWho}
                  options={[{ value: "__all", label: "Everyone" }, ...heatAuthors.map((a) => ({ value: a.author, label: a.author }))]}
                />
              </div>
            )}
            <WeekHourHeatmap matrix={heatMatrix} color={heatColor} label="Heatmap of messages by weekday and hour" />
          </div>
          <div className="card card-pad">
            <CardTitle title="Time of day" hint="Messages by hour" />
            <LineChart
              data={stats.hourly}
              xKey="hour"
              series={series}
              height={230}
              formatX={hourFmt}
              ariaLabel="Area chart of messages by hour of day"
            />
            <Legend series={series} className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-zinc-400" />
          </div>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <div className="card card-pad">
            <CardTitle title="Day of week" />
            <BarChart
              data={stats.weekday}
              xKey="day"
              series={series}
              height={220}
              minLabelPx={30}
              ariaLabel="Bar chart of messages by weekday"
            />
          </div>
          <div className="card card-pad">
            <CardTitle title="Conversations per month" hint="A new conversation starts after 4+ hours of quiet" />
            <BarChart
              data={stats.conversationsPerMonth}
              xKey="month"
              series={convSeries}
              height={220}
              formatX={(m) => monthLabel(m)}
              formatTooltipX={(m) => monthLabel(m, true)}
              ariaLabel="Bar chart of conversations per month"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
