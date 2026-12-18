"use client";
import { useEffect, useRef, useState } from "react";
import type { AuthorStats } from "@/lib/types";

export function useWidth<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return reduced;
}

const compactFmt = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const fullFmt = new Intl.NumberFormat("en");
export const compact = (n: number) => (Math.abs(n) < 1000 ? fullFmt.format(Math.round(n * 10) / 10) : compactFmt.format(n));
export const full = (n: number) => fullFmt.format(n);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2024-03" -> "Mar 24" (short) or "Mar 2024" */
export function monthLabel(m: string, long = false) {
  const [y, mm] = m.split("-");
  const name = MONTHS[Number(mm) - 1] ?? mm;
  return long ? `${name} ${y}` : `${name} ’${y?.slice(2)}`;
}
/** "2024-03-09" -> "9 Mar 2024" */
export function dayLabel(d: string, withYear = true) {
  const [y, mm, dd] = d.split("-");
  return `${Number(dd)} ${MONTHS[Number(mm) - 1]}${withYear ? ` ${y}` : ""}`;
}
export function dateLabel(ts: number, withTime = false) {
  const d = new Date(ts);
  const base = `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  if (!withTime) return base;
  return `${base}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function niceMax(max: number, ticks = 4) {
  if (max <= 0) return { max: 1, step: 1 / ticks };
  const raw = max / ticks;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
  return { max: step * ticks, step };
}

export interface Series {
  key: string;
  label: string;
  color: string;
}

export const OTHERS_KEY = "__others";

/** Top `limit` authors as series; the rest collapse into "Others" (computed from row.total). */
export function authorSeries(authors: AuthorStats[], limit = 6): Series[] {
  const top = authors.slice(0, limit).map((a) => ({ key: a.author, label: a.author, color: a.color }));
  if (authors.length > limit) top.push({ key: OTHERS_KEY, label: `${authors.length - limit} others`, color: "#52525b" });
  return top;
}

export function seriesValue(row: Record<string, unknown>, s: Series, all: Series[]): number {
  if (s.key !== OTHERS_KEY) return Number(row[s.key] ?? 0) || 0;
  const total = Number(row.total ?? 0) || 0;
  const named = all.reduce((acc, x) => (x.key === OTHERS_KEY ? acc : acc + (Number(row[x.key] ?? 0) || 0)), 0);
  return Math.max(0, total - named);
}

/** Pick x labels to show so they don't collide. */
export function labelEvery(count: number, width: number, minPx = 56) {
  if (count <= 0) return 1;
  return Math.max(1, Math.ceil(count / Math.max(1, Math.floor(width / minPx))));
}

export function hexToRgba(hex: string, a: number) {
  const h = hex.replace("#", "");
  const v =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  const n = parseInt(v, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
