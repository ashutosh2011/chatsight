"use client";
import { useEffect, useRef, useState } from "react";
import {
  RiRobot2Line,
  RiSendPlane2Fill,
  RiStopCircleLine,
  RiSparkling2Line,
  RiComputerLine,
  RiLoader4Line,
  RiCheckLine,
} from "@remixicon/react";
import type { AIInsights, ChatStats, ChatTurn } from "@/lib/types";
import { useLocalLLM } from "@/lib/hooks";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { cn } from "@/utils/cn";
import { dayLabel } from "@/components/charts/utils";

const SUGGESTIONS = [
  "What do we talk about the most?",
  "What plans have we made together?",
  "Who usually apologises first?",
  "Summarise the last month of this chat",
  "What are our inside jokes?",
  "When did we have a disagreement?",
];

type LLM = ReturnType<typeof useLocalLLM>;

export function AskChat({ stats, onInsights }: { stats: ChatStats; onInsights?: (i: AIInsights | null) => void }) {
  const llm = useLocalLLM();
  const checking = !llm.status.supported && !!llm.status.reason?.startsWith("Checking");
  useEffect(() => {
    onInsights?.(llm.insights);
  }, [llm.insights, onInsights]);

  return (
    <article className="card card-pad lg:col-span-3" aria-labelledby="ask-title">
      <header className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/10 text-amber-200 ring-1 ring-inset ring-amber-400/20">
          <RiRobot2Line className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 id="ask-title" className="font-semibold text-zinc-100">
            Ask your chat
          </h3>
          <p className="mt-0.5 text-sm leading-relaxed text-zinc-400">
            A small open language model runs on your GPU. It reads the most relevant messages for each question and answers locally.
          </p>
        </div>
        {llm.status.loaded && (
          <span className="hidden shrink-0 items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[11px] text-emerald-200 sm:inline-flex">
            <RiCheckLine className="h-3.5 w-3.5" aria-hidden="true" />{" "}
            {llm.models.find((m) => llm.status.modelId?.startsWith(m.id.replace(/-q4f(16|32)_1-MLC$/, "")))?.label ?? "Model ready"}
          </span>
        )}
      </header>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Story llm={llm} stats={stats} />
        {checking ? (
          <div className="skeleton min-h-[12rem]" aria-label="Checking for WebGPU support" />
        ) : !llm.status.supported ? (
          <Unsupported reason={llm.status.reason} />
        ) : !llm.status.loaded ? (
          <ModelPicker llm={llm} />
        ) : (
          <ChatBox llm={llm} />
        )}
      </div>
    </article>
  );
}

function Unsupported({ reason }: { reason?: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
      <RiComputerLine className="mt-0.5 h-5 w-5 shrink-0 text-zinc-400" aria-hidden="true" />
      <div className="text-sm">
        <p className="font-medium text-zinc-100">This one needs WebGPU</p>
        <p className="mt-1 leading-relaxed text-zinc-400">
          Open ChatSight in Chrome or Edge on a laptop or desktop, or a recent Chrome on Android, to chat with your conversation. Everything
          else on this page works here.
        </p>
        {reason && <p className="mt-2 text-xs text-zinc-500">Details: {reason}</p>}
      </div>
    </div>
  );
}

function ModelPicker({ llm }: { llm: LLM }) {
  const [choice, setChoice] = useState(llm.models[0]?.id ?? "");
  const loading = llm.progress.stage === "downloading" || llm.progress.stage === "loading-model";
  return (
    <div>
      <fieldset disabled={loading}>
        <legend className="mb-2 text-xs text-zinc-500">Choose a model. It downloads once and is cached for next time.</legend>
        <div className="grid gap-2 md:grid-cols-3">
          {llm.models.map((m) => (
            <label
              key={m.id}
              className={cn(
                "relative cursor-pointer rounded-2xl border p-3.5 transition-colors",
                choice === m.id ? "border-violet-400/50 bg-violet-500/[0.08]" : "border-white/[0.08] hover:border-white/20",
              )}
            >
              <input type="radio" name="llm" value={m.id} checked={choice === m.id} onChange={() => setChoice(m.id)} className="sr-only" />
              <span className="flex items-center justify-between gap-2">
                <span className="font-medium text-zinc-100">{m.label}</span>
                {choice === m.id && <RiCheckLine className="h-4 w-4 text-violet-300" aria-hidden="true" />}
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-zinc-400">{m.note}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button onClick={() => llm.load(choice).catch(() => undefined)} disabled={loading || !choice}>
          {loading ? (
            <RiLoader4Line className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <RiSparkling2Line className="h-4 w-4" aria-hidden="true" />
          )}
          {loading ? "Loading…" : "Load model"}
        </Button>
        {loading && (
          <Button variant="ghost" size="sm" onClick={() => llm.unload().catch(() => undefined)}>
            Cancel
          </Button>
        )}
      </div>
      {(loading || llm.progress.stage === "error") && (
        <div className="mt-4" aria-live="polite">
          {loading && <ProgressBar value={llm.progress.value} label="Model download progress" />}
          <p className={cn("mt-2 line-clamp-2 text-xs", llm.progress.stage === "error" ? "text-rose-300" : "text-zinc-400")}>
            {llm.progress.message}
            {loading && llm.progress.value != null && (
              <span className="tabular text-zinc-500"> · {Math.round(llm.progress.value * 100)}%</span>
            )}
          </p>
        </div>
      )}
    </div>
  );
}

function Story({ llm, stats }: { llm: LLM; stats: ChatStats }) {
  const [busy, setBusy] = useState(false);
  const ins = llm.insights;
  const colorOf = (a: string) => stats.authors.find((x) => x.author === a)?.color ?? "#a1a1aa";
  const run = async () => {
    setBusy(true);
    try {
      await llm.generateInsights();
    } catch {
      /* surfaced via progress */
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium text-zinc-100">Chat story</p>
        <Button size="sm" variant={ins ? "ghost" : "primary"} onClick={run} disabled={busy}>
          {busy ? (
            <RiLoader4Line className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <RiSparkling2Line className="h-4 w-4" aria-hidden="true" />
          )}
          {busy ? "Writing…" : ins ? "Regenerate" : llm.status.loaded ? "Generate AI story" : "Quick recap"}
        </Button>
      </div>
      {!ins && !busy && (
        <p className="mt-3 text-sm leading-relaxed text-zinc-500">
          A summary, the vibe in a few words, memorable moments and a persona for each person.{" "}
          {llm.status.loaded
            ? "Written by the model you loaded."
            : "Load a model for an AI-written story, or get a quick recap built from the numbers now."}
        </p>
      )}
      {busy && !ins && (
        <div className="mt-4 space-y-2" aria-hidden="true">
          <div className="skeleton h-4 w-3/4" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-5/6" />
        </div>
      )}
      {ins && (
        <div className="mt-4 space-y-5">
          <div>
            <p className="eyebrow">Vibe</p>
            <p className="mt-1 bg-gradient-to-r from-violet-200 to-amber-200 bg-clip-text text-xl font-semibold text-transparent">
              {ins.vibe}
            </p>
          </div>
          <p className="text-sm leading-relaxed text-zinc-300">{ins.summary}</p>
          {Object.keys(ins.personas).length > 0 && (
            <div>
              <p className="eyebrow mb-2">Personas</p>
              <ul className="space-y-2">
                {Object.entries(ins.personas).map(([a, p]) => (
                  <li key={a} className="flex gap-2 text-sm">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: colorOf(a) }} aria-hidden="true" />
                    <span>
                      <span className="font-medium text-zinc-100">{a}</span> <span className="text-zinc-400">{p}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {ins.memorableMoments.length > 0 && (
            <div>
              <p className="eyebrow mb-2">Memorable moments</p>
              <ol className="space-y-3 border-l border-white/[0.08] pl-4">
                {ins.memorableMoments.map((m, i) => (
                  <li key={i} className="relative">
                    <span className="absolute -left-[20.5px] top-1.5 h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
                    <p className="text-[11px] tabular text-zinc-500">{/^\d{4}-\d{2}-\d{2}$/.test(m.date) ? dayLabel(m.date) : m.date}</p>
                    <p className="text-sm font-medium text-zinc-100">{m.title}</p>
                    <p className="text-sm text-zinc-400">{m.detail}</p>
                  </li>
                ))}
              </ol>
            </div>
          )}
          <p className="text-[11px] text-zinc-500">
            {llm.status.loaded
              ? "Written by a small local model. It can get details wrong."
              : "Built from your stats. Load a model above for an AI-written version."}
          </p>
        </div>
      )}
    </div>
  );
}

function ChatBox({ llm }: { llm: LLM }) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [turns]);

  const ask = async (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    const history = turns;
    setTurns([...history, { role: "user", content: question }, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    try {
      const full = await llm.ask(question, history, (t) =>
        setTurns((ts) => {
          const copy = ts.slice();
          const last = copy[copy.length - 1];
          copy[copy.length - 1] = { ...last, content: last.content + t };
          return copy;
        }),
      );
      setTurns((ts) => {
        const copy = ts.slice();
        const last = copy[copy.length - 1];
        if (full && full.length >= last.content.length) copy[copy.length - 1] = { ...last, content: full };
        return copy;
      });
    } catch (e) {
      setTurns((ts) => {
        const copy = ts.slice();
        const last = copy[copy.length - 1];
        copy[copy.length - 1] = {
          ...last,
          content: last.content || `Sorry, that failed: ${e instanceof Error ? e.message : "unknown error"}`,
        };
        return copy;
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-[26rem] flex-col rounded-2xl border border-white/[0.06] bg-white/[0.02]">
      <ol
        ref={listRef}
        className="scroll-thin flex-1 space-y-3 overflow-y-auto p-4"
        aria-live="polite"
        aria-label="Conversation with the AI"
      >
        {turns.length === 0 && (
          <li className="text-sm text-zinc-500">
            <p className="mb-3">Try one of these:</p>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => ask(s)}
                  className="rounded-full border border-white/10 px-3 py-1.5 text-left text-xs text-zinc-300 transition-colors hover:border-violet-400/40 hover:text-white"
                >
                  {s}
                </button>
              ))}
            </div>
          </li>
        )}
        {turns.map((t, i) => (
          <li key={i} className={cn("flex", t.role === "user" ? "justify-end" : "justify-start")}>
            <div
              className={cn(
                "max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
                t.role === "user" ? "rounded-br-md bg-violet-500/90 text-white" : "rounded-bl-md bg-white/[0.06] text-zinc-200",
              )}
            >
              {t.content || (busy && i === turns.length - 1 ? <TypingDots /> : "")}
            </div>
          </li>
        ))}
      </ol>
      <form
        className="flex items-end gap-2 border-t border-white/[0.06] p-3"
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
      >
        <label className="flex-1">
          <span className="sr-only">Ask a question about this chat</span>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                ask(input);
              }
            }}
            rows={1}
            placeholder="Ask anything about this chat…"
            className="max-h-32 min-h-[40px] w-full resize-none rounded-xl border border-white/10 bg-ink-850 px-3 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-400/50"
          />
        </label>
        {busy ? (
          <Button type="button" variant="secondary" onClick={llm.stop} aria-label="Stop generating">
            <RiStopCircleLine className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Stop</span>
          </Button>
        ) : (
          <Button type="submit" disabled={!input.trim()} aria-label="Send question">
            <RiSendPlane2Fill className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </form>
      {turns.length > 0 && !busy && (
        <button
          type="button"
          onClick={() => setTurns([])}
          className="mb-2 self-center rounded px-2 text-[11px] text-zinc-500 hover:text-zinc-300"
        >
          Clear conversation
        </button>
      )}
    </div>
  );
}

function TypingDots() {
  return (
    <span className="inline-flex gap-1 py-1" aria-label="Thinking">
      {[0, 1, 2].map((i) => (
        <span key={i} className="h-1.5 w-1.5 animate-pulse-soft rounded-full bg-zinc-400" style={{ animationDelay: `${i * 160}ms` }} />
      ))}
    </span>
  );
}
