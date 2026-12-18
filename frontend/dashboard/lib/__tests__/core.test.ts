/**
 * Quick sanity tests for the parser and stats. Run:
 *   npx tsc -p lib/__tests__/tsconfig.json && node /tmp/chatsight-test/__tests__/core.test.js
 */
import { readFileSync } from "fs";
import { join } from "path";
import { parseChat } from "../parser";
import { computeStats } from "../stats";
import { createSearch } from "../search";

let failed = 0;
function check(name: string, cond: boolean, info?: unknown) {
  if (cond) console.log("  ok  " + name);
  else {
    failed++;
    console.log("  FAIL " + name, info === undefined ? "" : JSON.stringify(info));
  }
}


const demoPath = process.env.DEMO || join(process.cwd(), "public", "demo-chat.txt");

console.log("demo chat");
{
  const text = readFileSync(demoPath, "utf8");
  let t0 = Date.now();
  const chat = parseChat(text, { title: "Demo" });
  const parseMs = Date.now() - t0;
  t0 = Date.now();
  const s = computeStats(chat);
  const statsMs = Date.now() - t0;
  console.log(`  parse ${parseMs} ms, stats ${statsMs} ms, ${chat.messages.length} messages, authors ${chat.authors.join(", ")}`);
  check("authors are Riya and Arjun", chat.authors.length === 2 && chat.authors.includes("Riya") && chat.authors.includes("Arjun"), chat.authors);
  check("DMY 24h android", chat.format.dateOrder === "DMY" && !chat.format.hour12 && chat.format.platform === "android", chat.format);
  check("many messages", chat.messages.length > 9000, chat.messages.length);
  check("system notice detected", chat.messages.some((m) => m.kind === "system"));
  check("media detected", s.totals.media > 0, s.totals.media);
  check("links counted", s.totals.links > 0, s.totals.links);
  check("emojis counted", s.totals.emojis > 0, s.topEmojis.slice(0, 5));
  check("monthly has no holes", s.monthly.every((m, i, a) => i === 0 || nextMonth(a[i - 1].month) === m.month));
  check(">= 10 highlights", s.highlights.length >= 10, s.highlights.length);
  check("reply medians", s.authors.every((a) => a.medianReplyMinutes !== null));
  check("conversations", s.totals.conversations > 10, s.totals.conversations);
  check("topWords no stopwords", !s.topWords.some((w) => ["the", "hai", "ok", "media", "omitted"].includes(w.label)), s.topWords.slice(0, 10));
  check("colors", s.authors[0].color === "#8b5cf6" && s.authors[1].color === "#f59e0b");
  check("stats < 2s", statsMs < 2000, statsMs);
  console.log("  top words:", s.topWords.slice(0, 10).map((w) => w.label).join(", "));
  console.log("  phrases:", s.topPhrases.slice(0, 8).map((w) => w.label).join(" | "));
  console.log("  domains:", s.topDomains.map((w) => w.label + ":" + w.count).join(", "));
  console.log("  keywords:", s.monthlyKeywords.slice(0, 3).map((k) => k.month + "=" + k.words.join("/")).join("  "));
  for (const h of s.highlights) console.log(`  ${h.icon} ${h.title}: ${h.value} (${h.detail})`);
  const f = computeStats(chat, { authors: ["Riya"], from: null, to: null });
  check("author filter", f.authors.length === 1 && f.authors[0].author === "Riya" && f.authors[0].color === s.authors.find((a) => a.author === "Riya")!.color);
  const mid = chat.messages[Math.floor(chat.messages.length / 2)].ts;
  const g = computeStats(chat, { authors: null, from: mid, to: null });
  check("date filter", g.totals.messages < s.totals.messages && g.range.start >= mid);
  const search = createSearch(chat);
  const r = search.search("chai");
  check("search finds chai", r.length > 0 && r.every((m) => /chai/i.test(m.text)) && r[0].ts >= r[r.length - 1].ts);
  const ph = search.search('"wish me luck"');
  check("phrase search", ph.length > 0 && ph.every((m) => /wish me luck/i.test(m.text)), ph.length);
  const tr = search.trend(["chai"]);
  check("trend rows = months", tr.length === s.monthly.length && tr.reduce((n, x) => n + x.total, 0) > 0);
  check("context", search.context(100, 3).length === 7);
}

console.log("fixtures");
{
  const ios = [
    "\u200e[12/03/2024, 21:05:11] Family Fun: \u200eMessages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them.",
    "\u200e[12/03/2024, 21:05:11] Family Fun: \u200eMaa created group \u201cFamily Fun\u201d",
    "\u200e[12/03/2024, 21:06:00] Family Fun: \u200eMaa added Ravi",
    "[12/03/2024, 21:07:30] Maa: Hello everyone 😊",
    "[12/03/2024, 21:08:01] Ravi: Hi maa! 👍🏽👍",
    "second line of Ravi",
    "[13/03/2024, 07:00:00] \u202a+91 98765 43210\u202c: \u200eimage omitted",
    "[13/03/2024, 07:01:00] Maa: \u200e<attached: 00000012-PHOTO-2024-03-13-07-01-00.jpg>",
    "[13/03/2024, 07:02:00] Ravi: \u200eThis message was deleted.",
    "[13/03/2024, 07:03:00] Ravi: fixed it \u200e<This message was edited>",
    "[13/03/2024, 07:04:00] Maa: \u200eMissed voice call",
    "[13/03/2024, 07:05:00] Ravi: \u200eLocation: https://maps.google.com/?q=12.9,77.6",
    "[13/03/2024, 07:06:00] Ravi: \u200eReport.pdf \u2022 3 pages \u200edocument omitted",
    "[13/03/2024, 07:07:00] Maa: \u200eRavi left",
    "[13/03/2024, 07:08:00] Maa: I left the keys at home",
    "[13/03/2024, 07:09:00] Maa: \u200esticker omitted",
    "[13/03/2024, 07:10:00] Maa: POLL:",
    "OPTION: Dinner (2 votes)",
  ].join("\n");
  const c = parseChat(ios);
  check("ios platform", c.format.platform === "ios", c.format);
  check("ios DMY detected (13 in first field)", c.format.dateOrder === "DMY");
  check("ios authors (no group name)", c.authors.length === 3 && !c.authors.includes("Family Fun"), c.authors);
  check("ios phone author cleaned", c.authors.includes("+91 98765 43210"), c.authors);
  check("ios 3 system lines + call + left", c.messages.filter((m) => m.kind === "system").length === 5, c.messages.filter((m) => m.kind === "system").map((m) => m.text));
  check("ios multiline", c.messages.some((m) => m.text === "Hi maa! 👍🏽👍\nsecond line of Ravi"));
  const kinds = c.messages.filter((m) => m.kind === "media").map((m) => m.media);
  check("ios media types", JSON.stringify(kinds) === JSON.stringify(["image", "image", "location", "document", "sticker", "poll"]), kinds);
  check("ios deleted", c.messages.some((m) => m.kind === "deleted"));
  check("ios edited", c.messages.some((m) => m.edited && m.text === "fixed it"));
  check("text 'I left' stays text", c.messages.some((m) => m.kind === "text" && m.text === "I left the keys at home"));
  const s = computeStats(c);
  check("emoji skin tones merged", s.topEmojis.find((e) => e.label === "👍")?.count === 2, s.topEmojis);
  check("group flag", c.isGroup);

  const us = [
    "1/5/24, 9:41\u202fPM - Messages and calls are end-to-end encrypted. Only people in this chat can read, listen to, or share them. Learn more.",
    "1/5/24, 9:41\u202fPM - Sam: hey",
    "1/25/24, 12:05\u202fAM - Alex: <Media omitted>",
    "1/25/24, 12:30\u202fPM - Alex: lunch? https://www.youtube.com/watch?v=x and https://youtu.be/abc",
    "2/1/24, 11:59\u202fpm - Sam: haha sure",
    "2/2/24, 8:00 a.m. - Sam: IMG-20240202-WA0001.jpg (file attached)",
    "2/2/24, 8:01 a.m. - Sam: contact.vcf (file attached)",
    "2/3/24, 8:02 - Alex: location: https://maps.google.com/?q=1,2",
    "2/4/24, 8:03 PM - Sam changed the subject from \"a: b\" to \"c\"",
    "2/4/24, 8:04 PM - Alex: You deleted this message",
  ].join("\n");
  const u = parseChat(us);
  check("US MDY", u.format.dateOrder === "MDY", u.format);
  check("12h", u.format.hour12);
  const m1 = u.messages.find((m) => m.author === "Alex" && m.kind === "media")!;
  check("12:05 AM -> 0h, Jan 25", new Date(m1.ts).getHours() === 0 && new Date(m1.ts).getDate() === 25 && new Date(m1.ts).getMonth() === 0);
  const pm = u.messages.find((m) => m.text === "haha sure")!;
  check("11:59 pm -> 23h", new Date(pm.ts).getHours() === 23);
  check("a.m. parsed", u.messages.some((m) => m.media === "image" && new Date(m.ts).getHours() === 8));
  check("vcf contact", u.messages.some((m) => m.media === "contact"));
  check("location", u.messages.some((m) => m.media === "location"));
  check("subject change with colon is system", u.messages.some((m) => m.kind === "system" && /changed the subject/.test(m.text)));
  check("authors", JSON.stringify(u.authors.sort()) === JSON.stringify(["Alex", "Sam"]), u.authors);
  const us2 = computeStats(u);
  check("youtube domains merged", us2.topDomains[0]?.label === "youtube.com" && us2.topDomains[0].count === 2, us2.topDomains);

  const dots = ["31.12.2023, 23:59 - Ana: Feliz año 🎉", "01.01.2024, 00:01 - Ben: ¡Igualmente!", "01.01.2024, 00:02 - Ben: ~ multi", "line two", "", "line four"].join("\n");
  const d = parseChat(dots);
  check("dot dates", d.messages.length === 3 && d.format.dateOrder === "DMY" && new Date(d.messages[0].ts).getFullYear() === 2023);
  check("blank lines kept in multiline", d.messages[2].text === "~ multi\nline two\n\nline four", d.messages[2].text);

  const iso = ["2024-01-02, 10:00 - A: x", "2024-01-03, 10:00 - B: y"].join("\n");
  check("YMD", parseChat(iso).format.dateOrder === "YMD");

  const big = [] as string[];
  for (let i = 0; i < 200000; i++) big.push(`${(i % 28) + 1}/${(i % 12) + 1}/23, ${i % 24}:${String(i % 60).padStart(2, "0")} - P${i % 7}: message number ${i} with some words haha 😂 https://example.com/${i}`);
  const t0 = Date.now();
  const bc = parseChat(big.join("\n"));
  const t1 = Date.now();
  computeStats(bc);
  const t2 = Date.now();
  console.log(`  200k lines: parse ${t1 - t0} ms, stats ${t2 - t1} ms`);
  check("200k parse < 3s", t1 - t0 < 3000);
  check("group palette cycles", computeStats(bc).authors.length === 7);
}

function nextMonth(m: string): string {
  let [y, mo] = m.split("-").map(Number);
  mo++;
  if (mo > 12) { mo = 1; y++; }
  return `${y}-${String(mo).padStart(2, "0")}`;
}


if (failed) {
  console.log(`\n${failed} check(s) failed`);
  process.exit(1);
} else console.log("\nall checks passed");
