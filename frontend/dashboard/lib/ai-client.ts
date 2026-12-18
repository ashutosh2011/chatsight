/**
 * Main-thread side of the transformers.js worker. One worker per task kind, so cancelling one
 * task (which terminates its worker) never stops another.
 */
import type { EmotionResult, Progress, SentimentResult, TopicsResult } from "./types";
import type { AIRequest, AIResponse } from "./workers/protocol";

export type AIKind = AIRequest["type"];

type Payload<K extends AIKind> = Omit<Extract<AIRequest, { type: K }>, "id" | "type">;
interface ResultMap { sentiment: SentimentResult; emotions: EmotionResult; topics: TopicsResult }
type Result<K extends AIKind> = ResultMap[K];

function createAIWorker(): Worker {
  return new Worker(new URL("./workers/ai.worker.ts", import.meta.url), { type: "module" });
}

export class AITaskRunner<K extends AIKind> {
  private worker: Worker | null = null;
  private seq = 0;
  private pending: { id: number; resolve: (r: Result<K>) => void; reject: (e: Error) => void; onProgress: (p: Progress) => void } | null = null;

  constructor(private kind: K) {}

  private ensure(): Worker {
    if (this.worker) return this.worker;
    const w = createAIWorker();
    w.onmessage = (ev: MessageEvent<AIResponse>) => {
      const msg = ev.data;
      const p = this.pending;
      if (!p || msg.id !== p.id) return;
      if (msg.type === "progress") p.onProgress(msg.progress);
      else if (msg.type === "error") {
        this.pending = null;
        p.reject(new Error(msg.message));
      } else if (msg.type === this.kind) {
        this.pending = null;
        p.resolve((msg as unknown as { result: Result<K> }).result);
      }
    };
    w.onerror = (ev) => {
      const p = this.pending;
      this.pending = null;
      this.worker?.terminate();
      this.worker = null;
      p?.reject(new Error(ev.message || "The AI worker crashed (out of memory?)"));
    };
    this.worker = w;
    return w;
  }

  run(payload: Payload<K>, onProgress: (p: Progress) => void): Promise<Result<K>> {
    if (this.pending) this.cancel();
    const id = ++this.seq;
    return new Promise<Result<K>>((resolve, reject) => {
      this.pending = { id, resolve: (r) => resolve(r), reject, onProgress };
      this.ensure().postMessage({ ...payload, type: this.kind, id } as unknown as AIRequest);
    });
  }

  /**
   * Stops the running task by terminating its worker (inference can't be interrupted otherwise).
   * The model is re-read from the browser cache next time. With nothing running, the warm worker is kept.
   */
  cancel() {
    const p = this.pending;
    if (!p) return;
    this.pending = null;
    this.worker?.terminate();
    this.worker = null;
    p.reject(new CancelledError());
  }

  dispose() {
    this.cancel();
    this.worker?.terminate();
    this.worker = null;
  }
}

export class CancelledError extends Error {
  constructor() {
    super("Cancelled");
    this.name = "CancelledError";
  }
}
