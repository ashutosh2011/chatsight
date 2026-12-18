/**
 * WhatsApp export parser (Android + iOS, many locales' date styles).
 * Pure function: safe in a worker or in node.
 */
import type { MediaType, Message, MessageKind, ParsedChat } from "./types";

/* bidi / invisible marks WhatsApp sprinkles into exports */
const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;
const SPACES = /[\u00a0\u202f\u2007\u2009]/g;

// "12/31/23, 9:41 PM - Name: text"   "31.12.2023, 21:41 - Name: text"   "2023-12-31, 21:41 - ..."
const ANDROID =
  /^(\d{1,4})[\/.\-](\d{1,2})[\/.\-](\d{1,4})\.?,?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*([aApP]\.?\s?[mM]\.?)?\s*[-–—]\s+([\s\S]*)$/;
// "[31/12/23, 21:41:05] Name: text"
const IOS =
  /^\[(\d{1,4})[\/.\-](\d{1,2})[\/.\-](\d{1,4})\.?,?\s+(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*([aApP]\.?\s?[mM]\.?)?\]\s*([\s\S]*)$/;

const AUTHOR_SPLIT = /^([^:\n]{1,80}?):\s?([\s\S]*)$/;

/* ---------- classification rules (ported and extended from backend/patterns.py) ---------- */

const ENCRYPTION =
  /(messages (and calls )?(to this (group|chat) )?are (now )?(secured with )?end-to-end encrypted|messages and calls are end-to-end encrypted|pesan dan panggilan terenkripsi|los mensajes y las llamadas están cifrados|i messaggi e le chiamate sono crittografati|nachrichten und anrufe sind ende-zu-ende-verschlüsselt|les messages et les appels sont chiffrés)/i;

const SYSTEM_PATTERNS: RegExp[] = [
  ENCRYPTION,
  /\bcreated (this )?group\b/i,
  /\bcreated group ["“]/i,
  /\b(added|removed)\s.+/i,
  /\bleft$/i,
  /\bjoined using (this group's|an?) invite link/i,
  /\bjoined from the community\b/i,
  /\bwas added\b/i,
  /\bchanged (the|this group's) (subject|icon|description|group description|settings)\b/i,
  /\bchanged the group (name|description|icon)\b/i,
  /\bdeleted this group's icon\b/i,
  /\bchanged their phone number\b/i,
  /\bchanged to\s.+/i,
  /'s security code changed/i,
  /\bsecurity code (with .+ )?changed\b/i,
  /\byour security code with .+ changed\b/i,
  /\b(is|are) now an? admin\b/i,
  /\bno longer an? admin\b/i,
  /\bturned (on|off) disappearing messages\b/i,
  /\bdisappearing messages\b/i,
  /\buses a default timer\b/i,
  /\bthis chat is with a business account\b/i,
  /\bblocked this contact\b|\bunblocked this contact\b/i,
  /^missed (voice|video|group voice|group video) call/i,
  /^(voice|video) call(, .*)?$/i,
  /^(silenced|missed) (voice|video) call/i,
  /\bpinned a message\b/i,
  /\bnow allows? (all|only)\b/i,
  /\breset this group's invite link\b/i,
  /\bmessage timer was updated\b/i,
  /\bwaiting for this message\b/i,
  /keluar$|menambahkan\s.+|telah bergabung/i,
];

/** strict subset: things that can show up after "Name:" in iOS exports and are still system lines */
const SYSTEM_AFTER_AUTHOR: RegExp[] = [
  ENCRYPTION,
  /^missed (voice|video|group voice|group video) call/i,
  /^(voice|video) call(, .*)?$/i,
  /^(silenced) (voice|video) call/i,
  /\bcreated (this )?group\b/i,
  /\bcreated group ["“]/i,
  /^.+\s(added|removed)\s.+$/i,
  /^you (added|removed)\s.+$/i,
  /^.+\sleft$/i,
  /\bjoined using (this group's|an?) invite link/i,
  /\bchanged (the|this group's) (subject|icon|description|group description|settings)\b/i,
  /\bchanged the group (name|description|icon)\b/i,
  /\bchanged their phone number\b/i,
  /security code (with .+ )?changed|'s security code changed/i,
  /\bturned (on|off) disappearing messages\b/i,
  /\b(is|are) now an? admin\b/i,
  /\bthis chat is with a business account\b/i,
  /\bblocked this contact\b|\bunblocked this contact\b/i,
  /\bpinned a message\b/i,
];

const DELETED =
  /^(this message was deleted\.?|you deleted this message\.?|this message was deleted by admin.*|pesan ini telah dihapus|anda menghapus pesan ini|se eliminó este mensaje\.?|eliminaste este mensaje\.?|questo messaggio è stato eliminato|diese nachricht wurde gelöscht\.?|ce message a été supprimé)$/i;

const EDITED_ANY_LINE = /[ \t]*<\s*(this message was edited|pesan ini telah diedit|se editó este mensaje\.?|mensaje editado)\s*>[ \t]*$/im;
const EDITED_ANY_LINE_G = new RegExp(EDITED_ANY_LINE.source, "gim");

const MEDIA_OMITTED_GENERIC =
  /^<?\s*(media omitted|media tidak disertakan|archivo omitido|multimedia omitido|media omessi|medien ausgeschlossen|médias omis|pesan tidak didukung)\s*>?$/i;
const OMITTED_TYPED =
  /(image|photo|picture|video|audio|voice message|sticker|gif|document|contact card|imagen|vídeo|sticker|gif|documento|foto|bild|immagine)\s+(omitted|omitida|omitido|omesso|omessa|weggelassen|omis|omise)\s*>?$/i;
const VIEW_ONCE = /^<?\s*view once (voice message|photo|video|message)\s*(omitted)?\s*>?$/i;
const ATTACHED = /^<\s*attached:\s*([^>]+)>\s*$/i;
const FILE_ATTACHED = /^(.+\.[a-z0-9]{2,5})\s*\((file attached|file terlampir|archivo adjunto|file allegato|datei angehängt)\)\s*([\s\S]*)$/i;
const LOCATION = /^(?:location|live location|ubicación|lokasi|posizione|standort)\s*:\s*https?:\/\/\S+/i;
const LIVE_LOCATION = /^live location (shared|ended)$/i;
const POLL = /^poll:\s*/i;
const NULL_MEDIA = /^null$/i;

function mediaFromFilename(name: string): MediaType {
  const n = name.toLowerCase();
  if (/sticker|\.webp$/.test(n)) return "sticker";
  if (/gif|\.gif$/.test(n)) return "gif";
  if (/photo|img-|\.(jpe?g|png|heic|heif|bmp)$/.test(n)) return "image";
  if (/video|vid-|\.(mp4|mov|3gp|mkv|avi|webm)$/.test(n)) return "video";
  if (/audio|ptt-|aud-|\.(opus|ogg|m4a|mp3|aac|amr|wav)$/.test(n)) return "audio";
  if (/\.vcf$/.test(n)) return "contact";
  return "document";
}

function mediaFromWord(w: string): MediaType {
  const s = w.toLowerCase();
  if (/image|photo|picture|imagen|foto|bild|immagine/.test(s)) return "image";
  if (/video|vídeo/.test(s)) return "video";
  if (/audio|voice/.test(s)) return "audio";
  if (/sticker/.test(s)) return "sticker";
  if (/gif/.test(s)) return "gif";
  if (/contact/.test(s)) return "contact";
  if (/document|documento/.test(s)) return "document";
  return "other";
}

interface Classified {
  kind: MessageKind;
  media?: MediaType;
  text: string;
  edited?: boolean;
}

function classifyAuthored(raw: string, hadLeadingMark: boolean): Classified {
  let text = raw.trim();
  let edited = false;
  if (EDITED_ANY_LINE.test(text)) {
    text = text.replace(EDITED_ANY_LINE_G, "").trim();
    edited = true;
  }
  const first = text.split("\n", 1)[0].trim();
  if (DELETED.test(first)) return { kind: "deleted", text: first, edited };
  if (MEDIA_OMITTED_GENERIC.test(first)) return { kind: "media", media: "other", text: first, edited };
  if (VIEW_ONCE.test(first)) return { kind: "media", media: /voice/i.test(first) ? "audio" : /video/i.test(first) ? "video" : "image", text: first, edited };
  let m = ATTACHED.exec(first);
  if (m) {
    const rest = text.slice(text.indexOf(">") + 1).trim();
    return { kind: "media", media: mediaFromFilename(m[1]), text: rest ? m[0] + "\n" + rest : first, edited };
  }
  m = FILE_ATTACHED.exec(first);
  if (m) return { kind: "media", media: mediaFromFilename(m[1]), text, edited };
  m = OMITTED_TYPED.exec(first);
  if (m && (hadLeadingMark || first.length < 40 || /•/.test(first))) return { kind: "media", media: mediaFromWord(m[1]), text: first, edited };
  if (LOCATION.test(first) || LIVE_LOCATION.test(first)) return { kind: "media", media: "location", text, edited };
  if (POLL.test(first)) return { kind: "media", media: "poll", text, edited };
  if (NULL_MEDIA.test(first) && text.length < 6) return { kind: "media", media: "other", text: first, edited };
  if (hadLeadingMark) {
    for (const re of SYSTEM_AFTER_AUTHOR) if (re.test(first)) return { kind: "system", text };
  } else if (ENCRYPTION.test(first) || /^missed (voice|video|group voice|group video) call/i.test(first)) {
    return { kind: "system", text };
  }
  return { kind: "text", text, edited };
}

/* ---------------- main ---------------- */

interface RawHeader {
  a: number;
  b: number;
  c: number;
  aLen: number;
  cLen: number;
  h: number;
  mi: number;
  s: number;
  ampm: string | undefined;
  rest: string;
  extra: string[];
}

function clean(s: string): string {
  return s.replace(SPACES, " ").replace(INVISIBLE, "");
}

export interface ParseOptions {
  title?: string;
  onProgress?: (fraction: number) => void;
}

export function parseChat(input: string, opts: ParseOptions = {}): ParsedChat {
  const warnings: string[] = [];
  const lines = input.replace(/\r\n?/g, "\n").split("\n");
  const headers: RawHeader[] = [];
  let platformAndroid = 0;
  let platformIos = 0;
  let hour12 = false;
  let orphan = 0;
  const total = lines.length;
  const step = Math.max(1, Math.floor(total / 20));

  for (let li = 0; li < total; li++) {
    if (opts.onProgress && li % step === 0) opts.onProgress((li / total) * 0.7);
    const rawLine = lines[li];
    if (!rawLine) {
      if (headers.length) headers[headers.length - 1].extra.push("");
      continue;
    }
    // keep a copy with leading LRM to detect iOS system/media lines
    const line = rawLine.replace(SPACES, " ");
    const stripped = line.replace(INVISIBLE, "");
    let m = IOS.exec(stripped);
    let ios = true;
    if (!m) {
      m = ANDROID.exec(stripped);
      ios = false;
    }
    if (m) {
      if (ios) platformIos++;
      else platformAndroid++;
      if (m[7]) hour12 = true;
      // keep the message part from the original line so leading \u200e survives
      let rest = m[8];
      if (ios) {
        const close = line.indexOf("]");
        if (close !== -1) rest = line.slice(close + 1).replace(/^\s+/, "");
      } else {
        const dash = line.search(/\s[-–—]\s/);
        if (dash !== -1) rest = line.slice(dash + 3);
      }
      headers.push({
        a: +m[1], b: +m[2], c: +m[3], aLen: m[1].length, cLen: m[3].length,
        h: +m[4], mi: +m[5], s: m[6] ? +m[6] : 0, ampm: m[7], rest, extra: [],
      });
    } else if (headers.length) {
      headers[headers.length - 1].extra.push(rawLine);
    } else if (stripped.trim()) {
      orphan++;
    }
  }
  if (orphan) warnings.push(`${orphan} line${orphan === 1 ? "" : "s"} before the first message could not be parsed`);

  // ---- date order ----
  let dateOrder: "DMY" | "MDY" | "YMD" = "DMY";
  let firstGt12 = false;
  let secondGt12 = false;
  let yearFirst = 0;
  for (const h of headers) {
    if (h.aLen === 4) yearFirst++;
    else {
      if (h.a > 12) firstGt12 = true;
      if (h.b > 12) secondGt12 = true;
    }
  }
  if (yearFirst > headers.length / 2) dateOrder = "YMD";
  else if (firstGt12) dateOrder = "DMY";
  else if (secondGt12) dateOrder = "MDY";

  // ---- build messages ----
  const msgs: Message[] = [];
  let bad = 0;
  const counts = new Map<string, number>();
  for (let hi = 0; hi < headers.length; hi++) {
    if (opts.onProgress && hi % 5000 === 0) opts.onProgress(0.7 + (hi / headers.length) * 0.25);
    const h = headers[hi];
    let d: number, mo: number, y: number;
    if (dateOrder === "YMD") {
      y = h.a; mo = h.b; d = h.c;
    } else if (dateOrder === "MDY") {
      mo = h.a; d = h.b; y = h.c;
    } else {
      d = h.a; mo = h.b; y = h.c;
    }
    if (y < 100) y += 2000;
    let hour = h.h;
    if (h.ampm) {
      const pm = /p/i.test(h.ampm);
      if (hour === 12) hour = pm ? 12 : 0;
      else if (pm) hour += 12;
    }
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || hour > 23 || h.mi > 59) {
      bad++;
      continue;
    }
    const ts = new Date(y, mo - 1, d, hour, h.mi, h.s).getTime();
    if (Number.isNaN(ts)) {
      bad++;
      continue;
    }

    const restRaw = h.rest;
    const full = h.extra.length ? restRaw + "\n" + h.extra.join("\n") : restRaw;
    const restClean = clean(restRaw);

    let author: string | null = null;
    let body = "";
    let leadingMark = false;
    const am = AUTHOR_SPLIT.exec(restClean);
    // Android system lines have no "Name:" part; a few system lines contain a colon in quoted text
    const looksSystemWithColon = /changed the (subject|group description|group name) (from|to) ["“]|changed this group's (subject|description)/i.test(restClean);
    if (am && !looksSystemWithColon && !ENCRYPTION.test(am[1])) {
      author = am[1].replace(/^~\s*/, "").trim();
      // find body in the uncleaned text, to see whether it started with a \u200e mark (iOS system/media)
      const colon = full.indexOf(":");
      let bodyRaw = colon !== -1 ? full.slice(colon + 1) : am[2];
      if (bodyRaw.startsWith(" ")) bodyRaw = bodyRaw.slice(1);
      leadingMark = /^[\u200e\u200f\u202a-\u202e]/.test(bodyRaw);
      body = clean(bodyRaw);
    } else {
      body = clean(full);
    }

    let c: Classified;
    if (author === null) {
      c = { kind: "system", text: body.trim() };
    } else {
      c = classifyAuthored(body, leadingMark);
    }
    const msg: Message = { i: 0, ts, author: c.kind === "system" ? null : author, text: c.text, kind: c.kind };
    if (c.media) msg.media = c.media;
    if (c.edited) msg.edited = true;
    msgs.push(msg);
    if (msg.author) counts.set(msg.author, (counts.get(msg.author) || 0) + 1);
  }
  if (bad) warnings.push(`${bad} message${bad === 1 ? " has" : "s have"} an invalid date and were skipped`);
  if (!msgs.length) warnings.push("No WhatsApp messages were found. Is this a WhatsApp chat export?");

  // chronological, stable
  let sorted = true;
  for (let k = 1; k < msgs.length; k++) if (msgs[k].ts < msgs[k - 1].ts) { sorted = false; break; }
  if (!sorted) {
    const idx = msgs.map((_, k) => k);
    idx.sort((x, y) => msgs[x].ts - msgs[y].ts || x - y);
    const copy = idx.map((k) => msgs[k]);
    for (let k = 0; k < copy.length; k++) msgs[k] = copy[k];
  }
  for (let k = 0; k < msgs.length; k++) msgs[k].i = k;

  const authors = Array.from(counts.entries()).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).map((e) => e[0]);
  opts.onProgress?.(1);

  return {
    messages: msgs,
    authors,
    isGroup: authors.length > 2,
    format: {
      platform: platformIos > platformAndroid ? "ios" : platformAndroid > 0 ? "android" : "unknown",
      dateOrder,
      hour12,
    },
    title: opts.title,
    warnings,
  };
}

/** "WhatsApp Chat with Riya.txt" / "WhatsApp Chat - Riya.zip" -> "WhatsApp Chat with Riya" */
export function titleFromFilename(name: string | undefined | null): string | undefined {
  if (!name) return undefined;
  let base = name.split(/[\\/]/).pop() || name;
  base = base.replace(/\.(txt|zip)$/i, "").replace(/\s*\(\d+\)$/, "").trim();
  if (!base || /^_?chat$/i.test(base)) return undefined;
  const m = /^WhatsApp Chat (?:with|-|–)\s*(.+)$/i.exec(base);
  if (m) return "WhatsApp Chat with " + m[1].trim();
  return base;
}
