"use client";
/**
 * The only module the UI imports (plus types). See lib/contract.ts.
 * The chat lives in memory only: nothing is written to localStorage, IndexedDB or any server.
 * (The browser does cache downloaded AI model weights, which contain no chat data.)
 */
import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type {
  AITaskApi, ChatAnalysisApi, ChatFilter, ExportJson, LocalLLMApi, SearchApi,
} from "./contract";
import type {
  AIInsights, ChatStats, ChatTurn, EmotionResult, LLMStatus, ParsedChat, Progress, SentimentResult, TopicsResult,
} from "./types";
import type { AnalysisRequest, AnalysisResponse } from "./workers/protocol";
import { createSearch } from "./search";
import { AITaskRunner, CancelledError } from "./ai-client";
import type { AIKind } from "./ai-client";
import { stratifiedSample, topicChunks } from "./ai-sampling";
import { DEFAULT_LLM, LLM_MODELS, LocalLLM, checkWebGPU, fallbackInsights } from "./llm-client";
import { monthRange } from "./text";

export { formatNumber, formatDuration, formatPercent, formatDate, formatMonth } from "./format";
export { PALETTE } from "./stats";

const IDLE: Progress = { stage: "idle", value: null, message: "" };
const EMPTY_FILTER: ChatFilter = { authors: null, from: null, to: null };

/* ---------------- state shape ---------------- */

interface TaskState<R> {
  result: R | null;
  progress: Progress;
}

interface Store {
  analysis: ChatAnalysisApi;
  sentiment: AITaskApi<SentimentResult>;
  emotions: AITaskApi<EmotionResult>;
  topics: AITaskApi<TopicsResult>;
  llm: LocalLLMApi;
}

const Ctx = createContext<Store | null>(null);

function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("ChatSight hooks must be used inside <ChatProvider>");
  return s;
}

/* ---------------- AI task helper ---------------- */

function useAITask<K extends AIKind, R>(
  kind: K,
  chat: ParsedChat | null,
  makePayload: (chat: ParsedChat) => unknown,
): [AITaskApi<R>, () => void] {
  const [state, setState] = useState<TaskState<R>>({ result: null, progress: IDLE });
  const runner = useRef<AITaskRunner<K> | null>(null);
  const chatRef = useRef(chat);
  chatRef.current = chat;
  const payloadRef = useRef(makePayload);
  payloadRef.current = makePayload;

  const cancel = useCallback(() => {
    runner.current?.cancel();
    setState((s) => ({ ...s, progress: IDLE }));
  }, []);

  const run = useCallback(async () => {
    const c = chatRef.current;
    if (!c) {
      setState((s) => ({ ...s, progress: { stage: "error", value: null, message: "Load a chat first." } }));
      return;
    }
    if (!runner.current) runner.current = new AITaskRunner(kind);
    setState((s) => ({ ...s, progress: { stage: "loading-model", value: null, message: "Starting the on-device model…" } }));
    try {
      const payload = payloadRef.current(c);
      const result = (await runner.current.run(payload as never, (p) => {
        if (chatRef.current === c) setState((s) => ({ ...s, progress: p }));
      })) as unknown as R;
      if (chatRef.current !== c) return;
      setState({ result, progress: { stage: "done", value: 1, message: "Done" } });
    } catch (e) {
      if (e instanceof CancelledError) return;
      setState((s) => ({ ...s, progress: { stage: "error", value: null, message: e instanceof Error ? e.message : String(e) } }));
    }
  }, [kind]);

  const reset = useCallback(() => {
    runner.current?.cancel();
    setState({ result: null, progress: IDLE });
  }, []);

  useEffect(() => () => runner.current?.dispose(), []);

  const api = useMemo<AITaskApi<R>>(() => ({ result: state.result, progress: state.progress, run, cancel }), [state, run, cancel]);
  return [api, reset];
}

/* ---------------- provider ---------------- */

export function ChatProvider({ children }: { children: ReactNode }): JSX.Element {
  const [chat, setChat] = useState<ParsedChat | null>(null);
  const [stats, setStats] = useState<ChatStats | null>(null);
  const [filter, setFilterState] = useState<ChatFilter>(EMPTY_FILTER);
  const [progress, setProgress] = useState<Progress>(IDLE);
  const workerRef = useRef<Worker | null>(null);
  const seq = useRef(0);
  const waiters = useRef(new Map<number, () => void>());
  const filterRef = useRef(filter);
  filterRef.current = filter;
  const loadId = useRef(0);

  const ensureWorker = useCallback((): Worker => {
    if (workerRef.current) return workerRef.current;
    const w = new Worker(new URL("./workers/analysis.worker.ts", import.meta.url), { type: "module" });
    w.onmessage = (ev: MessageEvent<AnalysisResponse>) => {
      const msg = ev.data;
      if (msg.id !== seq.current && msg.type !== "parsed") {
        // stale response from an older request
        if (msg.type === "stats" || msg.type === "error") waiters.current.get(msg.id)?.();
        return;
      }
      if (msg.type === "progress") setProgress(msg.progress);
      else if (msg.type === "parsed") {
        if (msg.id !== loadId.current) return;
        setChat(msg.chat);
      } else if (msg.type === "stats") {
        setStats(msg.stats);
        setProgress({ stage: "done", value: 1, message: "Done" });
        waiters.current.get(msg.id)?.();
      } else if (msg.type === "error") {
        setProgress({ stage: "error", value: null, message: msg.message });
        waiters.current.get(msg.id)?.();
      }
    };
    w.onerror = (ev) => {
      setProgress({ stage: "error", value: null, message: ev.message || "The analysis worker crashed." });
      waiters.current.forEach((f) => f());
      waiters.current.clear();
      workerRef.current?.terminate();
      workerRef.current = null;
    };
    workerRef.current = w;
    return w;
  }, []);

  const send = useCallback(
    (req: Omit<AnalysisRequest, "id"> & { id?: number }, transfer?: Transferable[]): Promise<void> => {
      const id = ++seq.current;
      return new Promise<void>((resolve) => {
        waiters.current.set(id, () => {
          waiters.current.delete(id);
          resolve();
        });
        ensureWorker().postMessage({ ...req, id }, transfer || []);
      });
    },
    [ensureWorker],
  );

  const [sentiment, resetSentiment] = useAITask<"sentiment", SentimentResult>("sentiment", chat, (c) => ({
    items: stratifiedSample(c, 2000),
    authors: c.authors,
    months: c.messages.length ? monthRange(c.messages[0].ts, c.messages[c.messages.length - 1].ts) : [],
  }));
  const [emotions, resetEmotions] = useAITask<"emotions", EmotionResult>("emotions", chat, (c) => ({
    items: stratifiedSample(c, 1500, 7),
    authors: c.authors,
  }));
  const [topics, resetTopics] = useAITask<"topics", TopicsResult>("topics", chat, (c) => ({ chunks: topicChunks(c, 1500) }));

  /* ---- local LLM ---- */
  const llmRef = useRef<LocalLLM | null>(null);
  const [llmStatus, setLlmStatus] = useState<LLMStatus>({ supported: false, loaded: false, modelId: null, reason: "Checking WebGPU…" });
  const [llmProgress, setLlmProgress] = useState<Progress>(IDLE);
  const [insights, setInsights] = useState<AIInsights | null>(null);
  useEffect(() => {
    let alive = true;
    checkWebGPU().then((g) => alive && setLlmStatus((s) => ({ ...s, supported: g.supported, reason: g.reason })));
    return () => {
      alive = false;
    };
  }, []);
  const getLLM = () => (llmRef.current ||= new LocalLLM());
  const chatRef = useRef(chat);
  chatRef.current = chat;
  const statsRef = useRef(stats);
  statsRef.current = stats;

  const resetAll = useCallback(() => {
    resetSentiment();
    resetEmotions();
    resetTopics();
    setInsights(null);
  }, [resetSentiment, resetEmotions, resetTopics]);

  const startLoad = useCallback(
    async (req: Omit<Extract<AnalysisRequest, { type: "load" }>, "id" | "filter">, transfer?: Transferable[]) => {
      resetAll();
      setStats(null);
      setChat(null);
      setFilterState(EMPTY_FILTER);
      setProgress({ stage: "reading", value: null, message: "Reading the export…" });
      loadId.current = seq.current + 1;
      await send({ ...req, filter: EMPTY_FILTER }, transfer);
    },
    [send, resetAll],
  );

  const loadFile = useCallback(
    async (file: File) => {
      setProgress({ stage: "reading", value: null, message: `Reading ${file.name}…` });
      let buffer: ArrayBuffer;
      try {
        buffer = await file.arrayBuffer();
      } catch (e) {
        setProgress({ stage: "error", value: null, message: "Could not read the file: " + (e instanceof Error ? e.message : String(e)) });
        return;
      }
      await startLoad({ type: "load", buffer, fileName: file.name }, [buffer]);
    },
    [startLoad],
  );

  const loadText = useCallback((text: string, title?: string) => startLoad({ type: "load", text, title }), [startLoad]);

  const loadDemo = useCallback(async () => {
    setProgress({ stage: "reading", value: null, message: "Fetching the demo chat…" });
    try {
      const res = await fetch("/demo-chat.txt");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      await startLoad({ type: "load", text, title: "Demo chat: Riya & Arjun" });
    } catch (e) {
      setProgress({ stage: "error", value: null, message: "Could not load the demo chat: " + (e instanceof Error ? e.message : String(e)) });
    }
  }, [startLoad]);

  const setFilter = useCallback(
    (f: Partial<ChatFilter>) => {
      const next = { ...filterRef.current, ...f };
      if (next.authors && next.authors.length === 0) next.authors = null;
      filterRef.current = next;
      setFilterState(next);
      if (chatRef.current) void send({ type: "filter", filter: next });
    },
    [send],
  );

  const reset = useCallback(() => {
    resetAll();
    seq.current++;
    workerRef.current?.terminate();
    workerRef.current = null;
    waiters.current.forEach((f) => f());
    waiters.current.clear();
    setChat(null);
    setStats(null);
    setFilterState(EMPTY_FILTER);
    setProgress(IDLE);
  }, [resetAll]);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      workerRef.current = null;
      void llmRef.current?.unload();
    },
    [],
  );

  const analysis = useMemo<ChatAnalysisApi>(
    () => ({ progress, chat, stats, filter, setFilter, loadFile, loadText, loadDemo, reset }),
    [progress, chat, stats, filter, setFilter, loadFile, loadText, loadDemo, reset],
  );

  const llmLoad = useCallback(async (modelId?: string) => {
    const g = await checkWebGPU();
    if (!g.supported) {
      setLlmStatus({ supported: false, reason: g.reason, loaded: false, modelId: null });
      setLlmProgress({ stage: "error", value: null, message: g.reason || "WebGPU is not available" });
      return;
    }
    try {
      // status.modelId is the option id from `models` (a q4f32 twin may run on GPUs without shader-f16)
      const wanted = modelId || DEFAULT_LLM;
      await getLLM().load(wanted, setLlmProgress);
      setLlmStatus({ supported: true, loaded: true, modelId: wanted });
    } catch (e) {
      setLlmStatus((s) => ({ ...s, loaded: false, modelId: null }));
      setLlmProgress({ stage: "error", value: null, message: "Could not load the model: " + (e instanceof Error ? e.message : String(e)) });
    }
  }, []);

  const llmUnload = useCallback(async () => {
    await llmRef.current?.unload();
    setLlmStatus((s) => ({ ...s, loaded: false, modelId: null }));
    setLlmProgress(IDLE);
  }, []);

  const generateInsights = useCallback(async () => {
    const c = chatRef.current;
    const s = statsRef.current;
    if (!c || !s) return;
    const llm = llmRef.current;
    if (!llm || !llm.loaded) {
      // without a model we still give a useful, numbers-only recap
      setInsights(fallbackInsights(s));
      setLlmProgress({ stage: "done", value: 1, message: "Load a model for an AI-written story; this recap comes from the numbers." });
      return;
    }
    try {
      const r = await llm.generateInsights(c, s, setLlmProgress);
      if (chatRef.current === c) setInsights(r);
    } catch (e) {
      setInsights(fallbackInsights(s));
      setLlmProgress({ stage: "error", value: null, message: e instanceof Error ? e.message : String(e) });
    }
  }, []);

  const ask = useCallback(async (question: string, history: ChatTurn[], onToken: (t: string) => void) => {
    const c = chatRef.current;
    const llm = llmRef.current;
    if (!c) return "Load a chat first.";
    if (!llm || !llm.loaded) return "Load a model first.";
    setLlmProgress({ stage: "inferring", value: null, message: "Thinking…" });
    try {
      const out = await llm.ask(c, statsRef.current, question, history, onToken);
      setLlmProgress({ stage: "done", value: 1, message: "Done" });
      return out;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setLlmProgress({ stage: "error", value: null, message: msg });
      return "Sorry, something went wrong: " + msg;
    }
  }, []);

  const stop = useCallback(() => llmRef.current?.stop(), []);

  const llm = useMemo<LocalLLMApi>(
    () => ({ status: llmStatus, progress: llmProgress, models: LLM_MODELS, load: llmLoad, unload: llmUnload, insights, generateInsights, ask, stop }),
    [llmStatus, llmProgress, llmLoad, llmUnload, insights, generateInsights, ask, stop],
  );

  const store = useMemo<Store>(() => ({ analysis, sentiment, emotions, topics, llm }), [analysis, sentiment, emotions, topics, llm]);
  return createElement(Ctx.Provider, { value: store }, children);
}

/* ---------------- hooks ---------------- */

export function useChatAnalysis(): ChatAnalysisApi {
  return useStore().analysis;
}

export function useSearch(): SearchApi {
  const { chat } = useStore().analysis;
  return useMemo(() => createSearch(chat), [chat]);
}

export function useSentiment(): AITaskApi<SentimentResult> {
  return useStore().sentiment;
}
export function useEmotions(): AITaskApi<EmotionResult> {
  return useStore().emotions;
}
export function useTopics(): AITaskApi<TopicsResult> {
  return useStore().topics;
}
export function useLocalLLM(): LocalLLMApi {
  return useStore().llm;
}

/** downloads the stats (no message text beyond longest-message snippets) as JSON */
export const exportJson: ExportJson = (stats: ChatStats) => {
  const blob = new Blob([JSON.stringify(stats, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `chatsight-stats-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
