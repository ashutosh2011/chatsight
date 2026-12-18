import { RiArrowRightLine, RiLock2Line } from "@remixicon/react";
import { ButtonLink } from "@/components/ui/button";
import { DemoButton } from "./demo-button";
import { HeroVisual } from "./hero-visual";

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="grid-bg pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_70%)]" />
      <div className="pointer-events-none absolute left-1/2 top-[-20%] h-[560px] w-[900px] -translate-x-1/2 rounded-full bg-violet-600/20 blur-[120px]" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 pb-20 pt-14 sm:px-6 md:pt-20 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pb-28">
        <div className="animate-fade-up">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-zinc-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Free · Private · Open AI models in your browser
          </p>
          <h1 className="mt-5 text-balance text-4xl font-semibold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-6xl">
            The story hiding in your{" "}
            <span className="bg-gradient-to-r from-violet-300 via-fuchsia-300 to-amber-200 bg-clip-text text-transparent">
              WhatsApp chats
            </span>
          </h1>
          <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-zinc-400 sm:text-lg">
            Drop in an exported chat and see who texts first, when you talk, how fast you reply and what you talk about. Then let on-device
            AI read the mood, find the topics and answer your questions.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/analyze" size="lg">
              Analyze a chat
              <RiArrowRightLine className="h-5 w-5" aria-hidden="true" />
            </ButtonLink>
            <DemoButton />
          </div>
          <div className="mt-8 flex max-w-xl items-start gap-3 rounded-2xl border border-emerald-400/15 bg-emerald-400/[0.05] p-4">
            <RiLock2Line className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" aria-hidden="true" />
            <p className="text-sm leading-relaxed text-zinc-300">
              <strong className="font-semibold text-white">Your chat never leaves your device.</strong> Analysis and AI run in your browser.
              No upload, no account, no server.
            </p>
          </div>
        </div>
        <HeroVisual />
      </div>
    </section>
  );
}
