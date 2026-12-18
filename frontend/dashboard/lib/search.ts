/**
 * Full-text search, keyword trends and BM25 retrieval over a parsed chat. Pure, no DOM.
 */
import type { SearchApi } from "./contract";
import type { Message, ParsedChat } from "./types";
import { isStopword, monthKey, monthRange, tokenize } from "./text";

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** splits `foo "bar baz" qux` into ["foo", "bar baz", "qux"] */
export function parseQuery(q: string): string[] {
  const out: string[] = [];
  const re = /"([^"]+)"|“([^”]+)”|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(q))) {
    const t = (m[1] || m[2] || m[3] || "").trim().toLowerCase();
    if (t) out.push(t);
  }
  return out;
}

/** matches a term at a word start (so "hi" does not hit "this"); emoji/punctuation terms match anywhere */
function termRegex(term: string): RegExp {
  const e = escapeRe(term);
  return /^[\p{L}\p{N}]/u.test(term) ? new RegExp(`(?:^|[^\\p{L}\\p{N}])${e}`, "u") : new RegExp(e, "u");
}

const lowerCache = new WeakMap<ParsedChat, string[]>();
function lowered(chat: ParsedChat): string[] {
  let l = lowerCache.get(chat);
  if (!l) {
    l = chat.messages.map((m) => (m.kind === "system" ? "" : m.text.toLowerCase()));
    lowerCache.set(chat, l);
  }
  return l;
}

export function createSearch(chat: ParsedChat | null): SearchApi {
  if (!chat) {
    return { search: () => [], trend: () => [], context: () => [] };
  }
  const msgs = chat.messages;
  return {
    search(query, opts = {}) {
      const terms = parseQuery(query);
      const limit = opts.limit ?? 200;
      const author = opts.author ?? null;
      if (!terms.length && !author) return [];
      const res = terms.map(termRegex);
      const lower = lowered(chat);
      const out: Message[] = [];
      for (let i = msgs.length - 1; i >= 0 && out.length < limit; i--) {
        const m = msgs[i];
        if (m.kind === "system" || m.kind === "deleted") continue;
        if (author && m.author !== author) continue;
        const t = lower[i];
        let ok = true;
        for (let k = 0; k < terms.length; k++) {
          if (t.indexOf(terms[k]) === -1 || !res[k].test(t)) {
            ok = false;
            break;
          }
        }
        if (ok) out.push(m);
      }
      return out;
    },
    trend(termsIn) {
      const terms = termsIn.map((t) => t.trim().toLowerCase()).filter(Boolean);
      if (!msgs.length) return [];
      const months = monthRange(msgs[0].ts, msgs[msgs.length - 1].ts);
      const rows = new Map<string, Record<string, number>>();
      for (const mo of months) {
        const r: Record<string, number> = { total: 0 };
        for (const a of chat.authors) r[a] = 0;
        rows.set(mo, r);
      }
      if (terms.length) {
        const res = terms.map(termRegex);
        const lower = lowered(chat);
        for (let i = 0; i < msgs.length; i++) {
          const m = msgs[i];
          if (m.kind !== "text" || !m.author) continue;
          const t = lower[i];
          let hit = false;
          for (let k = 0; k < terms.length; k++) if (t.indexOf(terms[k]) !== -1 && res[k].test(t)) { hit = true; break; }
          if (!hit) continue;
          const r = rows.get(monthKey(m.ts));
          if (r) {
            r.total++;
            r[m.author] = (r[m.author] || 0) + 1;
          }
        }
      }
      return months.map((month) => ({ month, ...rows.get(month)! }) as { month: string; total: number } & Record<string, number>);
    },
    context(i, radius = 5) {
      const lo = Math.max(0, i - radius);
      const hi = Math.min(msgs.length, i + radius + 1);
      return msgs.slice(lo, hi);
    },
  };
}

/* ---------------- BM25 (for retrieval-augmented answers) ---------------- */

export class BM25 {
  private postings = new Map<string, Array<[number, number]>>(); // term -> [msgIndex, tf]
  private len: Float32Array;
  private avg = 1;
  private N = 0;
  constructor(private chat: ParsedChat, private k1 = 1.2, private b = 0.75) {
    const msgs = chat.messages;
    this.len = new Float32Array(msgs.length);
    let total = 0;
    for (let i = 0; i < msgs.length; i++) {
      const m = msgs[i];
      if (m.kind !== "text") continue;
      const toks = tokenize(m.text);
      if (!toks.length) continue;
      this.N++;
      this.len[i] = toks.length;
      total += toks.length;
      const tf = new Map<string, number>();
      for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
      tf.forEach((n, t) => {
        let p = this.postings.get(t);
        if (!p) this.postings.set(t, (p = []));
        p.push([i, n]);
      });
    }
    this.avg = this.N ? total / this.N : 1;
  }

  /** top k message indices for the query, best first */
  query(q: string, k = 40): Array<{ i: number; score: number }> {
    let terms = Array.from(new Set(tokenize(q)));
    const content = terms.filter((t) => !isStopword(t) && t.length > 1);
    if (content.length) terms = content;
    const scores = new Map<number, number>();
    for (const t of terms) {
      // include simple prefix variants (plural / -ing) for short queries
      const lists: Array<Array<[number, number]>> = [];
      const exact = this.postings.get(t);
      if (exact) lists.push(exact);
      for (const v of variants(t)) {
        const p = this.postings.get(v);
        if (p) lists.push(p);
      }
      for (const p of lists) {
        const idf = Math.log(1 + (this.N - p.length + 0.5) / (p.length + 0.5));
        for (const [i, tf] of p) {
          const norm = tf * (this.k1 + 1) / (tf + this.k1 * (1 - this.b + (this.b * this.len[i]) / this.avg));
          scores.set(i, (scores.get(i) || 0) + idf * norm);
        }
      }
    }
    const arr = Array.from(scores, ([i, score]) => ({ i, score }));
    arr.sort((a, b) => b.score - a.score || b.i - a.i);
    return arr.slice(0, k);
  }

  get size() {
    return this.N;
  }
  get source() {
    return this.chat;
  }
}

function variants(t: string): string[] {
  const out: string[] = [];
  if (t.length > 3) {
    if (t.endsWith("s")) out.push(t.slice(0, -1));
    else out.push(t + "s");
    if (t.endsWith("ing")) out.push(t.slice(0, -3));
    if (t.endsWith("ed")) out.push(t.slice(0, -2));
  }
  return out;
}
