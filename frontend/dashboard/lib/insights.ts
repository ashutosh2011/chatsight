/** Parsing model output into AIInsights, plus a numbers-only fallback. Pure. */
import type { AIInsights, ChatStats } from "./types";
import { shortDate } from "./ai-sampling";

/** pulls the first {...} block out of model output and validates the shape */
export function parseInsights(raw: string, authors: string[]): AIInsights | null {
  const start = raw.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  let end = -1;
  for (let i = start; i < raw.length; i++) {
    const c = raw[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  let body = end === -1 ? raw.slice(start) : raw.slice(start, end + 1);
  let obj: Record<string, unknown> | null = null;
  for (const attempt of [body, body.replace(/,\s*([}\]])/g, "$1"), body + "]}", body + "}"]) {
    try {
      obj = JSON.parse(attempt);
      break;
    } catch {
      /* try next repair */
    }
  }
  body = "";
  if (!obj || typeof obj !== "object") return null;
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const summary = str(obj.summary);
  if (!summary) return null;
  const momentsRaw = Array.isArray(obj.memorableMoments) ? obj.memorableMoments : [];
  const memorableMoments = momentsRaw
    .map((x) => (x && typeof x === "object" ? (x as Record<string, unknown>) : {}))
    .map((x) => ({ date: str(x.date), title: str(x.title), detail: str(x.detail) }))
    .filter((x) => x.title || x.detail)
    .slice(0, 6);
  const personas: Record<string, string> = {};
  const p = obj.personas && typeof obj.personas === "object" ? (obj.personas as Record<string, unknown>) : {};
  for (const a of authors) if (str(p[a])) personas[a] = str(p[a]);
  return { summary, vibe: str(obj.vibe) || "Two people, one long thread", memorableMoments, personas };
}

export function fallbackInsights(stats: ChatStats): AIInsights {
  const a = stats.authors;
  const names = a.slice(0, 3).map((x) => x.author).join(a.length > 2 ? ", " : " and ");
  const top = stats.topWords.slice(0, 3).map((w) => `"${w.label}"`).join(", ");
  const summary =
    `${names} exchanged ${stats.totals.messages.toLocaleString("en-US")} messages between ${shortDate(stats.range.start)} and ${shortDate(stats.range.end)}, ` +
    `talking on ${stats.totals.activeDays} different days across ${stats.totals.conversations} conversations.` +
    (top ? ` The words that keep coming back are ${top}.` : "") +
    (stats.busiestDay ? ` The busiest day was ${stats.busiestDay.date} with ${stats.busiestDay.count} messages.` : "");
  const moments: AIInsights["memorableMoments"] = [];
  if (stats.firstMessage) moments.push({ date: shortDate(stats.firstMessage.ts), title: "Where it began", detail: `The first message came from ${stats.firstMessage.author}.` });
  if (stats.busiestDay) moments.push({ date: stats.busiestDay.date, title: "The busiest day", detail: `${stats.busiestDay.count} messages in a single day.` });
  if (stats.longestConversation)
    moments.push({ date: shortDate(stats.longestConversation.start), title: "The marathon chat", detail: `${stats.longestConversation.messages} messages in one sitting, started by ${stats.longestConversation.starter}.` });
  const personas: Record<string, string> = {};
  for (const x of a.slice(0, 6)) {
    const h = stats.highlights.find((h) => h.value === x.author);
    personas[x.author] = h ? `${h.title}: ${h.detail}` : `${x.messages.toLocaleString("en-US")} messages, ${x.avgWordsPerMessage} words each on average`;
  }
  return { summary, vibe: "Always in each other's notifications", memorableMoments: moments, personas };
}
