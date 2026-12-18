/**
 * WebLLM (MLC) on WebGPU, running in its own worker. Everything stays on the device:
 * model weights download once from the WebLLM model CDN (Hugging Face) and are cached by the browser.
 */
import type { AIInsights, ChatStats, ChatTurn, LLMModelOption, ParsedChat, Progress } from "./types";
import { BM25 } from "./search";
import { promptSnippets, shortDate, statsDigest } from "./ai-sampling";
import { fallbackInsights, parseInsights } from "./insights";

export { fallbackInsights, parseInsights };

/**
 * Ids and GPU memory come from @mlc-ai/web-llm 0.2.89 `prebuiltAppConfig` (vram_required_MB).
 * Each has a q4f32 twin that is used when the GPU lacks the "shader-f16" feature.
 */
export const LLM_MODELS: LLMModelOption[] = [
  { id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC", label: "Qwen2.5 1.5B Instruct", sizeMB: 1630, note: "Best answers. About 1 GB download, needs ~1.6 GB of GPU memory." },
  { id: "Llama-3.2-1B-Instruct-q4f16_1-MLC", label: "Llama 3.2 1B Instruct", sizeMB: 879, note: "Balanced. About 0.7 GB download, ~0.9 GB of GPU memory." },
  { id: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC", label: "Qwen2.5 0.5B Instruct", sizeMB: 945, note: "Fastest and smallest download (~0.3 GB); simpler answers." },
];
export const DEFAULT_LLM = LLM_MODELS[0].id;

type Engine = import("@mlc-ai/web-llm").WebWorkerMLCEngine;

export async function checkWebGPU(): Promise<{ supported: boolean; reason?: string; f16: boolean }> {
  if (typeof navigator === "undefined") return { supported: false, reason: "Not in a browser", f16: false };
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(o?: object): Promise<{ features: Set<string> } | null> } }).gpu;
  if (!gpu) return { supported: false, reason: "This browser has no WebGPU. Try a recent Chrome, Edge or Safari 26+ on a laptop/desktop.", f16: false };
  try {
    const adapter = await gpu.requestAdapter({ powerPreference: "high-performance" });
    if (!adapter) return { supported: false, reason: "WebGPU is present but no GPU adapter is available.", f16: false };
    return { supported: true, f16: adapter.features.has("shader-f16") };
  } catch (e) {
    return { supported: false, reason: "WebGPU adapter request failed: " + (e instanceof Error ? e.message : String(e)), f16: false };
  }
}

export class LocalLLM {
  private engine: Engine | null = null;
  private worker: Worker | null = null;
  modelId: string | null = null;
  private bm25: BM25 | null = null;
  private busy = false;

  get loaded() {
    return !!this.engine;
  }

  async load(modelId: string, onProgress: (p: Progress) => void): Promise<string> {
    const gpu = await checkWebGPU();
    if (!gpu.supported) throw new Error(gpu.reason || "WebGPU not supported");
    let id = modelId;
    if (!gpu.f16) id = id.replace("q4f16_1", "q4f32_1");
    if (this.engine && this.modelId === id) return id;
    await this.unload();
    onProgress({ stage: "downloading", value: 0, message: "Loading the AI runtime…" });
    const webllm = await import("@mlc-ai/web-llm");
    this.worker = new Worker(new URL("./workers/llm.worker.ts", import.meta.url), { type: "module" });
    try {
      this.engine = await webllm.CreateWebWorkerMLCEngine(this.worker, id, {
        initProgressCallback: (r) => {
          const fetching = /fetch|download|loading model from cache|cache\[/i.test(r.text) && r.progress < 1;
          onProgress({ stage: fetching ? "downloading" : "loading-model", value: r.progress, message: r.text });
        },
      });
    } catch (e) {
      this.worker.terminate();
      this.worker = null;
      this.engine = null;
      throw e;
    }
    this.modelId = id;
    onProgress({ stage: "done", value: 1, message: "Model ready" });
    return id;
  }

  async unload() {
    try {
      await this.engine?.unload();
    } catch {
      /* ignore */
    }
    this.worker?.terminate();
    this.engine = null;
    this.worker = null;
    this.modelId = null;
  }

  stop() {
    try {
      this.engine?.interruptGenerate();
    } catch {
      /* ignore */
    }
  }

  private async complete(
    messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
    opts: { maxTokens: number; temperature: number; json?: string | null; onToken?: (t: string) => void },
  ): Promise<string> {
    if (!this.engine) throw new Error("Load a model first");
    if (this.busy) this.stop();
    this.busy = true;
    try {
      const req = {
        messages,
        stream: true as const,
        temperature: opts.temperature,
        max_tokens: opts.maxTokens,
        ...(opts.json ? { response_format: { type: "json_object" as const, schema: opts.json } } : {}),
      };
      const chunks = await this.engine.chat.completions.create(req);
      let out = "";
      for await (const c of chunks) {
        const t = c.choices[0]?.delta?.content || "";
        if (t) {
          out += t;
          opts.onToken?.(t);
        }
      }
      return out;
    } finally {
      this.busy = false;
    }
  }

  /* ---------------- insights ---------------- */

  async generateInsights(chat: ParsedChat, stats: ChatStats, onProgress: (p: Progress) => void): Promise<AIInsights> {
    const authors = stats.authors.slice(0, 6).map((a) => a.author);
    const schema = JSON.stringify({
      type: "object",
      properties: {
        summary: { type: "string" },
        vibe: { type: "string" },
        memorableMoments: {
          type: "array",
          items: { type: "object", properties: { date: { type: "string" }, title: { type: "string" }, detail: { type: "string" } }, required: ["date", "title", "detail"] },
        },
        personas: { type: "object", properties: Object.fromEntries(authors.map((a) => [a, { type: "string" }])), required: authors },
      },
      required: ["summary", "vibe", "memorableMoments", "personas"],
    });
    const anchors = [
      stats.busiestDay && `${stats.busiestDay.date}: busiest day (${stats.busiestDay.count} messages)`,
      stats.longestConversation && `${shortDate(stats.longestConversation.start)}: longest conversation (${stats.longestConversation.messages} messages)`,
      stats.streaks.longest.days > 1 && `${stats.streaks.longest.start} to ${stats.streaks.longest.end}: ${stats.streaks.longest.days}-day streak`,
      stats.firstMessage && `${shortDate(stats.firstMessage.ts)}: first message`,
    ].filter(Boolean);

    const build = (nSnippets: number, withDigest: boolean) => {
      const snippets = promptSnippets(chat, nSnippets).map((s) => (s.length > 110 ? s.slice(0, 110) + "…" : s));
      let snipText = "";
      for (const s of snippets) {
        if (snipText.length + s.length > 4200) break;
        snipText += s + "\n";
      }
      const sys =
        "You write warm, playful but accurate recaps of a WhatsApp chat from its statistics and a few sample messages. " +
        "Use only facts given. Never invent events or numbers. Do not guess anyone's gender: use names or they/them. Reply with JSON only.";
      const user =
        (withDigest ? `STATS\n${statsDigest(stats, 18)}\n\n` : `Participants: ${authors.join(", ")}. ${stats.totals.messages} messages from ${shortDate(stats.range.start)} to ${shortDate(stats.range.end)}.\n\n`) +
        `KEY DATES\n${anchors.join("\n")}\n\n` +
        (snipText ? `SAMPLE MESSAGES (date author: text)\n${snipText}\n` : "") +
        `Return JSON: {"summary": one paragraph (60-110 words) telling the story of this chat over time, ` +
        `"vibe": 3-6 words, "memorableMoments": 3-5 items {"date":"YYYY-MM-DD","title": max 6 words,"detail": one sentence}, using only dates from KEY DATES or SAMPLE MESSAGES, ` +
        `"personas": {${authors.map((a) => `"${a}": one playful line`).join(", ")}}}`;
      return [
        { role: "system" as const, content: sys },
        { role: "user" as const, content: user },
      ];
    };

    const attempts: Array<{ msgs: ReturnType<typeof build>; json: string | null }> = [
      { msgs: build(60, true), json: schema },
      { msgs: build(20, false), json: null },
    ];
    let lastErr: unknown = null;
    for (let k = 0; k < attempts.length; k++) {
      onProgress({ stage: "inferring", value: null, message: k === 0 ? "Writing your chat story…" : "Trying again with a shorter prompt…" });
      try {
        let tokens = 0;
        const raw = await this.complete(attempts[k].msgs, {
          maxTokens: 800,
          temperature: 0.6,
          json: attempts[k].json,
          onToken: () => {
            tokens++;
            if (tokens % 20 === 0) onProgress({ stage: "inferring", value: Math.min(0.95, tokens / 600), message: "Writing your chat story…" });
          },
        });
        const parsed = parseInsights(raw, authors);
        if (parsed) {
          onProgress({ stage: "done", value: 1, message: "Done" });
          return parsed;
        }
        lastErr = new Error("Model output was not valid JSON");
      } catch (e) {
        lastErr = e;
        // grammar-constrained decoding can fail on some GPUs: next attempt runs unconstrained
      }
    }
    onProgress({ stage: "done", value: 1, message: "The model's answer could not be read, so this recap is built from the numbers." });
    void lastErr;
    return fallbackInsights(stats);
  }

  /* ---------------- Q&A over the chat ---------------- */

  async ask(chat: ParsedChat, stats: ChatStats | null, question: string, history: ChatTurn[], onToken: (t: string) => void): Promise<string> {
    if (!this.bm25 || this.bm25.source !== chat) this.bm25 = new BM25(chat);
    const msgs = chat.messages;
    const picked = new Set<number>();
    for (const h of this.bm25.query(question, 40)) for (let j = h.i - 2; j <= h.i + 2; j++) if (j >= 0 && j < msgs.length) picked.add(j);
    // questions that name a month ("in March 2025", "2024-11") also get messages from that month
    for (const range of monthsInQuestion(question, msgs.length ? new Date(msgs[msgs.length - 1].ts).getFullYear() : new Date().getFullYear())) {
      const inMonth: number[] = [];
      for (let j = 0; j < msgs.length; j++) if (msgs[j].ts >= range[0] && msgs[j].ts < range[1] && msgs[j].kind === "text") inMonth.push(j);
      const step = Math.max(1, Math.floor(inMonth.length / 40));
      for (let k = 0; k < inMonth.length; k += step) picked.add(inMonth[k]);
    }
    const order = Array.from(picked).sort((a, b) => a - b);
    let excerpt = "";
    let prevI = -2;
    for (const j of order) {
      const m = msgs[j];
      if (m.kind === "system") continue;
      const body = m.kind === "text" ? m.text.replace(/\s+/g, " ") : `[${m.kind === "media" ? m.media || "media" : "deleted"}]`;
      const line = `${j !== prevI + 1 ? "…\n" : ""}[${shortDate(m.ts)} ${new Date(m.ts).toTimeString().slice(0, 5)}] ${m.author}: ${body.length > 220 ? body.slice(0, 220) + "…" : body}\n`;
      if (excerpt.length + line.length > 6500) break;
      excerpt += line;
      prevI = j;
    }
    const sys =
      "You answer questions about the user's own WhatsApp chat. Answer only from the STATS and EXCERPTS provided; " +
      "if they don't contain the answer, say you couldn't find it in the chat. Cite dates (YYYY-MM-DD) for facts you take from excerpts. " +
      "Keep answers short (under 120 words). Don't guess anyone's gender; use names.";
    const context =
      (stats ? `STATS\n${statsDigest(stats, 12)}\n\n` : "") + `EXCERPTS (most relevant messages, in time order)\n${excerpt || "(no matching messages)"}`;
    const past = history.slice(-6).map((t) => ({ role: t.role, content: t.content.length > 600 ? t.content.slice(0, 600) + "…" : t.content }));
    return this.complete(
      [{ role: "system", content: sys }, ...past, { role: "user", content: `${context}\n\nQUESTION: ${question}` }],
      { maxTokens: 400, temperature: 0.3, onToken },
    );
  }
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function monthsInQuestion(q: string, defaultYear: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const s = q.toLowerCase();
  let m: RegExpExecArray | null;
  const iso = /\b(20\d\d)-(\d{1,2})\b/g;
  while ((m = iso.exec(s))) out.push(monthSpan(+m[1], +m[2] - 1));
  const named = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b(?:\s*,?\s*(20\d\d))?/g;
  while ((m = named.exec(s))) {
    if (m[1] === "may" && !m[2]) continue; // "may" is usually the verb
    out.push(monthSpan(m[2] ? +m[2] : defaultYear, MONTHS.indexOf(m[1].slice(0, 3))));
  }
  return out.slice(0, 3);
}
function monthSpan(y: number, mo: number): [number, number] {
  return [new Date(y, mo, 1).getTime(), new Date(y, mo + 1, 1).getTime()];
}

