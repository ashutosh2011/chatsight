import { RiShieldCheckLine, RiCpuLine, RiDeleteBinLine } from "@remixicon/react";

const points = [
  {
    icon: RiShieldCheckLine,
    title: "No upload",
    body: "Your file is read by your browser. There is no backend that receives it, so there is nothing to leak.",
  },
  {
    icon: RiCpuLine,
    title: "AI that runs locally",
    body: "Open models run on your device with WebGPU or WebAssembly. They download once and are cached for next time.",
  },
  {
    icon: RiDeleteBinLine,
    title: "Gone when you close the tab",
    body: "The chat lives in memory only. No account, no database, no copies kept anywhere.",
  },
];

export function PrivacyBand() {
  return (
    <section aria-labelledby="privacy-title" className="py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-white/[0.07] bg-gradient-to-br from-ink-850 to-ink-900 p-6 sm:p-10">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl" />
          <p className="eyebrow text-emerald-300/80">Private by design</p>
          <h2 id="privacy-title" className="mt-2 max-w-2xl text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Your chat never leaves your device
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {points.map(({ icon: Icon, title, body }) => (
              <div key={title} className="flex gap-4">
                <Icon className="mt-0.5 h-6 w-6 shrink-0 text-emerald-300" aria-hidden="true" />
                <div>
                  <h3 className="font-semibold text-zinc-100">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-zinc-400">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
