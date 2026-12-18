/**
 * ChatSight shared data contract.
 *
 * OWNERSHIP
 *  - Functionality (lib/**, workers, next.config.mjs) produces these shapes.
 *  - UI (app/**, components/**) consumes them, only through the hooks in lib/hooks.ts.
 * Changing a field here is a contract change: both sides must agree.
 *
 * Everything runs in the browser. Chat text never leaves the device.
 */

export type MessageKind =
  | "text"
  | "media"      // image/video/audio/sticker/gif/document omitted, or attached file name
  | "deleted"    // "This message was deleted" / "You deleted this message"
  | "system";    // group events, encryption notice, "X added Y", calls, etc.

export type MediaType = "image" | "video" | "audio" | "sticker" | "gif" | "document" | "contact" | "location" | "poll" | "other";

export interface Message {
  /** index in chronological order */
  i: number;
  /** epoch ms, local time of the export interpreted as local */
  ts: number;
  /** display name or phone number; null for system lines */
  author: string | null;
  text: string;
  kind: MessageKind;
  media?: MediaType;
  edited?: boolean;
}

export interface ParsedChat {
  messages: Message[];
  authors: string[];            // sorted by message count desc
  isGroup: boolean;             // > 2 authors
  /** detected format, for debugging/UI hints */
  format: { platform: "android" | "ios" | "unknown"; dateOrder: "DMY" | "MDY" | "YMD"; hour12: boolean };
  title?: string;               // from zip/txt filename, e.g. "WhatsApp Chat with Riya"
  warnings: string[];           // e.g. "3 lines could not be parsed"
}

export interface Ranked { label: string; count: number }

export interface AuthorStats {
  author: string;
  color: string;                // stable hex color assigned to this author (UI should use it)
  messages: number;
  share: number;                // 0..1 of all non-system messages
  words: number;
  chars: number;
  avgWordsPerMessage: number;
  longestMessage: { text: string; words: number; ts: number } | null;
  media: Partial<Record<MediaType, number>>;
  mediaTotal: number;
  deleted: number;
  edited: number;
  links: number;
  emojis: number;
  questions: number;            // messages ending with or containing "?"
  laughs: number;               // haha / lol / 😂 / 🤣 / hehe / lmao ...
  topWords: Ranked[];           // stop-words removed (English + common Hinglish), top 30
  topEmojis: Ranked[];          // top 15
  topDomains: Ranked[];         // top 10
  vocabularySize: number;       // unique words
  /** median minutes to reply when the previous message was by someone else (within a conversation) */
  medianReplyMinutes: number | null;
  conversationsStarted: number;
  conversationsEnded: number;   // sent the last message before a long gap
  doubleTexts: number;          // sent again after no reply for >= 10 min
  lateNight: number;            // messages between 00:00 and 04:59
  firstMessageTs: number;
  lastMessageTs: number;
}

export interface Conversation { start: number; end: number; messages: number; starter: string }

export interface ChatStats {
  totals: {
    messages: number;           // non-system
    words: number;
    media: number;
    links: number;
    emojis: number;
    deleted: number;
    days: number;               // calendar span in days, inclusive
    activeDays: number;         // days with >= 1 message
    conversations: number;
  };
  range: { start: number; end: number };
  authors: AuthorStats[];       // same order as ParsedChat.authors
  /** 7 x 24 counts, [weekday 0=Mon..6=Sun][hour 0..23] */
  heatmap: number[][];
  /** per-author 7 x 24 */
  heatmapByAuthor: Record<string, number[][]>;
  hourly: Array<{ hour: number } & Record<string, number>>;     // keys = author names
  weekday: Array<{ day: string } & Record<string, number>>;     // "Mon".."Sun"
  /** one row per calendar day that has messages, "YYYY-MM-DD" */
  daily: Array<{ date: string; total: number } & Record<string, number>>;
  /** one row per month "YYYY-MM", with every month in range present (zeros allowed) */
  monthly: Array<{ month: string; total: number } & Record<string, number>>;
  /** calendar heatmap: date -> count */
  calendar: Record<string, number>;
  streaks: { longest: { days: number; start: string; end: string }; current: number };
  busiestDay: { date: string; count: number } | null;
  quietestGap: { from: number; to: number; days: number } | null; // longest silence
  longestConversation: Conversation | null;
  conversationsPerMonth: Array<{ month: string; count: number }>;
  topWords: Ranked[];
  topEmojis: Ranked[];
  topDomains: Ranked[];
  topPhrases: Ranked[];         // frequent 2-3 word phrases
  /** words that characterise each month vs the rest (TF-IDF), for a topic timeline without AI */
  monthlyKeywords: Array<{ month: string; words: string[] }>;
  /** short, ready-to-show highlight lines, e.g. "Riya replies 3x faster than Arjun" */
  highlights: Highlight[];
  firstMessage: Message | null;
}

export interface Highlight {
  id: string;
  icon: string;                 // a single emoji
  title: string;                // "Night owl"
  value: string;                // "Arjun"
  detail: string;               // "41% of his messages are sent after midnight"
}

/** Progress for any long-running step (parse, stats, model download, inference) */
export interface Progress {
  stage: "idle" | "reading" | "parsing" | "analyzing" | "downloading" | "loading-model" | "inferring" | "done" | "error";
  /** 0..1, or null if indeterminate */
  value: number | null;
  message: string;
}

/* ---------------- On-device AI ---------------- */

export interface SentimentPoint { month: string; score: number; positive: number; negative: number; neutral: number; sampled: number }

export interface SentimentResult {
  /** -1..1 average per month, all authors */
  overall: SentimentPoint[];
  /** per author per month */
  byAuthor: Record<string, SentimentPoint[]>;
  /** average score per author over the whole chat */
  authorAverage: Record<string, number>;
  happiestMonth: string | null;
  toughestMonth: string | null;
  model: string;                // model id actually used
  sampled: number;              // messages scored
}

export interface EmotionResult {
  /** label -> share 0..1, e.g. joy, love, anger, sadness, fear, surprise */
  overall: Record<string, number>;
  byAuthor: Record<string, Record<string, number>>;
  model: string;
}

export interface TopicCluster { id: number; label: string; keywords: string[]; size: number; share: number; sampleMessages: string[]; months: Record<string, number> }

export interface TopicsResult { clusters: TopicCluster[]; model: string }

export interface LLMStatus {
  supported: boolean;           // WebGPU available
  reason?: string;              // why not, if unsupported
  loaded: boolean;
  modelId: string | null;
}

export interface LLMModelOption { id: string; label: string; sizeMB: number; note: string }

export interface AIInsights {
  summary: string;              // 1 paragraph story of the chat
  vibe: string;                 // 3-6 words
  memorableMoments: Array<{ date: string; title: string; detail: string }>;
  personas: Record<string, string>;  // author -> one-line playful persona
}

export interface ChatTurn { role: "user" | "assistant"; content: string }
