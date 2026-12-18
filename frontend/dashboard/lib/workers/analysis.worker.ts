/**
 * Parses the export and computes stats off the main thread.
 * Keeps the parsed chat so a filter change only recomputes stats.
 */
import { parseChat } from "../parser";
import { computeStats } from "../stats";
import { readExport } from "../zip";
import type { ParsedChat, Progress } from "../types";
import type { AnalysisRequest, AnalysisResponse } from "./protocol";

const ctx = self as unknown as { postMessage(m: unknown): void; onmessage: ((ev: MessageEvent<AnalysisRequest>) => void) | null };

let chat: ParsedChat | null = null;

function post(msg: AnalysisResponse) {
  ctx.postMessage(msg);
}
function progress(id: number, stage: Progress["stage"], value: number | null, message: string) {
  post({ type: "progress", id, progress: { stage, value, message } });
}

ctx.onmessage = (ev: MessageEvent<AnalysisRequest>) => {
  const req = ev.data;
  try {
    if (req.type === "load") {
      progress(req.id, "reading", null, "Reading the export…");
      let text = req.text ?? "";
      let title = req.title;
      if (req.buffer) {
        const r = readExport(req.buffer, req.fileName);
        text = r.text;
        title = title || r.title;
      }
      progress(req.id, "parsing", 0, "Parsing messages…");
      let last = 0;
      chat = parseChat(text, {
        title,
        onProgress: (f) => {
          if (f - last > 0.05) {
            last = f;
            progress(req.id, "parsing", f, "Parsing messages…");
          }
        },
      });
      if (!chat.messages.some((m) => m.author)) {
        post({ type: "error", id: req.id, message: chat.warnings[chat.warnings.length - 1] || "No messages found in this file." });
        chat = null;
        return;
      }
      post({ type: "parsed", id: req.id, chat });
      progress(req.id, "analyzing", null, `Crunching ${chat.messages.length.toLocaleString("en-US")} messages…`);
      const stats = computeStats(chat, req.filter);
      post({ type: "stats", id: req.id, stats });
      progress(req.id, "done", 1, "Done");
    } else if (req.type === "filter") {
      if (!chat) return;
      progress(req.id, "analyzing", null, "Updating…");
      const stats = computeStats(chat, req.filter);
      post({ type: "stats", id: req.id, stats });
      progress(req.id, "done", 1, "Done");
    }
  } catch (e) {
    post({ type: "error", id: req.id, message: e instanceof Error ? e.message : String(e) });
  }
};

export {};
