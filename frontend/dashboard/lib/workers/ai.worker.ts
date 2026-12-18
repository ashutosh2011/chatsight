/**
 * On-device NLP with transformers.js: sentiment, emotions, topic clustering.
 * Models download from the Hugging Face hub once and are cached by the browser; chat text never leaves the device.
 */
import type { EmotionResult, Progress, SentimentPoint, SentimentResult, TopicCluster, TopicsResult } from "../types";
import type { AIRequest, AIResponse, SentimentItem } from "./protocol";
import { dot, kmeans, labelClusters, normalize, silhouette } from "../cluster";
import { lexiconEmotions, lexiconSentiment } from "../lexicon";

const ctx = self as unknown as { postMessage(m: unknown): void; onmessage: ((ev: MessageEvent<AIRequest>) => void) | null };

const MODELS = {
  sentiment: ["Xenova/distilbert-base-multilingual-cased-sentiments-student", "Xenova/distilbert-base-uncased-finetuned-sst-2-english"],
  emotions: ["MicahB/emotion_text_classifier"],
  embeddings: ["Xenova/all-MiniLM-L6-v2"],
} as const;

type TF = typeof import("@huggingface/transformers");
let tf: TF | null = null;
async function lib(): Promise<TF> {
  if (!tf) {
    tf = await import("@huggingface/transformers");
    tf.env.allowLocalModels = false;
    tf.env.useBrowserCache = true;
  }
  return tf;
}

let gpuInfo: Promise<{ webgpu: boolean; f16: boolean }> | null = null;
function detectGPU() {
  if (!gpuInfo) {
    gpuInfo = (async () => {
      const gpu = (navigator as unknown as { gpu?: { requestAdapter(): Promise<{ features: Set<string> } | null> } }).gpu;
      if (!gpu) return { webgpu: false, f16: false };
      try {
        const a = await gpu.requestAdapter();
        return a ? { webgpu: true, f16: a.features.has("shader-f16") } : { webgpu: false, f16: false };
      } catch {
        return { webgpu: false, f16: false };
      }
    })();
  }
  return gpuInfo;
}

const pipes = new Map<string, unknown>();

function post(m: AIResponse) {
  ctx.postMessage(m);
}
function progress(id: number, p: Progress) {
  post({ type: "progress", id, progress: p });
}

/** loads a pipeline, preferring WebGPU (fp16) and falling back to WASM (int8) */
async function getPipe(task: "text-classification" | "feature-extraction", model: string, id: number, label: string, allowGPU = true) {
  const { webgpu, f16 } = await detectGPU();
  const plans: Array<{ device: "webgpu" | "wasm"; dtype: "fp16" | "q8" }> = [];
  if (allowGPU && webgpu && f16) plans.push({ device: "webgpu", dtype: "fp16" });
  plans.push({ device: "wasm", dtype: "q8" });
  let lastErr: unknown = null;
  for (const plan of plans) {
    const key = `${task}|${model}|${plan.device}|${plan.dtype}`;
    if (pipes.has(key)) return { pipe: pipes.get(key) as (...a: unknown[]) => Promise<unknown>, ...plan };
    try {
      const t = await lib();
      const files = new Map<string, { loaded: number; total: number }>();
      const pipe = await t.pipeline(task, model, {
        device: plan.device,
        dtype: plan.dtype,
        progress_callback: (info: unknown) => {
          const i = info as { status: string; file?: string; loaded?: number; total?: number; progress?: number };
          if (i.status === "progress_total" && typeof i.progress === "number") {
            progress(id, { stage: "downloading", value: i.progress / 100, message: `Downloading ${label} (${mb(i.loaded)} of ${mb(i.total)})` });
          } else if (i.status === "progress" && i.file) {
            files.set(i.file, { loaded: i.loaded || 0, total: i.total || 0 });
            let l = 0, tt = 0;
            files.forEach((f) => { l += f.loaded; tt += f.total; });
            progress(id, { stage: "downloading", value: tt ? l / tt : null, message: `Downloading ${label} (${mb(l)} of ${mb(tt)})` });
          } else if (i.status === "done" || i.status === "ready") {
            progress(id, { stage: "loading-model", value: null, message: `Starting ${label} on ${plan.device === "webgpu" ? "your GPU" : "your CPU"}…` });
          }
        },
      } as never);
      pipes.set(key, pipe);
      return { pipe: pipe as unknown as (...a: unknown[]) => Promise<unknown>, ...plan };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

function mb(n?: number) {
  return n ? `${Math.round(n / 1048576)} MB` : "…";
}

type Scored = Array<{ label: string; score: number }>;

async function classifyAll(pipe: (...a: unknown[]) => Promise<unknown>, texts: string[], id: number, what: string, batch: number): Promise<Scored[]> {
  const out: Scored[] = [];
  const t0 = Date.now();
  for (let i = 0; i < texts.length; i += batch) {
    const chunk = texts.slice(i, i + batch);
    const r = (await pipe(chunk, { top_k: null })) as Scored[] | Scored;
    const arr = (Array.isArray(r[0]) ? r : chunk.length === 1 ? [r] : r) as Scored[];
    out.push(...arr);
    const done = Math.min(texts.length, i + batch);
    const rate = done / Math.max(1, (Date.now() - t0) / 1000);
    progress(id, { stage: "inferring", value: done / texts.length, message: `${what} ${done.toLocaleString("en-US")} of ${texts.length.toLocaleString("en-US")} messages${rate > 0 && done < texts.length ? `, ~${Math.ceil((texts.length - done) / rate)} s left` : ""}` });
  }
  return out;
}

/* ---------------- sentiment ---------------- */

function polarity(s: Scored): { score: number; label: "positive" | "neutral" | "negative" } {
  let pos = 0, neg = 0, neu = 0;
  for (const { label, score } of s) {
    const l = label.toLowerCase();
    if (l.startsWith("pos")) pos += score;
    else if (l.startsWith("neg")) neg += score;
    else neu += score;
  }
  const score = pos - neg;
  const best = Math.max(pos, neg, neu);
  return { score, label: best === pos ? "positive" : best === neg ? "negative" : "neutral" };
}

function aggregateSentiment(items: SentimentItem[], scored: Array<{ score: number; label: "positive" | "neutral" | "negative" }>, authors: string[], months: string[], model: string): SentimentResult {
  type Acc = { sum: number; pos: number; neg: number; neu: number; n: number };
  const blank = (): Acc => ({ sum: 0, pos: 0, neg: 0, neu: 0, n: 0 });
  const overall = new Map<string, Acc>();
  const by = new Map<string, Map<string, Acc>>();
  const authorTotal = new Map<string, Acc>();
  items.forEach((it, k) => {
    const s = scored[k];
    if (!s) return;
    for (const acc of [
      overall.get(it.month) || (overall.set(it.month, blank()), overall.get(it.month)!),
      (by.get(it.author) || (by.set(it.author, new Map()), by.get(it.author)!)).get(it.month) ||
        (by.get(it.author)!.set(it.month, blank()), by.get(it.author)!.get(it.month)!),
      authorTotal.get(it.author) || (authorTotal.set(it.author, blank()), authorTotal.get(it.author)!),
    ]) {
      acc.sum += s.score;
      acc.n++;
      if (s.label === "positive") acc.pos++;
      else if (s.label === "negative") acc.neg++;
      else acc.neu++;
    }
  });
  const point = (month: string, a: Acc): SentimentPoint => ({
    month,
    score: a.n ? round(a.sum / a.n) : 0,
    positive: a.n ? round(a.pos / a.n) : 0,
    negative: a.n ? round(a.neg / a.n) : 0,
    neutral: a.n ? round(a.neu / a.n) : 0,
    sampled: a.n,
  });
  const ordered = (months.length ? months : Array.from(overall.keys()).sort()).filter((m) => overall.has(m));
  const overallPts = ordered.map((m) => point(m, overall.get(m)!));
  const byAuthor: Record<string, SentimentPoint[]> = {};
  const authorAverage: Record<string, number> = {};
  for (const a of authors) {
    const mm = by.get(a);
    if (!mm) continue;
    byAuthor[a] = ordered.filter((m) => mm.has(m)).map((m) => point(m, mm.get(m)!));
    const t = authorTotal.get(a)!;
    authorAverage[a] = t.n ? round(t.sum / t.n) : 0;
  }
  const minN = Math.min(10, Math.max(3, Math.floor(items.length / Math.max(1, overallPts.length) / 3)));
  const eligible = overallPts.filter((p) => p.sampled >= minN);
  const sorted = eligible.slice().sort((a, b) => b.score - a.score);
  return {
    overall: overallPts,
    byAuthor,
    authorAverage,
    happiestMonth: sorted[0]?.month ?? null,
    toughestMonth: sorted.length > 1 ? sorted[sorted.length - 1].month : null,
    model,
    sampled: items.length,
  };
}

function round(x: number) {
  return Math.round(x * 1000) / 1000;
}

async function runSentiment(req: Extract<AIRequest, { type: "sentiment" }>) {
  const texts = req.items.map((i) => i.text);
  let lastErr: unknown = null;
  const { webgpu, f16 } = await detectGPU();
  const gpuModes = webgpu && f16 ? [true, false] : [false];
  for (const model of MODELS.sentiment) {
    for (const allowGPU of gpuModes) {
      try {
        progress(req.id, { stage: "downloading", value: 0, message: "Fetching the sentiment model…" });
        const { pipe, device } = await getPipe("text-classification", model, req.id, "the sentiment model", allowGPU);
        const scored = await classifyAll(pipe, texts, req.id, "Reading the mood of", device === "webgpu" ? 64 : 16);
        post({ type: "sentiment", id: req.id, result: aggregateSentiment(req.items, scored.map(polarity), req.authors, req.months, model) });
        return;
      } catch (e) {
        lastErr = e; // a GPU failure retries the same model on the CPU, then the next model
      }
    }
  }
  // last resort: word/emoji lexicon, so the feature still works offline or on very old browsers
  progress(req.id, { stage: "inferring", value: null, message: "Model unavailable, using a word list instead…" });
  const scored = texts.map(lexiconSentiment);
  const r = aggregateSentiment(req.items, scored, req.authors, req.months, "lexicon");
  void lastErr;
  post({ type: "sentiment", id: req.id, result: r });
}

/* ---------------- emotions ---------------- */

async function runEmotions(req: Extract<AIRequest, { type: "emotions" }>) {
  const texts = req.items.map((i) => i.text);
  let model = MODELS.emotions[0] as string;
  let dist: Array<Record<string, number>>;
  try {
    progress(req.id, { stage: "downloading", value: 0, message: "Fetching the emotion model…" });
    // this model only ships fp32 and int8 weights, so it runs on WASM int8 (83 MB) rather than a 330 MB GPU download
    const { pipe } = await getPipe("text-classification", model, req.id, "the emotion model", false);
    const scored = await classifyAll(pipe, texts, req.id, "Reading emotions in", 16);
    dist = scored.map((s) => Object.fromEntries(s.map(({ label, score }) => [label.toLowerCase(), score])));
  } catch {
    model = "lexicon";
    progress(req.id, { stage: "inferring", value: null, message: "Model unavailable, using a word list instead…" });
    dist = texts.map(lexiconEmotions);
  }
  const sum = (rows: Array<Record<string, number>>) => {
    const acc: Record<string, number> = {};
    let n = 0;
    for (const r of rows) {
      n++;
      for (const k in r) acc[k] = (acc[k] || 0) + r[k];
    }
    let total = 0;
    for (const k in acc) total += acc[k];
    for (const k in acc) acc[k] = total ? round(acc[k] / total) : 0;
    void n;
    return acc;
  };
  const byAuthor: Record<string, Record<string, number>> = {};
  for (const a of req.authors) {
    const rows = dist.filter((_, k) => req.items[k].author === a);
    if (rows.length) byAuthor[a] = sum(rows);
  }
  const result: EmotionResult = { overall: sum(dist), byAuthor, model };
  post({ type: "emotions", id: req.id, result });
}

/* ---------------- topics ---------------- */

async function embedAll(texts: string[], model: string, id: number, allowGPU: boolean): Promise<Float32Array[]> {
  progress(id, { stage: "downloading", value: 0, message: "Fetching the embedding model…" });
  const { pipe, device } = await getPipe("feature-extraction", model, id, "the embedding model", allowGPU);
  const X: Float32Array[] = [];
  const batch = device === "webgpu" ? 64 : 16;
  const t0 = Date.now();
  for (let i = 0; i < texts.length; i += batch) {
    const part = texts.slice(i, i + batch);
    const out = (await pipe(part, { pooling: "mean", normalize: true })) as { data: Float32Array; dims: number[] };
    const dim = out.dims[out.dims.length - 1];
    for (let r = 0; r < part.length; r++) X.push(normalize(Float32Array.from(out.data.subarray(r * dim, (r + 1) * dim))));
    const done = Math.min(texts.length, i + batch);
    const rate = done / Math.max(1, (Date.now() - t0) / 1000);
    progress(id, { stage: "inferring", value: (done / texts.length) * 0.9, message: `Understanding ${done} of ${texts.length} conversation snippets${done < texts.length ? `, ~${Math.ceil((texts.length - done) / rate)} s left` : ""}` });
  }
  return X;
}

async function runTopics(req: Extract<AIRequest, { type: "topics" }>) {
  const chunks = req.chunks;
  if (chunks.length < 12) throw new Error("Not enough messages to find topics (need a few hundred text messages).");
  const model = MODELS.embeddings[0];
  const { webgpu, f16 } = await detectGPU();
  let X: Float32Array[] = [];
  let lastErr: unknown = null;
  for (const allowGPU of webgpu && f16 ? [true, false] : [false]) {
    try {
      X = await embedAll(chunks.map((c) => c.text), model, req.id, allowGPU);
      lastErr = null;
      break;
    } catch (e) {
      lastErr = e;
    }
  }
  if (lastErr) throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
  progress(req.id, { stage: "inferring", value: 0.92, message: "Grouping into topics…" });
  let best: { k: number; assign: Int32Array; centroids: Float32Array[]; score: number } | null = null;
  const maxK = Math.min(8, Math.max(2, Math.floor(chunks.length / 20)));
  for (let k = Math.min(5, maxK); k <= maxK; k++) {
    const r = kmeans(X, k, 7 + k);
    const sc = silhouette(X, r.assign, k);
    if (!best || sc > best.score) best = { k, ...r, score: sc };
  }
  const { k, assign, centroids } = best!;
  const labels = labelClusters(chunks, assign, k);
  const clusters: TopicCluster[] = [];
  for (let c = 0; c < k; c++) {
    const members: number[] = [];
    for (let i = 0; i < assign.length; i++) if (assign[i] === c) members.push(i);
    if (!members.length) continue;
    members.sort((a, b) => dot(X[b], centroids[c]) - dot(X[a], centroids[c]));
    const samples: string[] = [];
    for (const i of members) {
      for (const s of chunks[i].samples) {
        if (samples.length >= 3) break;
        if (s.length <= 120 && !samples.includes(s)) {
          samples.push(s);
          break;
        }
      }
      if (samples.length >= 3) break;
    }
    const months: Record<string, number> = {};
    for (const i of members) months[chunks[i].month] = (months[chunks[i].month] || 0) + 1;
    const kw = labels[c].keywords;
    clusters.push({
      id: c,
      label: kw.length ? kw.slice(0, 3).map((w) => w[0].toUpperCase() + w.slice(1)).join(" · ") : `Topic ${c + 1}`,
      keywords: kw,
      size: members.length,
      share: round(members.length / assign.length),
      sampleMessages: samples,
      months,
    });
  }
  clusters.sort((a, b) => b.size - a.size);
  clusters.forEach((cl, i) => (cl.id = i));
  const result: TopicsResult = { clusters, model };
  post({ type: "topics", id: req.id, result });
}

/* ---------------- router ---------------- */

ctx.onmessage = async (ev: MessageEvent<AIRequest>) => {
  const req = ev.data;
  try {
    if (req.type === "sentiment") await runSentiment(req);
    else if (req.type === "emotions") await runEmotions(req);
    else if (req.type === "topics") await runTopics(req);
  } catch (e) {
    post({ type: "error", id: req.id, message: e instanceof Error ? e.message : String(e) });
  }
};
