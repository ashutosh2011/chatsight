"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dialog } from "@headlessui/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { RiCloseLine, RiPauseFill, RiPlayFill, RiArrowLeftSLine, RiArrowRightSLine } from "@remixicon/react";
import type { AIInsights, ChatStats, ParsedChat } from "@/lib/types";
import { formatDate, formatDuration, formatNumber } from "@/lib/format";
import { chatTitle } from "@/components/share/share-card";
import { dayLabel } from "@/components/charts/utils";
import { cn } from "@/utils/cn";

const DURATION = 6500;

function useCountUp(target: number, run: boolean, ms = 1200) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(reduce ? target : 0);
  useEffect(() => {
    if (!run || reduce) {
      setV(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, run, ms, reduce]);
  return v;
}

function Big({ value, suffix, className }: { value: number; suffix?: string; className?: string }) {
  const v = useCountUp(value, true);
  return (
    <p className={cn("text-[64px] font-semibold leading-none tracking-tight tabular sm:text-[96px]", className)}>
      {formatNumber(v)}
      {suffix && <span className="text-[0.45em] font-medium text-white/70">{suffix}</span>}
    </p>
  );
}

const hourName = (h: number) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;

interface Slide {
  id: string;
  bg: string;
  render: () => React.ReactNode;
}

export function buildSlides(stats: ChatStats, chat: ParsedChat, insights: AIInsights | null): Slide[] {
  const t = stats.totals;
  const authors = stats.authors;
  const top = authors.slice(0, 4);
  const hourTotals = stats.hourly.map((r) => Object.entries(r).reduce((a, [k, v]) => (k === "hour" ? a : a + (Number(v) || 0)), 0));
  const peak = hourTotals.indexOf(Math.max(...hourTotals));
  const replies = authors
    .filter((a) => a.medianReplyMinutes != null)
    .sort((a, b) => (a.medianReplyMinutes ?? 0) - (b.medianReplyMinutes ?? 0));
  const night = [...authors].sort((a, b) => b.lateNight - a.lateNight)[0];
  const starter = [...authors].sort((a, b) => b.conversationsStarted - a.conversationsStarted)[0];
  const slides: Slide[] = [];

  slides.push({
    id: "intro",
    bg: "radial-gradient(90% 60% at 20% 10%, #4c1d95 0%, #0b0b12 65%)",
    render: () => (
      <>
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-violet-200/80">ChatSight Wrapped</p>
        <h2 className="mt-4 text-balance text-4xl font-semibold leading-tight sm:text-6xl">{chatTitle(chat, stats)}</h2>
        <p className="mt-4 text-lg text-white/70">
          {formatDate(stats.range.start, "long")} – {formatDate(stats.range.end, "long")}
        </p>
        <p className="mt-10 text-sm text-white/50">Tap to begin</p>
      </>
    ),
  });

  slides.push({
    id: "messages",
    bg: "radial-gradient(80% 60% at 80% 20%, #6d28d9 0%, #0b0b12 70%)",
    render: () => (
      <>
        <p className="text-xl text-white/80">Together you sent</p>
        <Big value={t.messages} className="mt-3" />
        <p className="mt-2 text-xl text-white/80">messages</p>
        <p className="mt-8 text-white/60">
          That&apos;s {formatNumber(t.activeDays ? t.messages / t.activeDays : 0, { decimals: 0 })} a day on the{" "}
          {formatNumber(t.activeDays)} days you talked, and {formatNumber(t.words, { compact: true })} words in total.
        </p>
      </>
    ),
  });

  if (top.length > 1)
    slides.push({
      id: "split",
      bg: "linear-gradient(160deg, #1e1b4b 0%, #0b0b12 60%)",
      render: () => (
        <>
          <p className="text-xl text-white/80">Who did the talking</p>
          <ul className="mt-8 space-y-5">
            {top.map((a, i) => (
              <motion.li
                key={a.author}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 + i * 0.12 }}
              >
                <div className="flex items-baseline justify-between gap-4">
                  <span className="min-w-0 truncate text-2xl font-semibold">{a.author}</span>
                  <span className="text-3xl font-semibold tabular" style={{ color: a.color }}>
                    {Math.round(a.share * 100)}%
                  </span>
                </div>
                <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: a.color }}
                    initial={{ width: 0 }}
                    animate={{ width: `${a.share * 100}%` }}
                    transition={{ delay: 0.3 + i * 0.12, duration: 0.8 }}
                  />
                </div>
              </motion.li>
            ))}
          </ul>
        </>
      ),
    });

  slides.push({
    id: "time",
    bg: "radial-gradient(90% 60% at 50% 0%, #b45309 0%, #0b0b12 65%)",
    render: () => (
      <>
        <p className="text-xl text-white/80">Your favourite time to talk</p>
        <p className="mt-3 text-[64px] font-semibold leading-none tracking-tight sm:text-[96px]">{hourName(peak)}</p>
        {stats.busiestDay && (
          <p className="mt-8 text-lg text-white/70">
            And your busiest day ever was <span className="font-semibold text-amber-200">{dayLabel(stats.busiestDay.date)}</span> with{" "}
            {formatNumber(stats.busiestDay.count)} messages.
          </p>
        )}
      </>
    ),
  });

  slides.push({
    id: "streak",
    bg: "radial-gradient(80% 60% at 20% 80%, #c2410c 0%, #0b0b12 65%)",
    render: () => (
      <>
        <p className="text-xl text-white/80">Longest streak</p>
        <Big value={stats.streaks.longest.days} suffix=" days" className="mt-3 text-amber-200" />
        {stats.streaks.longest.days > 0 && (
          <p className="mt-6 text-lg text-white/70">
            In a row, from {dayLabel(stats.streaks.longest.start)} to {dayLabel(stats.streaks.longest.end)}.
          </p>
        )}
        {stats.quietestGap && stats.quietestGap.days > 1 && (
          <p className="mt-3 text-white/50">The longest silence lasted {formatNumber(stats.quietestGap.days)} days.</p>
        )}
      </>
    ),
  });

  if (replies.length > 1)
    slides.push({
      id: "replies",
      bg: "linear-gradient(200deg, #0f766e 0%, #0b0b12 55%)",
      render: () => (
        <>
          <p className="text-xl text-white/80">Fastest thumbs</p>
          <p className="mt-3 break-words text-5xl font-semibold sm:text-7xl" style={{ color: replies[0].color }}>
            {replies[0].author}
          </p>
          <p className="mt-4 text-lg text-white/70">replies in {formatDuration(replies[0].medianReplyMinutes)} on a typical day.</p>
          <ul className="mt-8 space-y-2 text-white/70">
            {replies.slice(1, 4).map((a) => (
              <li key={a.author}>
                {a.author}: <span className="font-medium text-white">{formatDuration(a.medianReplyMinutes)}</span>
              </li>
            ))}
          </ul>
          {starter && (
            <p className="mt-6 text-sm text-white/50">
              {starter.author} starts the most conversations ({formatNumber(starter.conversationsStarted)}).
            </p>
          )}
        </>
      ),
    });

  if (stats.topEmojis.length)
    slides.push({
      id: "emoji",
      bg: "radial-gradient(80% 60% at 70% 30%, #be185d 0%, #0b0b12 65%)",
      render: () => (
        <>
          <p className="text-xl text-white/80">Your emoji of choice</p>
          <motion.p
            className="mt-4 text-[110px] leading-none sm:text-[150px]"
            initial={{ scale: 0.4, rotate: -12 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 180, damping: 12 }}
          >
            {stats.topEmojis[0].label}
          </motion.p>
          <p className="mt-4 text-lg text-white/70">used {formatNumber(stats.topEmojis[0].count)} times</p>
          <p className="mt-6 text-3xl tracking-widest">
            {stats.topEmojis
              .slice(1, 6)
              .map((e) => e.label)
              .join(" ")}
          </p>
        </>
      ),
    });

  if (stats.topWords.length >= 3)
    slides.push({
      id: "words",
      bg: "linear-gradient(160deg, #312e81 0%, #0b0b12 60%)",
      render: () => (
        <>
          <p className="text-xl text-white/80">The words you couldn&apos;t stop saying</p>
          <ol className="mt-8 space-y-3">
            {stats.topWords.slice(0, 5).map((w, i) => (
              <motion.li
                key={w.label}
                className="flex items-baseline gap-4"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.1 }}
              >
                <span className="w-6 text-lg tabular text-white/40">{i + 1}</span>
                <span className={cn("min-w-0 break-words font-semibold", i === 0 ? "text-5xl text-violet-200" : "text-3xl")}>
                  {w.label}
                </span>
                <span className="ml-auto text-sm tabular text-white/50">{formatNumber(w.count)}×</span>
              </motion.li>
            ))}
          </ol>
        </>
      ),
    });

  if (night && night.lateNight > 0)
    slides.push({
      id: "night",
      bg: "radial-gradient(70% 50% at 80% 10%, #1d4ed8 0%, #05050a 70%)",
      render: () => (
        <>
          <p className="text-5xl" aria-hidden="true">
            🌙
          </p>
          <p className="mt-6 text-xl text-white/80">Night owl award goes to</p>
          <p className="mt-3 break-words text-5xl font-semibold sm:text-7xl" style={{ color: night.color }}>
            {night.author}
          </p>
          <p className="mt-5 text-lg text-white/70">{formatNumber(night.lateNight)} messages sent between midnight and 5 AM.</p>
        </>
      ),
    });

  if (insights)
    slides.push({
      id: "vibe",
      bg: "radial-gradient(90% 70% at 50% 100%, #7c3aed 0%, #0b0b12 60%)",
      render: () => (
        <>
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-white/60">According to your on-device AI</p>
          <p className="mt-5 bg-gradient-to-r from-violet-200 to-amber-200 bg-clip-text text-4xl font-semibold leading-tight text-transparent sm:text-6xl">
            {insights.vibe}
          </p>
          <p className="mt-6 line-clamp-[8] text-base leading-relaxed text-white/75 sm:text-lg">{insights.summary}</p>
        </>
      ),
    });

  slides.push({
    id: "outro",
    bg: "radial-gradient(90% 60% at 50% 30%, #4c1d95 0%, #0b0b12 65%)",
    render: () => (
      <>
        <p className="text-xl text-white/80">That was</p>
        <p className="mt-3 text-4xl font-semibold sm:text-6xl">{formatNumber(t.conversations)} conversations</p>
        <p className="mt-6 text-lg text-white/70">Here&apos;s to the next {formatNumber(t.messages)}.</p>
        <p className="mt-10 text-sm text-white/50">Save a share card from the Share section of your dashboard.</p>
      </>
    ),
  });

  return slides;
}

export default function Wrapped({
  stats,
  chat,
  insights,
  onClose,
}: {
  stats: ChatStats;
  chat: ParsedChat;
  insights: AIInsights | null;
  onClose: () => void;
}) {
  const slides = useMemo(() => buildSlides(stats, chat, insights), [stats, chat, insights]);
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const elapsedRef = useRef(0);
  const reduce = useReducedMotion();
  const last = slides.length - 1;

  const go = useCallback(
    (d: number) => {
      setDir(d);
      elapsedRef.current = 0;
      setElapsed(0);
      setI((x) => Math.max(0, Math.min(last, x + d)));
    },
    [last],
  );

  useEffect(() => {
    if (paused || i === last) return;
    const start = performance.now() - elapsedRef.current;
    let raf = 0;
    const tick = (t: number) => {
      const e = t - start;
      elapsedRef.current = e;
      setElapsed(e);
      if (e >= DURATION) {
        go(1);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [i, paused, last, go]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowLeft") go(-1);
      else if (e.key.toLowerCase() === "p") setPaused((p) => !p);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const slide = slides[i];

  return (
    <Dialog open onClose={onClose} className="relative z-[60]">
      <div className="fixed inset-0 bg-black" aria-hidden="true" />
      <Dialog.Panel className="fixed inset-0 flex items-stretch justify-center">
        <Dialog.Title className="sr-only">
          Chat Wrapped, slide {i + 1} of {slides.length}
        </Dialog.Title>
        <div
          className="relative flex h-[100dvh] w-full max-w-[520px] flex-col overflow-hidden text-white sm:my-4 sm:h-[calc(100dvh-2rem)] sm:rounded-[32px]"
          style={{ background: slide.bg, transition: "background 400ms" }}
        >
          <div className="relative z-20 flex gap-1 px-4 pt-4" aria-hidden="true">
            {slides.map((s, k) => (
              <div key={s.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full rounded-full bg-white"
                  style={{ width: k < i ? "100%" : k === i ? `${i === last ? 100 : Math.min(100, (elapsed / DURATION) * 100)}%` : "0%" }}
                />
              </div>
            ))}
          </div>
          <div className="relative z-20 flex items-center justify-end gap-1 px-3 pt-2">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white"
              aria-label={paused ? "Play" : "Pause"}
            >
              {paused ? <RiPlayFill className="h-5 w-5" aria-hidden="true" /> : <RiPauseFill className="h-5 w-5" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white"
              aria-label="Close Wrapped"
            >
              <RiCloseLine className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>

          <div className="relative flex-1">
            <AnimatePresence initial={false} custom={dir} mode="popLayout">
              <motion.div
                key={slide.id}
                custom={dir}
                initial={reduce ? { opacity: 0 } : { opacity: 0, x: dir * 60 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, x: dir * -60 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 flex flex-col justify-center px-7 pb-16 sm:px-10"
                aria-live="polite"
              >
                {slide.render()}
              </motion.div>
            </AnimatePresence>
            {/* tap zones */}
            <button
              type="button"
              className="absolute inset-y-0 left-0 z-10 w-1/3 focus-visible:ring-0"
              onClick={() => go(-1)}
              aria-label="Previous slide"
              tabIndex={-1}
            />
            <button
              type="button"
              className="absolute inset-y-0 right-0 z-10 w-2/3 focus-visible:ring-0"
              onClick={() => go(1)}
              aria-label="Next slide"
              tabIndex={-1}
            />
          </div>

          <div className="relative z-20 flex items-center justify-between px-4 pb-5">
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={i === 0}
              className="rounded-full p-2 text-white/80 hover:bg-white/10 disabled:opacity-30"
              aria-label="Previous slide"
            >
              <RiArrowLeftSLine className="h-6 w-6" aria-hidden="true" />
            </button>
            <span className="text-xs tabular text-white/50">
              {i + 1} / {slides.length}
            </span>
            {i === last ? (
              <button type="button" onClick={onClose} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-black">
                Done
              </button>
            ) : (
              <button
                type="button"
                onClick={() => go(1)}
                className="rounded-full p-2 text-white/80 hover:bg-white/10"
                aria-label="Next slide"
              >
                <RiArrowRightSLine className="h-6 w-6" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </Dialog.Panel>
    </Dialog>
  );
}
