/**
 * Text helpers shared by the parser, stats, search and AI code.
 * Pure functions, no DOM, safe in workers and in node.
 */

/* ---------------- stopwords ---------------- */

const EN = `a about above after again against all am an and any are aren't as at be because been before being below between both but by
can can't cannot could couldn't did didn't do does doesn't doing don't down during each few for from further had hadn't has hasn't have
haven't having he he'd he'll he's her here here's hers herself him himself his how how's i i'd i'll i'm i've if in into is isn't it it's its
itself let's me more most mustn't my myself no nor not of off on once only or other ought our ours ourselves out over own same shan't she
she'd she'll she's should shouldn't so some such than that that's the their theirs them themselves then there there's these they they'd
they'll they're they've this those through to too under until up very was wasn't we we'd we'll we're we've were weren't what what's when
when's where where's which while who who's whom why why's with won't would wouldn't you you'd you'll you're you've your yours yourself
yourselves im ive id youre dont doesnt didnt cant wont isnt arent wasnt thats whats lets also just like get got go going gonna wanna gotta
one will would could really yeah yes yep yup nope oh ah ahh uh um hmm hm mm mmm ok okay okk okie kk k u ur r ya yeah yea s re ll ve d m t
na nah lol haha hahaha hehe its it’s i’m don’t can’t that’s know think see want need make time now well still even back much way good
thing things say said something anything nothing dont tho though then than been being let us thats there here hey hi hello bye`;

const HINGLISH = `hai hain ho hu hoon tha thi the thhe ka ki ke ko na nahi nahin nai nhi ni to toh tho bhi kya kyu kyun kyon ye yeh yahi wo woh vo voh
main mai mein me mera meri mere tum tu tera teri tere tumhara tumhari tumhare aap aapka aapki apna apni apne h k ok okay haan han ha haa
hmm se par pe aur or ab kar karo karna karke kiya kiye ek bas sab kuch kuchh koi kaise kaisa kaisi kab kaha kahan jab tab yaha yahan waha
wahan hi bhai yaar yar arey are arre acha accha achha thik theek thk hoga hogi hoge raha rahi rahe rha rhi rhe gaya gayi gaye gya gyi
diya di do de dena le lo lena liya ja jao jana aa aaja aaya aayi abhi phir fir bhi wala wali wale isko usko isse usse iska uska uski iski
inka unka unki kuch ky kese kesa mujhe mujh tujhe tujh humko hum hm humein hame hamara hamari tumko unko inko aisa aise waisa waise kyuki
kyunki lekin magar ya yaa matlab mtlb bol bolo bola boli krna kr krke kro kia kiya hua hui hue hota hoti hote sakta sakti sakte chahiye
nhi bhot bahut bohot bht thoda zyada jyada sahi sach`;

export const STOPWORDS: Set<string> = new Set(
  (EN + " " + HINGLISH).toLowerCase().split(/\s+/).filter(Boolean).map((w) => w.replace(/[’]/g, "'")),
);

/** words that are WhatsApp placeholders and must never count as content */
const PLACEHOLDER = new Set([
  "media", "omitted", "image", "video", "audio", "sticker", "gif", "document", "deleted", "message", "edited",
  "attached", "file", "null", "jpg", "jpeg", "png", "webp", "opus", "mp4", "pdf", "vcf", "https", "http", "www", "com",
]);

export function isStopword(w: string): boolean {
  return STOPWORDS.has(w);
}

/* ---------------- urls & domains ---------------- */

export const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"'`]+/gi;

export function extractUrls(text: string): string[] {
  if (text.indexOf("http") === -1 && text.indexOf("www.") === -1) return [];
  const m = text.match(URL_RE);
  return m ? m.map((u) => u.replace(/[),.!?;:'"\]]+$/, "")) : [];
}

const DOMAIN_ALIAS: Record<string, string> = {
  "youtu.be": "youtube.com",
  "instagr.am": "instagram.com",
  "x.com": "x.com",
  "twitter.com": "x.com",
  "fb.com": "facebook.com",
  "fb.watch": "facebook.com",
  "amzn.to": "amazon.com",
  "amzn.in": "amazon.in",
  "goo.gl": "google.com",
  "maps.app.goo.gl": "maps.google.com",
  "open.spotify.com": "spotify.com",
  "spoti.fi": "spotify.com",
  "vm.tiktok.com": "tiktok.com",
  "redd.it": "reddit.com",
  "wa.me": "whatsapp.com",
  "chat.whatsapp.com": "whatsapp.com",
};

export function domainOf(url: string): string | null {
  let u = url;
  if (!/^https?:\/\//i.test(u)) u = "http://" + u;
  let host: string;
  try {
    host = new URL(u).hostname.toLowerCase();
  } catch {
    const m = /^https?:\/\/([^/?#:]+)/i.exec(u);
    if (!m) return null;
    host = m[1].toLowerCase();
  }
  host = host.replace(/^(www\d?|m|mobile)\./, "");
  if (DOMAIN_ALIAS[host]) return DOMAIN_ALIAS[host];
  return host || null;
}

/* ---------------- tokens ---------------- */

const WORD_RE = /[\p{L}\p{N}][\p{L}\p{M}\p{N}'’]*/gu;

/** lowercase word tokens (keeps stopwords), URLs removed */
export function tokenize(text: string): string[] {
  const t = text.indexOf("http") !== -1 || text.indexOf("www.") !== -1 ? text.replace(URL_RE, " ") : text;
  const m = t.toLowerCase().match(WORD_RE);
  if (!m) return [];
  const out: string[] = [];
  for (let w of m) {
    w = w.replace(/[\uFE00-\uFE0F\u200D]/g, "").replace(/’/g, "'").replace(/'+$/, "");
    if (w) out.push(w);
  }
  return out;
}

/** a token that may count as a "content word" for top words / keywords */
export function isContentWord(w: string): boolean {
  if (w.length < 2 || w.length > 30) return false;
  if (STOPWORDS.has(w) || PLACEHOLDER.has(w)) return false;
  if (/^\d+$/.test(w)) return false;
  if (/^(ha)+h?$|^(he)+h?$|^l+o+l+$|^(hi)+$|^a+h+$|^h+m+$|^o+k+$/.test(w)) return false; // laughs / fillers
  return true;
}

export function contentWords(text: string): string[] {
  return tokenize(text).filter(isContentWord);
}

/** number of words as a human would count them */
export function wordCount(text: string): number {
  let n = 0;
  let inWord = false;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    const space = c === 32 || c === 10 || c === 9 || c === 13;
    if (space) inWord = false;
    else if (!inWord) {
      inWord = true;
      n++;
    }
  }
  return n;
}

/* ---------------- emoji ---------------- */

const PICTO_TEST = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
const PICTO = /\p{Extended_Pictographic}/u;
const SKIN = /[\u{1F3FB}-\u{1F3FF}]/gu;
const FALLBACK_EMOJI_RE =
  /(?:\p{Regional_Indicator}{2})|(?:\p{Extended_Pictographic}[\u{1F3FB}-\u{1F3FF}\uFE0F]?(?:\u200D\p{Extended_Pictographic}[\u{1F3FB}-\u{1F3FF}\uFE0F]?)*)/gu;

type Seg = { segment(s: string): ArrayLike<{ segment: string }> & Iterable<{ segment: string }> };
let segmenter: Seg | null | undefined;
function getSegmenter(): Seg | null {
  if (segmenter !== undefined) return segmenter;
  const I = (globalThis as unknown as { Intl?: { Segmenter?: new (l?: string, o?: object) => Seg } }).Intl;
  segmenter = I && I.Segmenter ? new I.Segmenter(undefined, { granularity: "grapheme" }) : null;
  return segmenter;
}

/** canonical key: skin tones removed so 👍🏽 and 👍 count together; ZWJ sequences kept whole */
function canonicalEmoji(g: string): string {
  let k = g.replace(SKIN, "");
  if (k.indexOf("\u200d") === -1) {
    const cps = Array.from(k.replace(/\uFE0F/g, ""));
    if (cps.length === 1) {
      const cp = cps[0].codePointAt(0) || 0;
      // text-default symbols (❤, ☺, ✌ ...) get the emoji presentation selector so they render as emoji
      k = cp < 0x1f000 ? cps[0] + "\uFE0F" : cps[0];
    }
  }
  return k;
}

export function hasEmoji(text: string): boolean {
  return PICTO_TEST.test(text);
}

const EMOJI_RUN = /[\p{Extended_Pictographic}\p{Regional_Indicator}\u200d\uFE0F\u20E3\u{1F3FB}-\u{1F3FF}\u{E0020}-\u{E007F}]+/gu;
const runCache = new Map<string, string[]>();

function segmentRun(run: string): string[] {
  const hit = runCache.get(run);
  if (hit) return hit;
  const out: string[] = [];
  const seg = getSegmenter();
  if (seg) {
    for (const { segment } of Array.from(seg.segment(run))) {
      if (PICTO.test(segment) || /^\p{Regional_Indicator}{2}$/u.test(segment)) {
        if (/^[©®™‼⁉]$/.test(segment)) continue;
        out.push(canonicalEmoji(segment));
      }
    }
  } else {
    const m = run.match(FALLBACK_EMOJI_RE);
    if (m) for (const e of m) if (!/^[©®™‼⁉]$/.test(e)) out.push(canonicalEmoji(e));
  }
  if (runCache.size > 20000) runCache.clear();
  runCache.set(run, out);
  return out;
}

/**
 * List of emoji, one entry per grapheme (ZWJ families, flags and skin-tone variants stay whole;
 * skin tones are folded into the base emoji). Runs of emoji are found with a regex, then split
 * into graphemes with Intl.Segmenter, so long messages stay fast.
 */
export function extractEmojis(text: string): string[] {
  if (!PICTO_TEST.test(text)) return [];
  const runs = text.match(EMOJI_RUN);
  if (!runs) return [];
  if (runs.length === 1) return segmentRun(runs[0]);
  const out: string[] = [];
  for (const r of runs) for (const e of segmentRun(r)) out.push(e);
  return out;
}

/* ---------------- laughs ---------------- */

const LAUGH_RE =
  /(?:^|[^\p{L}])(?:a?(?:ha){2,}h?|(?:he){2,}h?|(?:hi){3,}|l+o+l+(?:z|s)?|lmf?a+o+|rofl|roflmao|x+d+|(?:ja){2,}|(?:ka){3,}|(?:ah){2,})(?=$|[^\p{L}])|😂|🤣|😆|😹|😅/iu;

export function isLaugh(text: string): boolean {
  return LAUGH_RE.test(text);
}

/* ---------------- misc ---------------- */

export function pad2(n: number): string {
  return n < 10 ? "0" + n : String(n);
}
export function dayKey(ts: number): string {
  const d = new Date(ts);
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
}
export function monthKey(ts: number): string {
  const d = new Date(ts);
  return d.getFullYear() + "-" + pad2(d.getMonth() + 1);
}
/** every "YYYY-MM" from start to end inclusive */
export function monthRange(startTs: number, endTs: number): string[] {
  const out: string[] = [];
  const s = new Date(startTs);
  const e = new Date(endTs);
  let y = s.getFullYear();
  let m = s.getMonth();
  const ey = e.getFullYear();
  const em = e.getMonth();
  while (y < ey || (y === ey && m <= em)) {
    out.push(y + "-" + pad2(m + 1));
    m++;
    if (m === 12) {
      m = 0;
      y++;
    }
    if (out.length > 1200) break;
  }
  return out;
}
