"use client";
import { useCallback, useRef, useState } from "react";
import { RiUploadCloud2Line, RiErrorWarningLine, RiLock2Line, RiFileTextLine, RiCheckLine, RiLoader4Line } from "@remixicon/react";
import { useChatAnalysis } from "@/lib/hooks";
import type { Progress } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { ExportGuide } from "@/components/landing/export-guide";
import { DemoButton } from "@/components/landing/demo-button";
import { cn } from "@/utils/cn";

const BUSY: Progress["stage"][] = ["reading", "parsing", "analyzing"];
const STEPS: Array<{ stage: Progress["stage"]; label: string }> = [
  { stage: "reading", label: "Reading file" },
  { stage: "parsing", label: "Parsing messages" },
  { stage: "analyzing", label: "Crunching stats" },
];

export function UploadView() {
  const { loadFile, progress, reset } = useChatAnalysis();
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const busy = BUSY.includes(progress.stage);
  const error = localError ?? (progress.stage === "error" ? progress.message : null);

  const handle = useCallback(
    (file: File | undefined | null) => {
      if (!file) return;
      setLocalError(null);
      if (!/\.(txt|zip)$/i.test(file.name)) {
        setLocalError("That doesn't look like a WhatsApp export. Choose the .txt file or the .zip that WhatsApp's Export chat creates.");
        return;
      }
      setFileName(file.name);
      loadFile(file).catch(() => undefined);
    },
    [loadFile],
  );

  return (
    <main className="relative mx-auto max-w-5xl px-4 pb-20 pt-10 sm:px-6 sm:pt-14">
      <div className="pointer-events-none absolute left-1/2 top-0 -z-10 h-80 w-[640px] -translate-x-1/2 rounded-full bg-violet-600/15 blur-[100px]" />
      <h1 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">Analyze a chat</h1>
      <p className="mt-2 max-w-2xl text-zinc-400">
        Drop your exported WhatsApp chat below. It&apos;s read right here in your browser and never uploaded.
      </p>

      <div className="mt-8">
        {busy ? (
          <ProgressPanel progress={progress} fileName={fileName} />
        ) : (
          <div className="animate-fade-up">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                handle(e.dataTransfer.files?.[0]);
              }}
              className={cn(
                "group relative flex flex-col items-center justify-center rounded-3xl border-2 border-dashed px-6 py-14 text-center transition-colors sm:py-20",
                drag ? "border-violet-400 bg-violet-500/10" : "border-white/10 bg-ink-900/60 hover:border-white/20",
              )}
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-200 ring-1 ring-inset ring-violet-400/25">
                <RiUploadCloud2Line className="h-7 w-7" aria-hidden="true" />
              </span>
              <p className="mt-5 text-lg font-medium text-zinc-100">{drag ? "Drop it!" : "Drag your chat export here"}</p>
              <p className="mt-1 text-sm text-zinc-500">.txt or .zip, exported without media</p>
              <div className="mt-6 flex flex-col gap-2 sm:flex-row">
                <Button size="lg" onClick={() => inputRef.current?.click()}>
                  <RiFileTextLine className="h-5 w-5" aria-hidden="true" />
                  Choose file
                </Button>
                <DemoButton label="Try the demo chat" />
              </div>
              <input
                ref={inputRef}
                type="file"
                accept=".txt,.zip,text/plain,application/zip"
                className="sr-only"
                aria-label="Choose a WhatsApp chat export"
                tabIndex={-1}
                onChange={(e) => {
                  handle(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
            {error && (
              <div role="alert" className="mt-4 flex items-start gap-3 rounded-2xl border border-rose-400/20 bg-rose-500/[0.07] p-4">
                <RiErrorWarningLine className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" aria-hidden="true" />
                <div className="text-sm">
                  <p className="font-medium text-rose-100">We couldn&apos;t read that chat</p>
                  <p className="mt-1 text-rose-100/75">{error}</p>
                  <button
                    type="button"
                    className="mt-2 text-rose-200 underline-offset-2 hover:underline"
                    onClick={() => {
                      setLocalError(null);
                      reset();
                    }}
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <p className="mt-4 flex items-center justify-center gap-2 text-xs text-zinc-500">
        <RiLock2Line className="h-4 w-4 text-emerald-300/80" aria-hidden="true" />
        Your chat never leaves your device. Analysis and AI run in your browser.
      </p>

      <section aria-labelledby="howto" className="card card-pad mt-10 sm:p-7">
        <h2 id="howto" className="mb-4 font-semibold text-zinc-100">
          How to export a chat
        </h2>
        <ExportGuide />
      </section>
    </main>
  );
}

function ProgressPanel({ progress, fileName }: { progress: Progress; fileName: string | null }) {
  const current = STEPS.findIndex((s) => s.stage === progress.stage);
  return (
    <div className="card animate-fade-up px-6 py-10 sm:px-10 sm:py-14" aria-live="polite">
      <p className="text-sm text-zinc-500">{fileName ?? "Demo chat"}</p>
      <p className="mt-1 text-xl font-semibold text-zinc-100">{progress.message || "Working…"}</p>
      <ProgressBar value={progress.value} className="mt-6" label="Analysis progress" />
      <ol className="mt-6 grid gap-3 sm:grid-cols-3">
        {STEPS.map((s, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <li
              key={s.stage}
              className={cn("flex items-center gap-2.5 text-sm", active ? "text-zinc-100" : done ? "text-zinc-400" : "text-zinc-600")}
            >
              <span
                className={cn(
                  "flex h-6 w-6 items-center justify-center rounded-full border",
                  done
                    ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                    : active
                      ? "border-violet-400/40 text-violet-200"
                      : "border-white/10",
                )}
              >
                {done ? (
                  <RiCheckLine className="h-3.5 w-3.5" aria-hidden="true" />
                ) : active ? (
                  <RiLoader4Line className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <span className="text-[10px]">{i + 1}</span>
                )}
              </span>
              {s.label}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
