import { RiAddLine } from "@remixicon/react";

const faqs = [
  {
    q: "Is my chat uploaded anywhere?",
    a: "No. The file is read and analyzed entirely inside your browser, including the AI features. There is no server that receives it. The site uses a basic page-visit counter (Google Analytics) that never sees your chat.",
  },
  {
    q: "Which files work?",
    a: "The .txt file or the .zip that WhatsApp's Export chat creates, from both iPhone and Android, with 12- or 24-hour clocks and the common date formats. Export without media; attachments are not needed.",
  },
  {
    q: "Does it work with group chats?",
    a: "Yes. Groups get a sortable leaderboard of everyone, and every chart can be filtered to the people you pick.",
  },
  {
    q: "What AI models does it use?",
    a: "Free, open models. Sentiment, emotions and topic embeddings run with transformers.js; Ask your chat uses a small open instruct model through WebLLM. Each model downloads once from a public model hub and is cached by your browser, so later runs start quickly.",
  },
  {
    q: "Do I need a powerful device?",
    a: "Stats and charts work everywhere. Sentiment, emotions and topics sample messages so they stay quick, even on phones. Ask your chat needs WebGPU: Chrome or Edge on desktop, or a recent Chrome on Android.",
  },
  {
    q: "Is it free?",
    a: "Yes, completely. No account, no limits.",
  },
];

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20 border-t border-white/[0.06] py-20 sm:py-24">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_2fr]">
        <div>
          <p className="eyebrow">FAQ</p>
          <h2 id="faq-title" className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Questions, answered
          </h2>
        </div>
        <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.07] bg-ink-900/60">
          {faqs.map(({ q, a }) => (
            <details key={q} className="group px-5 py-1 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-4 text-left font-medium text-zinc-100">
                {q}
                <RiAddLine
                  className="h-5 w-5 shrink-0 text-zinc-500 transition-transform duration-200 group-open:rotate-45"
                  aria-hidden="true"
                />
              </summary>
              <p className="pb-5 text-sm leading-relaxed text-zinc-400">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
