"use client";
import { Component, type ReactNode } from "react";
import { RiErrorWarningLine } from "@remixicon/react";

export class SectionErrorBoundary extends Component<{ children: ReactNode; name: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error(`[ChatSight] ${this.props.name} failed to render`, error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="card card-pad flex items-start gap-3 border-rose-400/20">
        <RiErrorWarningLine className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" aria-hidden="true" />
        <div>
          <p className="font-medium text-zinc-100">The {this.props.name} section hit a snag</p>
          <p className="mt-1 text-sm text-zinc-400">
            The rest of your dashboard still works. Try changing the filters or reloading the chat.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            className="mt-3 rounded-lg bg-white/[0.08] px-3 py-1.5 text-xs font-medium text-zinc-100 hover:bg-white/[0.12]"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }
}
