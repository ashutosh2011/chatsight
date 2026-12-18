"use client";
import type { RemixiconComponentType } from "@remixicon/react";
import { RiPlayFill, RiStopCircleLine, RiRefreshLine, RiErrorWarningLine } from "@remixicon/react";
import type { AITaskApi } from "@/lib/contract";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { cn } from "@/utils/cn";

const RUNNING = ["downloading", "loading-model", "inferring", "analyzing", "reading", "parsing"];

export function isRunning<R>(task: AITaskApi<R>) {
  return RUNNING.includes(task.progress.stage);
}

export function AITaskCard<R>({
  task,
  title,
  icon: Icon,
  description,
  runLabel,
  className,
  children,
  empty,
}: {
  task: AITaskApi<R>;
  title: string;
  icon: RemixiconComponentType;
  description: string;
  runLabel: string;
  className?: string;
  children: (r: R) => React.ReactNode;
  empty?: React.ReactNode;
}) {
  const running = isRunning(task);
  const error = task.progress.stage === "error";
  return (
    <article className={cn("card card-pad flex flex-col", className)} aria-busy={running}>
      <header className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-200 ring-1 ring-inset ring-violet-400/20">
          <Icon className="h-5 w-5" aria-hidden={true} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-zinc-100">{title}</h3>
          <p className="mt-0.5 text-sm leading-relaxed text-zinc-400">{description}</p>
        </div>
      </header>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {running ? (
          <Button variant="secondary" size="sm" onClick={task.cancel}>
            <RiStopCircleLine className="h-4 w-4" aria-hidden="true" /> Cancel
          </Button>
        ) : (
          <Button size="sm" variant={task.result ? "secondary" : "primary"} onClick={() => task.run().catch(() => undefined)}>
            {task.result ? <RiRefreshLine className="h-4 w-4" aria-hidden="true" /> : <RiPlayFill className="h-4 w-4" aria-hidden="true" />}
            {task.result ? "Run again" : runLabel}
          </Button>
        )}
      </div>

      {running && (
        <div className="mt-4" aria-live="polite">
          <ProgressBar value={task.progress.value} label={`${title} progress`} />
          <p className="mt-2 text-xs text-zinc-400">
            {task.progress.message}
            {task.progress.value != null && <span className="tabular text-zinc-500"> · {Math.round(task.progress.value * 100)}%</span>}
          </p>
        </div>
      )}
      {error && (
        <p
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl border border-rose-400/20 bg-rose-500/[0.07] p-3 text-xs text-rose-100/90"
        >
          <RiErrorWarningLine className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {task.progress.message || "Something went wrong. Try again."}
        </p>
      )}

      <div className="mt-5 flex-1">{task.result ? children(task.result) : !running && !error ? empty : null}</div>
    </article>
  );
}
