import {
  RiBarChartBoxLine,
  RiCalendarLine,
  RiLineChartLine,
  RiReplyLine,
  RiEmotionLine,
  RiPriceTag3Line,
  RiQuestionAnswerLine,
  RiSlideshowLine,
} from "@remixicon/react";

const features = [
  {
    icon: RiBarChartBoxLine,
    title: "Every number that matters",
    body: "Messages, words, media, links, emojis, active days, streaks, longest silence and the busiest day ever.",
  },
  {
    icon: RiCalendarLine,
    title: "Heatmaps",
    body: "A weekday-by-hour grid and a year-long calendar show exactly when your conversations come alive.",
  },
  {
    icon: RiLineChartLine,
    title: "Timelines",
    body: "Monthly and daily activity per person, conversations per month, and how your talk changed over time.",
  },
  {
    icon: RiReplyLine,
    title: "Reply dynamics",
    body: "Median reply times, who starts and who ends conversations, double texts, late-night messages and questions.",
  },
  {
    icon: RiEmotionLine,
    title: "On-device sentiment and emotions",
    body: "Open AI models score the mood month by month, find your happiest stretch and map joy, love, anger and more.",
  },
  {
    icon: RiPriceTag3Line,
    title: "Topics, found by meaning",
    body: "Message embeddings are clustered locally into the themes you keep coming back to, with keywords and examples.",
  },
  {
    icon: RiQuestionAnswerLine,
    title: "Ask your chat",
    body: "A small language model runs in your browser and answers questions about your conversation, with streaming replies.",
  },
  {
    icon: RiSlideshowLine,
    title: "Wrapped and a share card",
    body: "Flip through a story of your chat, then save a share card with the headline stats and no message text.",
  },
];

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="scroll-mt-20 border-t border-white/[0.06] py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <p className="eyebrow">What you get</p>
        <h2 id="features-title" className="mt-2 max-w-2xl text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          A full analytics suite for a single conversation
        </h2>
        <p className="mt-3 max-w-2xl text-zinc-400">
          Works for one-to-one chats and busy groups. Filter by person or date range and every chart updates.
        </p>
        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: Icon, title, body }) => (
            <article key={title} className="card card-pad group transition-colors hover:border-violet-400/25">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-300 ring-1 ring-inset ring-violet-400/20 transition-colors group-hover:bg-violet-500/20">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-semibold text-zinc-100">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
