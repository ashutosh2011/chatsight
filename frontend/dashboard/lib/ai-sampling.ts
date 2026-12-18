/**
 * Picks which messages the on-device models look at, so analysis stays fast on phones.
 * Pure functions.
 */
import type { ChatStats, Message, ParsedChat } from "./types";
import type { SentimentItem, TopicChunk } from "./workers/protocol";
import { extractUrls, monthKey, wordCount } from "./text";

/** seeded PRNG so repeated runs pick the same sample */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

function usable(m: Message): boolean {
  if (m.kind !== "text" || !m.author) return false;
  if (wordCount(m.text) < 3) return false;
  if (extractUrls(m.text).length) return false;
  return true;
}

/**
 * Stratified sample: up to `max` text messages spread evenly over (month, author) buckets.
 * Every bucket gets a fair share; leftovers are redistributed to larger buckets.
 */
export function stratifiedSample(chat: ParsedChat, max = 2000, seed = 42): SentimentItem[] {
  const buckets = new Map<string, Message[]>();
  for (const m of chat.messages) {
    if (!usable(m)) continue;
    const k = monthKey(m.ts) + "\u0000" + m.author;
    let b = buckets.get(k);
    if (!b) buckets.set(k, (b = []));
    b.push(m);
  }
  const lists = Array.from(buckets.values());
  const total = lists.reduce((n, b) => n + b.length, 0);
  const rand = rng(seed);
  const pick = new Set<Message>();
  if (total <= max) {
    lists.forEach((b) => b.forEach((m) => pick.add(m)));
  } else {
    // water-filling quota
    let remaining = max;
    const order = lists.slice().sort((a, b) => a.length - b.length);
    for (let i = 0; i < order.length; i++) {
      const fair = Math.floor(remaining / (order.length - i));
      const b = order[i];
      const take = Math.min(b.length, fair);
      remaining -= take;
      // evenly spaced picks with a little jitter, so a month is covered start to end
      const stepLen = b.length / Math.max(1, take);
      for (let j = 0; j < take; j++) pick.add(b[Math.min(b.length - 1, Math.floor(j * stepLen + rand() * stepLen))]);
    }
  }
  return Array.from(pick)
    .sort((a, b) => a.i - b.i)
    .map((m) => ({ text: m.text.length > 400 ? m.text.slice(0, 400) : m.text, author: m.author as string, month: monthKey(m.ts) }));
}

/** windows of 6 consecutive text messages (same conversation), sampled evenly over time */
export function topicChunks(chat: ParsedChat, max = 1500, windowSize = 6): TopicChunk[] {
  const texts = chat.messages.filter((m) => m.kind === "text" && m.author && !/^https?:\/\/\S+$/.test(m.text.trim()));
  const windows: TopicChunk[] = [];
  for (let i = 0; i + 2 <= texts.length; i += windowSize) {
    const w: Message[] = [];
    for (let j = i; j < Math.min(texts.length, i + windowSize); j++) {
      if (w.length && texts[j].ts - w[w.length - 1].ts > 4 * 3600000) break;
      w.push(texts[j]);
    }
    if (w.length < 2) continue;
    const text = w.map((m) => m.text.replace(/\s+/g, " ")).join(". ").slice(0, 600);
    if (wordCount(text) < 6) continue;
    const samples = w
      .filter((m) => wordCount(m.text) >= 3 && m.text.length <= 140 && !extractUrls(m.text).length)
      .map((m) => m.text.replace(/\s+/g, " "));
    windows.push({ text, month: monthKey(w[0].ts), samples });
  }
  if (windows.length <= max) return windows;
  const step = windows.length / max;
  const out: TopicChunk[] = [];
  for (let k = 0; k < max; k++) out.push(windows[Math.floor(k * step)]);
  return out;
}

/** ~n short message snippets spread across the chat, for the LLM prompt */
export function promptSnippets(chat: ParsedChat, n = 60): string[] {
  const cand = chat.messages.filter((m) => m.kind === "text" && m.author && wordCount(m.text) >= 4 && m.text.length <= 160 && !extractUrls(m.text).length);
  if (!cand.length) return [];
  const step = cand.length / Math.min(n, cand.length);
  const out: string[] = [];
  for (let k = 0; k < Math.min(n, cand.length); k++) {
    const m = cand[Math.floor(k * step)];
    out.push(`${shortDate(m.ts)} ${m.author}: ${m.text.replace(/\s+/g, " ")}`);
  }
  return out;
}

export function shortDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** compact plain-text summary of the stats for an LLM prompt */
export function statsDigest(stats: ChatStats, maxMonths = 24): string {
  const t = stats.totals;
  const lines: string[] = [];
  lines.push(`Chat from ${shortDate(stats.range.start)} to ${shortDate(stats.range.end)}: ${t.messages} messages, ${t.words} words, ${t.media} media, ${t.links} links, ${t.conversations} conversations, active on ${t.activeDays} of ${t.days} days.`);
  for (const a of stats.authors.slice(0, 8)) {
    lines.push(
      `- ${a.author}: ${a.messages} msgs (${Math.round(a.share * 100)}%), ${a.avgWordsPerMessage} words/msg, median reply ${a.medianReplyMinutes ?? "?"} min, ` +
        `started ${a.conversationsStarted} conversations, ${a.emojis} emoji (top ${a.topEmojis.slice(0, 3).map((e) => e.label).join("")}), ` +
        `${a.lateNight} late-night msgs, top words: ${a.topWords.slice(0, 8).map((w) => w.label).join(", ")}`,
    );
  }
  const busy = stats.monthly.slice().sort((a, b) => b.total - a.total).slice(0, 3).map((m) => `${m.month} (${m.total})`);
  lines.push(`Busiest months: ${busy.join(", ")}. Busiest day: ${stats.busiestDay ? `${stats.busiestDay.date} (${stats.busiestDay.count} msgs)` : "n/a"}.`);
  lines.push(`Top words: ${stats.topWords.slice(0, 15).map((w) => w.label).join(", ")}.`);
  lines.push(`Top phrases: ${stats.topPhrases.slice(0, 8).map((w) => w.label).join("; ")}.`);
  const kw = stats.monthlyKeywords.filter((k) => k.words.length).slice(-maxMonths);
  if (kw.length) lines.push("Month keywords: " + kw.map((k) => `${k.month}: ${k.words.slice(0, 4).join("/")}`).join("; ") + ".");
  lines.push("Highlights: " + stats.highlights.slice(0, 14).map((h) => `${h.title}: ${h.value} (${h.detail})`).join("; ") + ".");
  return lines.join("\n");
}
