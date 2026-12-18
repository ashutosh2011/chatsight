/** Decorative product preview built from deterministic fake numbers (no real chat data). */
function rand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const r = rand(42);
const heat = Array.from({ length: 7 }, (_, d) =>
  Array.from({ length: 24 }, (_, h) => {
    const evening = Math.exp(-((h - 21) ** 2) / 10);
    const lunch = 0.5 * Math.exp(-((h - 13) ** 2) / 4);
    const night = h < 6 ? 0.05 : 0;
    const weekend = d >= 5 ? 1.25 : 1;
    return Math.min(1, (evening + lunch + night) * weekend * (0.6 + r() * 0.5));
  }),
);
const spark = Array.from({ length: 24 }, (_, i) => 30 + 20 * Math.sin(i / 3) + r() * 25 + i * 1.5);

export function HeroVisual() {
  const max = Math.max(...spark);
  const pts = spark.map((v, i) => `${(i / (spark.length - 1)) * 100},${40 - (v / max) * 36}`).join(" ");
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-xl select-none">
      <div className="absolute -inset-8 -z-10 rounded-[40px] bg-gradient-to-tr from-violet-600/20 via-fuchsia-500/10 to-amber-400/10 blur-3xl" />
      <div className="card overflow-hidden p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="eyebrow">Riya &amp; Arjun</p>
            <p className="mt-1 text-2xl font-semibold tabular text-white">12,480 messages</p>
          </div>
          <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
            On device
          </span>
        </div>

        <div className="mt-4">
          <div className="flex h-2.5 overflow-hidden rounded-full">
            <div className="bg-violet-500" style={{ width: "54%" }} />
            <div className="bg-amber-500" style={{ width: "46%" }} />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-zinc-400">
            <span>Riya 54%</span>
            <span>Arjun 46%</span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2">
          {[
            ["Reply time", "3m"],
            ["Streak", "41d"],
            ["Mood", "+0.42"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5">
              <p className="text-[10px] text-zinc-500">{k}</p>
              <p className="mt-0.5 text-base font-semibold tabular text-zinc-100">{v}</p>
            </div>
          ))}
        </div>

        <div className="mt-5">
          <p className="mb-2 text-[11px] text-zinc-500">When you talk</p>
          <div className="grid gap-[3px]" style={{ gridTemplateColumns: "repeat(24, minmax(0, 1fr))" }}>
            {heat.flatMap((row, d) =>
              row.map((v, h) => (
                <div
                  key={`${d}-${h}`}
                  className="aspect-square rounded-[3px]"
                  style={{ background: `rgba(139, 92, 246, ${0.06 + v * 0.9})` }}
                />
              )),
            )}
          </div>
        </div>

        <div className="mt-5">
          <p className="mb-1 text-[11px] text-zinc-500">Messages per month</p>
          <svg viewBox="0 0 100 42" preserveAspectRatio="none" className="h-14 w-full">
            <defs>
              <linearGradient id="hv-a" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#f59e0b" stopOpacity="0.35" />
                <stop offset="1" stopColor="#f59e0b" stopOpacity="0" />
              </linearGradient>
            </defs>
            <polygon points={`0,42 ${pts} 100,42`} fill="url(#hv-a)" />
            <polyline points={pts} fill="none" stroke="#f59e0b" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
      </div>

      <div className="card absolute -bottom-6 -left-3 hidden w-56 p-3 sm:block md:-left-10">
        <p className="text-[11px] text-zinc-500">AI vibe</p>
        <p className="mt-0.5 text-sm font-medium text-zinc-100">Chai-fuelled, chaotic, sweet</p>
      </div>
      <div className="card absolute -right-3 -top-5 hidden p-3 sm:block md:-right-8">
        <p className="text-[11px] text-zinc-500">Night owl 🦉</p>
        <p className="mt-0.5 text-sm font-medium text-amber-300">Arjun</p>
      </div>
    </div>
  );
}
