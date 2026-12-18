/**
 * Tiny English + Hinglish + emoji lexicon. Used only when a transformers.js model can't be loaded
 * (offline, blocked CDN, very old browser), so sentiment/emotion cards still show something sensible.
 */
import { extractEmojis, tokenize } from "./text";

const L: Record<string, string> = {};
function add(emotion: string, words: string) {
  for (const w of words.split(/\s+/)) if (w) L[w] = emotion;
}
add("joy", "happy glad great awesome amazing nice yay yayy woohoo fun excited exciting best cool lovely wonderful fantastic perfect congrats congratulations party celebrate enjoy enjoyed enjoying wow superb mast badhiya badiya maza mazaa mazza khush khushi zabardast shandaar 😄 😃 😁 😊 🙂 🥳 🎉 🎊 😂 🤣 😆 👍 🙌 ✨ 🔥 😎");
add("love", "love loved loving miss missed missing cute sweet dear darling baby babe hug hugs kiss xoxo adore care pyaar pyar jaan jaanu yaad ❤️ 😍 🥰 😘 💕 💖 💗 💓 💞 💘 ♥️ 🤗 😚");
add("anger", "angry mad hate hated annoying annoyed irritated irritating furious stupid idiot wtf damn shut ugh pissed gussa gussa naraz pagal bakwas bekar 😡 😠 🤬 😤 👿 💢");
add("sadness", "sad cry crying cried upset hurt lonely depressed miserable sorry unfortunately tired exhausted bored dukh udaas rona 😢 😭 😞 😔 😟 🥺 💔 😩 😫 😿");
add("fear", "scared afraid fear worried worry worrying nervous anxious anxiety panic terrified tension dar darr 😨 😰 😱 😬 😧");
add("surprise", "omg whoa woah wow really seriously unbelievable shocked surprise surprised kya sach 😮 😲 😯 😳 🤯 😱");

const POS = new Set(["joy", "love"]);
const NEG = new Set(["anger", "sadness", "fear"]);
const NEGATORS = new Set(["not", "no", "never", "dont", "don't", "didnt", "didn't", "isnt", "isn't", "nahi", "nhi", "na", "mat"]);

function hits(text: string): Array<{ e: string; neg: boolean }> {
  const toks = tokenize(text);
  const out: Array<{ e: string; neg: boolean }> = [];
  toks.forEach((t, i) => {
    const e = L[t];
    if (e) out.push({ e, neg: (i > 0 && NEGATORS.has(toks[i - 1])) || (i > 1 && NEGATORS.has(toks[i - 2])) });
  });
  for (const em of extractEmojis(text)) {
    const e = L[em] || L[em.replace(/\uFE0F/g, "")];
    if (e) out.push({ e, neg: false });
  }
  return out;
}

export function lexiconSentiment(text: string): { score: number; label: "positive" | "neutral" | "negative" } {
  let s = 0;
  for (const h of hits(text)) {
    const v = POS.has(h.e) ? 1 : NEG.has(h.e) ? -1 : 0;
    s += h.neg ? -v : v;
  }
  const score = Math.max(-1, Math.min(1, s / 2));
  return { score, label: score > 0.2 ? "positive" : score < -0.2 ? "negative" : "neutral" };
}

export function lexiconEmotions(text: string): Record<string, number> {
  const c: Record<string, number> = { joy: 0, love: 0, anger: 0, sadness: 0, fear: 0, surprise: 0, neutral: 0 };
  const h = hits(text).filter((x) => !x.neg);
  if (!h.length) c.neutral = 1;
  else for (const x of h) c[x.e] += 1 / h.length;
  return c;
}
