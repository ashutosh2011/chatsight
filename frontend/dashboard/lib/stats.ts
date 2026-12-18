/**
 * computeStats: everything the dashboard shows that doesn't need AI.
 * Pure function over a ParsedChat + filter; runs in the analysis worker.
 */
import type { ChatFilter } from "./contract";
import type {
  AuthorStats, ChatStats, Conversation, Highlight, MediaType, Message, ParsedChat, Ranked,
} from "./types";
import {
  isContentWord, dayKey, domainOf, extractEmojis, extractUrls, isLaugh, isStopword, monthKey, monthRange, tokenize, wordCount,
} from "./text";

export const PALETTE = [
  "#8b5cf6", // violet
  "#f59e0b", // amber
  "#10b981", // emerald
  "#ec4899", // pink
  "#3b82f6", // blue
  "#ef4444", // red
  "#14b8a6", // teal
  "#f97316", // orange
  "#6366f1", // indigo
  "#84cc16", // lime
];

export const CONVERSATION_GAP_MIN = 240; // 4 hours
export const DOUBLE_TEXT_MIN = 10;
const DOUBLE_TEXT_MAX_MIN = 12 * 60;
const DAY = 86400000;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function authorColor(chat: ParsedChat, author: string): string {
  const i = chat.authors.indexOf(author);
  return PALETTE[(i < 0 ? 0 : i) % PALETTE.length];
}

export function colorMap(chat: ParsedChat): Record<string, string> {
  const out: Record<string, string> = {};
  chat.authors.forEach((a, i) => (out[a] = PALETTE[i % PALETTE.length]));
  return out;
}

export const EMPTY_FILTER: ChatFilter = { authors: null, from: null, to: null };

export function applyFilter(chat: ParsedChat, filter: ChatFilter): Message[] {
  const set = filter.authors && filter.authors.length ? new Set(filter.authors) : null;
  const from = filter.from ?? -Infinity;
  const to = filter.to ?? Infinity;
  if (!set && from === -Infinity && to === Infinity) return chat.messages;
  return chat.messages.filter((m) => m.ts >= from && m.ts <= to && (!set || m.author === null || set.has(m.author)));
}

class Counter {
  m = new Map<string, number>();
  add(k: string, n = 1) {
    this.m.set(k, (this.m.get(k) || 0) + n);
  }
  get(k: string) {
    return this.m.get(k) || 0;
  }
  top(n: number, min = 1): Ranked[] {
    const arr: Ranked[] = [];
    this.m.forEach((count, label) => {
      if (count >= min) arr.push({ label, count });
    });
    arr.sort((a, b) => b.count - a.count || (a.label < b.label ? -1 : 1));
    return arr.slice(0, n);
  }
  get size() {
    return this.m.size;
  }
}

function zeros7x24(): number[][] {
  return Array.from({ length: 7 }, () => new Array(24).fill(0));
}

function median(a: number[]): number | null {
  if (!a.length) return null;
  const s = Float64Array.from(a).sort();
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

interface Acc {
  author: string;
  messages: number;
  words: number;
  chars: number;
  textMsgs: number;
  longest: { text: string; words: number; ts: number } | null;
  media: Partial<Record<MediaType, number>>;
  mediaTotal: number;
  deleted: number;
  edited: number;
  links: number;
  emojis: number;
  questions: number;
  laughs: number;
  words_: Counter;
  emojis_: Counter;
  domains_: Counter;
  replies: number[];
  started: number;
  ended: number;
  doubleTexts: number;
  lateNight: number;
  earlyMorning: number;
  first: number;
  last: number;
  heat: number[][];
  hours: number[];
  weekdays: number[];
  msgsWithEmoji: number;
}

function newAcc(author: string): Acc {
  return {
    author, messages: 0, words: 0, chars: 0, textMsgs: 0, longest: null, media: {}, mediaTotal: 0, deleted: 0, edited: 0,
    links: 0, emojis: 0, questions: 0, laughs: 0, words_: new Counter(), emojis_: new Counter(), domains_: new Counter(),
    replies: [], started: 0, ended: 0, doubleTexts: 0, lateNight: 0, earlyMorning: 0, first: Infinity, last: -Infinity,
    heat: zeros7x24(), hours: new Array(24).fill(0), weekdays: new Array(7).fill(0), msgsWithEmoji: 0,
  };
}

function pct(x: number): string {
  return Math.round(x * 100) + "%";
}
function fmtInt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}
function fmtMinutes(min: number): string {
  if (min < 1) return Math.max(1, Math.round(min * 60)) + " sec";
  if (min < 60) return Math.round(min) + " min";
  if (min < 60 * 24) return (Math.round((min / 60) * 10) / 10).toString().replace(/\.0$/, "") + " h";
  return (Math.round((min / 1440) * 10) / 10).toString().replace(/\.0$/, "") + " days";
}
function fmtDate(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d || 1).toLocaleDateString("en-US", d ? { day: "numeric", month: "short", year: "numeric" } : { month: "short", year: "numeric" });
}
function fmtHour(h: number): string {
  const ampm = h < 12 ? "AM" : "PM";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh} ${ampm}`;
}

export function computeStats(chat: ParsedChat, filter: ChatFilter = EMPTY_FILTER): ChatStats {
  const all = applyFilter(chat, filter);
  const msgs = all.filter((m) => m.kind !== "system" && m.author !== null);
  const selected = filter.authors && filter.authors.length ? chat.authors.filter((a) => filter.authors!.includes(a)) : chat.authors;
  const authorsPresent = new Set(msgs.map((m) => m.author as string));
  const authorList = selected.filter((a) => authorsPresent.has(a));
  const colors = colorMap(chat);

  const acc = new Map<string, Acc>();
  for (const a of authorList) acc.set(a, newAcc(a));

  const heatmap = zeros7x24();
  const dailyMap = new Map<string, Record<string, number>>();
  const monthlyMap = new Map<string, Record<string, number>>();
  const calendar: Record<string, number> = {};
  const words = new Counter();
  const emojis = new Counter();
  const domains = new Counter();
  const phrases = new Counter();
  const emojiPairs = new Counter();
  const monthWord = new Map<string, Counter>();
  let totalWords = 0;
  let totalMedia = 0;
  let totalLinks = 0;
  let totalEmojis = 0;
  let totalDeleted = 0;
  let totalLaughs = 0;

  const conversations: Conversation[] = [];
  let conv: Conversation | null = null;
  let convLastAuthor: string | null = null;
  let prev: Message | null = null;
  let longestGap: { from: number; to: number; days: number } | null = null;

  for (let k = 0; k < msgs.length; k++) {
    const m = msgs[k];
    const a = m.author as string;
    const A = acc.get(a);
    if (!A) continue;
    const d = new Date(m.ts);
    const hour = d.getHours();
    const wd = (d.getDay() + 6) % 7;
    const dk = dayKey(m.ts);
    const mk = dk.slice(0, 7);

    A.messages++;
    A.first = Math.min(A.first, m.ts);
    A.last = Math.max(A.last, m.ts);
    A.heat[wd][hour]++;
    A.hours[hour]++;
    A.weekdays[wd]++;
    heatmap[wd][hour]++;
    if (hour < 5) A.lateNight++;
    else if (hour < 9) A.earlyMorning++;

    let day = dailyMap.get(dk);
    if (!day) dailyMap.set(dk, (day = { total: 0 }));
    day.total++;
    day[a] = (day[a] || 0) + 1;
    let mon = monthlyMap.get(mk);
    if (!mon) monthlyMap.set(mk, (mon = { total: 0 }));
    mon.total++;
    mon[a] = (mon[a] || 0) + 1;
    calendar[dk] = (calendar[dk] || 0) + 1;

    if (m.edited) A.edited++;
    if (m.kind === "media") {
      const t = m.media || "other";
      A.media[t] = (A.media[t] || 0) + 1;
      A.mediaTotal++;
      totalMedia++;
    } else if (m.kind === "deleted") {
      A.deleted++;
      totalDeleted++;
    } else if (m.kind === "text") {
      const text = m.text;
      const wc = wordCount(text);
      A.words += wc;
      A.chars += text.length;
      A.textMsgs++;
      totalWords += wc;
      if (!A.longest || wc > A.longest.words) A.longest = { text: text.length > 1200 ? text.slice(0, 1200) + "…" : text, words: wc, ts: m.ts };
      if (text.indexOf("?") !== -1) A.questions++;
      if (isLaugh(text)) {
        A.laughs++;
        totalLaughs++;
      }
      const urls = extractUrls(text);
      if (urls.length) {
        A.links += urls.length;
        totalLinks += urls.length;
        for (const u of urls) {
          const dom = domainOf(u);
          if (dom) {
            A.domains_.add(dom);
            domains.add(dom);
          }
        }
      }
      const em = extractEmojis(text);
      if (em.length) {
        A.emojis += em.length;
        A.msgsWithEmoji++;
        totalEmojis += em.length;
        const uniq = new Set<string>();
        for (const e of em) {
          A.emojis_.add(e);
          emojis.add(e);
          uniq.add(e);
        }
        if (uniq.size >= 2 && uniq.size <= 6) {
          const u = Array.from(uniq).sort();
          for (let x = 0; x < u.length; x++) for (let y = x + 1; y < u.length; y++) emojiPairs.add(u[x] + u[y]);
        }
      }
      const toks = tokenize(text);
      let mw = monthWord.get(mk);
      if (!mw) monthWord.set(mk, (mw = new Counter()));
      for (const w of toks) {
        if (isContentWord(w)) {
          A.words_.add(w);
          words.add(w);
          mw.add(w);
        }
      }
      // phrases: 2-3 grams within one message, not stopword-only
      if (toks.length >= 2 && toks.length <= 80) {
        for (let x = 0; x + 1 < toks.length; x++) {
          const w1 = toks[x], w2 = toks[x + 1];
          if (!phraseTok(w1) || !phraseTok(w2)) continue;
          const s1 = isStopword(w1), s2 = isStopword(w2);
          if (!s2) phrases.add(w1 + " " + w2);
          if (x + 2 < toks.length) {
            const w3 = toks[x + 2];
            if (phraseTok(w3)) {
              const s3 = isStopword(w3);
              if (!s3 && !s1) phrases.add(w1 + " " + w2 + " " + w3);
            }
          }
        }
      }
    }

    // conversations, replies, double texts
    if (prev) {
      const gapMin = (m.ts - prev.ts) / 60000;
      if (!longestGap || m.ts - prev.ts > longestGap.to - longestGap.from) {
        longestGap = { from: prev.ts, to: m.ts, days: Math.round(((m.ts - prev.ts) / DAY) * 10) / 10 };
      }
      if (gapMin >= CONVERSATION_GAP_MIN) {
        if (conv) conversations.push(conv);
        if (convLastAuthor) acc.get(convLastAuthor)!.ended++;
        conv = null;
      } else if (prev.author !== a) {
        A.replies.push(Math.max(0, gapMin));
      }
      if (prev.author === a && gapMin >= DOUBLE_TEXT_MIN && gapMin < DOUBLE_TEXT_MAX_MIN) A.doubleTexts++;
    }
    if (!conv) {
      conv = { start: m.ts, end: m.ts, messages: 0, starter: a };
      A.started++;
    }
    conv.end = m.ts;
    conv.messages++;
    convLastAuthor = a;
    prev = m;
  }
  if (conv) conversations.push(conv);
  if (convLastAuthor && acc.get(convLastAuthor)) acc.get(convLastAuthor)!.ended++;

  const totalMsgs = msgs.length;
  const start = totalMsgs ? msgs[0].ts : filter.from ?? 0;
  const end = totalMsgs ? msgs[totalMsgs - 1].ts : filter.to ?? 0;

  /* ---- authors ---- */
  const authors: AuthorStats[] = authorList.map((a) => {
    const A = acc.get(a)!;
    return {
      author: a,
      color: colors[a] || PALETTE[0],
      messages: A.messages,
      share: totalMsgs ? A.messages / totalMsgs : 0,
      words: A.words,
      chars: A.chars,
      avgWordsPerMessage: A.textMsgs ? Math.round((A.words / A.textMsgs) * 10) / 10 : 0,
      longestMessage: A.longest,
      media: A.media,
      mediaTotal: A.mediaTotal,
      deleted: A.deleted,
      edited: A.edited,
      links: A.links,
      emojis: A.emojis,
      questions: A.questions,
      laughs: A.laughs,
      topWords: A.words_.top(30, 2),
      topEmojis: A.emojis_.top(15),
      topDomains: A.domains_.top(10),
      vocabularySize: A.words_.size,
      medianReplyMinutes: (() => {
        const v = median(A.replies);
        return v === null ? null : Math.round(v * 10) / 10;
      })(),
      conversationsStarted: A.started,
      conversationsEnded: A.ended,
      doubleTexts: A.doubleTexts,
      lateNight: A.lateNight,
      firstMessageTs: A.first === Infinity ? 0 : A.first,
      lastMessageTs: A.last === -Infinity ? 0 : A.last,
    };
  });

  /* ---- time series ---- */
  const hourly = Array.from({ length: 24 }, (_, h) => {
    const row: Record<string, number> = { hour: h };
    for (const a of authorList) row[a] = acc.get(a)!.hours[h];
    return row as { hour: number } & Record<string, number>;
  });
  const weekday = WEEKDAYS.map((day, i) => {
    const row: Record<string, number | string> = { day };
    for (const a of authorList) row[a] = acc.get(a)!.weekdays[i];
    return row as { day: string } & Record<string, number>;
  });
  const daily = Array.from(dailyMap.keys())
    .sort()
    .map((date) => {
      const src = dailyMap.get(date)!;
      const row: Record<string, number | string> = { date, total: src.total };
      for (const a of authorList) row[a] = src[a] || 0;
      return row as { date: string; total: number } & Record<string, number>;
    });
  const months = totalMsgs ? monthRange(start, end) : [];
  const monthly = months.map((month) => {
    const src = monthlyMap.get(month);
    const row: Record<string, number | string> = { month, total: src ? src.total : 0 };
    for (const a of authorList) row[a] = src ? src[a] || 0 : 0;
    return row as { month: string; total: number } & Record<string, number>;
  });
  const convPerMonth = new Map<string, number>();
  for (const c of conversations) {
    const k = monthKey(c.start);
    convPerMonth.set(k, (convPerMonth.get(k) || 0) + 1);
  }
  const conversationsPerMonth = months.map((month) => ({ month, count: convPerMonth.get(month) || 0 }));

  /* ---- streaks ---- */
  const activeDays = daily.map((d) => d.date);
  let best = { days: 0, start: "", end: "" };
  let runStart = 0;
  let current = 0;
  for (let k = 0; k < activeDays.length; k++) {
    if (k > 0 && !isNextDay(activeDays[k - 1], activeDays[k])) runStart = k;
    const len = k - runStart + 1;
    if (len > best.days) best = { days: len, start: activeDays[runStart], end: activeDays[k] };
    if (k === activeDays.length - 1) current = len;
  }
  let busiestDay: { date: string; count: number } | null = null;
  for (const d of daily) if (!busiestDay || d.total > busiestDay.count) busiestDay = { date: d.date, count: d.total };
  let longestConversation: Conversation | null = null;
  for (const c of conversations) if (!longestConversation || c.messages > longestConversation.messages) longestConversation = c;

  const spanDays = totalMsgs ? Math.round((startOfDay(end) - startOfDay(start)) / DAY) + 1 : 0;

  /* ---- phrases & keywords ---- */
  const topPhrases = pickPhrases(phrases);
  const monthlyKeywords = tfidfMonths(months, monthWord);

  const stats: ChatStats = {
    totals: {
      messages: totalMsgs,
      words: totalWords,
      media: totalMedia,
      links: totalLinks,
      emojis: totalEmojis,
      deleted: totalDeleted,
      days: spanDays,
      activeDays: activeDays.length,
      conversations: conversations.length,
    },
    range: { start, end },
    authors,
    heatmap,
    heatmapByAuthor: Object.fromEntries(authorList.map((a) => [a, acc.get(a)!.heat])),
    hourly,
    weekday,
    daily,
    monthly,
    calendar,
    streaks: { longest: best, current },
    busiestDay,
    quietestGap: longestGap,
    longestConversation,
    conversationsPerMonth,
    topWords: words.top(50, 2),
    topEmojis: emojis.top(20),
    topDomains: domains.top(10),
    topPhrases,
    monthlyKeywords,
    highlights: [],
    firstMessage: msgs[0] || null,
  };
  stats.highlights = buildHighlights(stats, acc, emojiPairs, totalLaughs, chat.isGroup);
  return stats;
}

function phraseTok(w: string): boolean {
  return w.length >= 1 && w.length <= 20 && !/^\d+$/.test(w) && !/^(ha)+h?$|^l+o+l+$|^(he)+h?$/.test(w) && w !== "media" && w !== "omitted";
}

function startOfDay(ts: number): number {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}
function isNextDay(a: string, b: string): boolean {
  const [y, m, d] = a.split("-").map(Number);
  const n = new Date(y, m - 1, d + 1);
  return dayKey(n.getTime()) === b;
}

function pickPhrases(c: Counter): Ranked[] {
  const cand = c.top(400, 3);
  const tri = cand.filter((r) => r.label.split(" ").length === 3);
  const out: Ranked[] = [];
  for (const r of cand) {
    const n = r.label.split(" ").length;
    if (n === 2) {
      // drop a bigram that is almost always part of a frequent trigram
      const covered = tri.some((t) => t.label.includes(r.label) && t.count >= r.count * 0.8);
      if (covered) continue;
    }
    out.push(r);
    if (out.length >= 30) break;
  }
  return out;
}

function tfidfMonths(months: string[], monthWord: Map<string, Counter>): Array<{ month: string; words: string[] }> {
  const active = months.filter((m) => monthWord.get(m)?.size);
  const N = active.length;
  const df = new Counter();
  for (const m of active) monthWord.get(m)!.m.forEach((_, w) => df.add(w));
  return months.map((month) => {
    const c = monthWord.get(month);
    if (!c || !c.size || N < 2) return { month, words: c ? c.top(6, 2).map((r) => r.label) : [] };
    let total = 0;
    c.m.forEach((v) => (total += v));
    const scored: Array<[string, number]> = [];
    c.m.forEach((count, w) => {
      if (count < 2) return;
      const idf = Math.log((N + 1) / (df.get(w) + 0.5));
      if (idf <= 0.05) return;
      scored.push([w, (count / total) * idf * Math.log(1 + count)]);
    });
    scored.sort((a, b) => b[1] - a[1]);
    return { month, words: scored.slice(0, 6).map((s) => s[0]) };
  });
}

/* ---------------- highlights ---------------- */

function buildHighlights(s: ChatStats, acc: Map<string, Acc>, emojiPairs: Counter, totalLaughs: number, isGroup: boolean): Highlight[] {
  const H: Highlight[] = [];
  const A = s.authors.filter((a) => a.messages >= 20);
  const multi = A.length >= 2;
  const by = <T>(arr: T[], f: (x: T) => number) => arr.slice().sort((x, y) => f(y) - f(x));

  if (s.authors.length) {
    const top = by(s.authors, (a) => a.messages)[0];
    H.push({
      id: "top-talker", icon: "🗣️", title: multi ? "Chattiest" : "Messages sent", value: top.author,
      detail: multi ? `${pct(top.share)} of all messages (${fmtInt(top.messages)})` : `${fmtInt(top.messages)} messages`,
    });
  }
  if (multi) {
    const owl = by(A, (a) => a.lateNight / a.messages)[0];
    if (owl.lateNight > 0)
      H.push({ id: "night-owl", icon: "🦉", title: "Night owl", value: owl.author, detail: `${pct(owl.lateNight / owl.messages)} of ${owl.author}'s messages are sent between midnight and 5 AM` });
    const bird = by(A, (a) => acc.get(a.author)!.earlyMorning / a.messages)[0];
    const birdN = acc.get(bird.author)!.earlyMorning;
    if (birdN > 0)
      H.push({ id: "early-bird", icon: "🐦", title: "Early bird", value: bird.author, detail: `${pct(birdN / bird.messages)} of ${bird.author}'s messages land between 5 and 9 AM` });
    const repliers = A.filter((a) => a.medianReplyMinutes !== null && acc.get(a.author)!.replies.length >= 10);
    if (repliers.length >= 2) {
      const sorted = repliers.slice().sort((x, y) => x.medianReplyMinutes! - y.medianReplyMinutes!);
      const f = sorted[0], sl = sorted[sorted.length - 1];
      const ratio = f.medianReplyMinutes! > 0 ? sl.medianReplyMinutes! / f.medianReplyMinutes! : 0;
      H.push({
        id: "fastest-replier", icon: "⚡", title: "Fastest replier", value: f.author,
        detail: `Typical reply in ${fmtMinutes(f.medianReplyMinutes!)}` + (ratio >= 1.3 && !isGroup ? `, ${Math.round(ratio * 10) / 10}x faster than ${sl.author}` : ""),
      });
    }
    const totalConv = A.reduce((n, a) => n + a.conversationsStarted, 0);
    const starter = by(A, (a) => a.conversationsStarted)[0];
    if (totalConv > 0)
      H.push({ id: "conversation-starter", icon: "👋", title: "Conversation starter", value: starter.author, detail: `Started ${pct(starter.conversationsStarted / totalConv)} of ${fmtInt(totalConv)} conversations` });
    const ender = by(A, (a) => a.conversationsEnded)[0];
    if (ender.conversationsEnded > 0 && totalConv > 0)
      H.push({ id: "last-word", icon: "🔚", title: "Gets the last word", value: ender.author, detail: `Sent the final message in ${pct(ender.conversationsEnded / totalConv)} of conversations` });
    const emo = by(A, (a) => a.emojis / a.messages)[0];
    if (emo.emojis > 0)
      H.push({ id: "emoji-champion", icon: "🏆", title: "Emoji champion", value: emo.author, detail: `${Math.round((emo.emojis / emo.messages) * 100) / 100} emoji per message, favourite ${emo.topEmojis[0]?.label || ""}`.trim() });
    const ess = by(A, (a) => a.avgWordsPerMessage)[0];
    H.push({ id: "essayist", icon: "✍️", title: "Essayist", value: ess.author, detail: `${ess.avgWordsPerMessage} words per message on average` });
    const linker = by(A, (a) => a.links)[0];
    if (linker.links > 0)
      H.push({ id: "link-sharer", icon: "🔗", title: "Link sharer", value: linker.author, detail: `${fmtInt(linker.links)} links shared` + (linker.topDomains[0] ? `, mostly ${linker.topDomains[0].label}` : "") });
    const dbl = by(A, (a) => a.doubleTexts)[0];
    if (dbl.doubleTexts > 0)
      H.push({ id: "double-texter", icon: "📨", title: "Double-texter", value: dbl.author, detail: `Followed up without a reply ${fmtInt(dbl.doubleTexts)} ${dbl.doubleTexts === 1 ? "time" : "times"}` });
    const q = by(A, (a) => a.questions / a.messages)[0];
    if (q.questions > 0)
      H.push({ id: "curious", icon: "❓", title: "Most curious", value: q.author, detail: `${fmtInt(q.questions)} questions asked` });
    const media = by(A, (a) => a.mediaTotal)[0];
    if (media.mediaTotal > 0)
      H.push({ id: "media-sharer", icon: "📸", title: "Media sharer", value: media.author, detail: `${fmtInt(media.mediaTotal)} photos, videos, voice notes and stickers` });
    const vocab = by(A, (a) => a.vocabularySize)[0];
    if (vocab.vocabularySize > 0)
      H.push({ id: "wordsmith", icon: "📚", title: "Biggest vocabulary", value: vocab.author, detail: `${fmtInt(vocab.vocabularySize)} different words used` });
  }
  if (s.busiestDay)
    H.push({ id: "busiest-day", icon: "🔥", title: "Busiest day", value: fmtDate(s.busiestDay.date), detail: `${fmtInt(s.busiestDay.count)} messages in one day` });
  if (s.streaks.longest.days > 1)
    H.push({ id: "longest-streak", icon: "📆", title: "Longest streak", value: `${s.streaks.longest.days} days`, detail: `Talked every day from ${fmtDate(s.streaks.longest.start)} to ${fmtDate(s.streaks.longest.end)}` });
  if (s.quietestGap && s.quietestGap.days >= 0.5)
    H.push({ id: "longest-silence", icon: "🤫", title: "Longest silence", value: fmtMinutes((s.quietestGap.to - s.quietestGap.from) / 60000), detail: `No messages from ${fmtDate(dayKey(s.quietestGap.from))} to ${fmtDate(dayKey(s.quietestGap.to))}` });
  if (totalLaughs > 0) {
    const laugher = by(s.authors, (a) => a.laughs)[0];
    H.push({ id: "laugh-count", icon: "😂", title: "Laughs", value: fmtInt(totalLaughs), detail: `Messages with a haha, lol or 😂` + (multi ? `; ${laugher.author} laughs the most` : "") });
  }
  const pair = emojiPairs.top(1, 2)[0];
  if (pair) H.push({ id: "emoji-pair", icon: "💞", title: "Favourite emoji combo", value: pair.label, detail: `Used together in ${fmtInt(pair.count)} messages` });
  if (s.topEmojis[0]) H.push({ id: "top-emoji", icon: s.topEmojis[0].label, title: "Most used emoji", value: s.topEmojis[0].label, detail: `Sent ${fmtInt(s.topEmojis[0].count)} ${s.topEmojis[0].count === 1 ? "time" : "times"}` });
  if (s.topWords[0]) H.push({ id: "top-word", icon: "💬", title: "Signature word", value: `"${s.topWords[0].label}"`, detail: `Said ${fmtInt(s.topWords[0].count)} ${s.topWords[0].count === 1 ? "time" : "times"}` });
  let peakH = 0, peakV = -1;
  for (let h = 0; h < 24; h++) {
    let v = 0;
    for (let d = 0; d < 7; d++) v += s.heatmap[d][h];
    if (v > peakV) { peakV = v; peakH = h; }
  }
  if (s.totals.messages) H.push({ id: "peak-hour", icon: "⏰", title: "Peak hour", value: fmtHour(peakH), detail: `${pct(peakV / s.totals.messages)} of messages are sent between ${fmtHour(peakH)} and ${fmtHour((peakH + 1) % 24)}` });
  if (s.totals.messages) {
    const wdTotals = s.heatmap.map((r) => r.reduce((x, y) => x + y, 0));
    const wi = wdTotals.indexOf(Math.max(...wdTotals));
    const names = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    H.push({ id: "busiest-weekday", icon: "🗓️", title: "Favourite day", value: names[wi], detail: `${pct(wdTotals[wi] / s.totals.messages)} of all messages` });
  }
  if (s.totals.activeDays)
    H.push({ id: "daily-average", icon: "📈", title: "Daily average", value: fmtInt(s.totals.messages / s.totals.activeDays), detail: `messages per active day, on ${pct(s.totals.activeDays / Math.max(1, s.totals.days))} of days` });
  if (s.longestConversation && s.longestConversation.messages > 5)
    H.push({ id: "longest-conversation", icon: "🧵", title: "Longest conversation", value: `${fmtInt(s.longestConversation.messages)} messages`, detail: `${fmtDate(dayKey(s.longestConversation.start))}, lasting ${fmtMinutes((s.longestConversation.end - s.longestConversation.start) / 60000)}, started by ${s.longestConversation.starter}` });
  if (s.firstMessage)
    H.push({ id: "first-message", icon: "🌱", title: "Where it began", value: fmtDate(dayKey(s.firstMessage.ts)), detail: s.firstMessage.kind === "text" ? `${s.firstMessage.author}: "${s.firstMessage.text.slice(0, 80)}${s.firstMessage.text.length > 80 ? "…" : ""}"` : `First message from ${s.firstMessage.author}` });
  return H;
}
