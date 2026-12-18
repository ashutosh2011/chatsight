import type { Ranked } from "@/lib/types";

const PALETTE = ["#c4b5fd", "#a78bfa", "#fcd34d", "#f59e0b", "#e4e4e7", "#8b5cf6", "#fbbf24", "#d4d4d8"];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Simple, dependency-free word cloud: words sized by log frequency, deterministically shuffled. */
export function WordCloud({ words, limit = 40 }: { words: Ranked[]; limit?: number }) {
  const list = words.slice(0, limit);
  if (!list.length) return <p className="py-6 text-center text-sm text-zinc-500">No words to show.</p>;
  const max = Math.log(list[0].count + 1);
  const min = Math.log(list[list.length - 1].count + 1);
  const ordered = [...list].sort((a, b) => hash(a.label) - hash(b.label));
  return (
    <ul className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 py-2" aria-label="Word cloud of most used words">
      {ordered.map((w) => {
        const t = max === min ? 1 : (Math.log(w.count + 1) - min) / (max - min);
        const size = 12 + t * 26;
        return (
          <li
            key={w.label}
            title={`${w.label}: ${w.count}`}
            className="leading-tight transition-opacity hover:opacity-80"
            style={{
              fontSize: size,
              fontWeight: t > 0.6 ? 650 : t > 0.3 ? 550 : 450,
              color: PALETTE[hash(w.label) % PALETTE.length],
              opacity: 0.55 + t * 0.45,
            }}
          >
            {w.label}
          </li>
        );
      })}
    </ul>
  );
}
