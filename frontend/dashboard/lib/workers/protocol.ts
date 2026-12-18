/** Message shapes between the main thread and the workers. */
import type { ChatFilter } from "../contract";
import type { ChatStats, EmotionResult, ParsedChat, Progress, SentimentResult, TopicsResult } from "../types";

/* ---------- analysis worker ---------- */
export type AnalysisRequest =
  | { type: "load"; id: number; buffer?: ArrayBuffer; text?: string; fileName?: string; title?: string; filter: ChatFilter }
  | { type: "filter"; id: number; filter: ChatFilter };

export type AnalysisResponse =
  | { type: "progress"; id: number; progress: Progress }
  | { type: "parsed"; id: number; chat: ParsedChat }
  | { type: "stats"; id: number; stats: ChatStats }
  | { type: "error"; id: number; message: string };

/* ---------- AI worker ---------- */
export interface SentimentItem { text: string; author: string; month: string }
export interface TopicChunk { text: string; month: string; samples: string[] }

export type AIRequest =
  | { type: "sentiment"; id: number; items: SentimentItem[]; authors: string[]; months: string[] }
  | { type: "emotions"; id: number; items: SentimentItem[]; authors: string[] }
  | { type: "topics"; id: number; chunks: TopicChunk[] };

export type AIResponse =
  | { type: "progress"; id: number; progress: Progress }
  | { type: "sentiment"; id: number; result: SentimentResult }
  | { type: "emotions"; id: number; result: EmotionResult }
  | { type: "topics"; id: number; result: TopicsResult }
  | { type: "error"; id: number; message: string };
