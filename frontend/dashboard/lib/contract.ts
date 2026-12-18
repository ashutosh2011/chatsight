/**
 * Hook + function signatures that lib/hooks.ts and lib/search.ts MUST export.
 * UI imports only from "@/lib/hooks" (and types from "@/lib/types").
 * Types only: no runtime code here.
 */
import type {
  AIInsights, ChatStats, ChatTurn, EmotionResult, LLMModelOption, LLMStatus,
  Message, ParsedChat, Progress, SentimentResult, TopicsResult,
} from "./types";

export interface ChatFilter {
  authors: string[] | null;     // null = everyone
  from: number | null;          // epoch ms
  to: number | null;
}

/** Wraps the whole app (app/(site)/layout or app/layout). Holds the loaded chat in memory only. */
export type ChatProviderComponent = (props: { children: React.ReactNode }) => JSX.Element;

export interface ChatAnalysisApi {
  progress: Progress;
  chat: ParsedChat | null;
  /** stats for the current filter (recomputed in a worker when filter changes) */
  stats: ChatStats | null;
  filter: ChatFilter;
  setFilter(f: Partial<ChatFilter>): void;
  /** accepts WhatsApp .txt or the .zip WhatsApp produces ("Export chat" on iOS/Android) */
  loadFile(file: File): Promise<void>;
  loadText(text: string, title?: string): Promise<void>;
  /** loads /demo-chat.txt, a fictional sample chat */
  loadDemo(): Promise<void>;
  reset(): void;
}
export type UseChatAnalysis = () => ChatAnalysisApi;

export interface SearchApi {
  /** case-insensitive; supports "quoted phrase"; returns newest first, max `limit` */
  search(query: string, opts?: { author?: string | null; limit?: number }): Message[];
  /** monthly counts of messages matching any of the terms, per author: rows like ChatStats.monthly */
  trend(terms: string[]): Array<{ month: string; total: number } & Record<string, number>>;
  /** n messages around index i, for context view */
  context(i: number, radius?: number): Message[];
}
export type UseSearch = () => SearchApi;

export interface AITaskApi<R> {
  result: R | null;
  progress: Progress;
  run(): Promise<void>;
  cancel(): void;
}
/** transformers.js, on-device, WASM/WebGPU. Samples messages so it stays fast on phones. */
export type UseSentiment = () => AITaskApi<SentimentResult>;
export type UseEmotions = () => AITaskApi<EmotionResult>;
/** embeddings + clustering on device */
export type UseTopics = () => AITaskApi<TopicsResult>;

export interface LocalLLMApi {
  status: LLMStatus;
  progress: Progress;
  models: LLMModelOption[];     // small instruct models usable in-browser (WebLLM)
  load(modelId?: string): Promise<void>;
  unload(): Promise<void>;
  insights: AIInsights | null;
  generateInsights(): Promise<void>;
  /** streams the answer through onToken; resolves with the full text. Uses retrieval over the chat. */
  ask(question: string, history: ChatTurn[], onToken: (t: string) => void): Promise<string>;
  stop(): void;
}
export type UseLocalLLM = () => LocalLLMApi;

/** Download helpers */
export type ExportJson = (stats: ChatStats) => void;
