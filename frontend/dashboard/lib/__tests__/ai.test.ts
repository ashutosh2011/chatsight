/**
 * Tests for the model-free parts of the AI features (sampling, clustering, BM25, JSON repair, lexicon).
 * The models themselves need a browser; see the report for what was verified there.
 */
import { readFileSync } from "fs";
import { join } from "path";
import { parseChat } from "../parser";
import { computeStats } from "../stats";
import { promptSnippets, statsDigest, stratifiedSample, topicChunks } from "../ai-sampling";
import { BM25 } from "../search";
import { fallbackInsights, parseInsights } from "../insights";
import { kmeans, labelClusters, normalize, silhouette } from "../cluster";
import { lexiconEmotions, lexiconSentiment } from "../lexicon";

let failed = 0;
function check(name: string, cond: boolean, info?: unknown) {
  if (cond) console.log("  ok  " + name);
  else {
    failed++;
    console.log("  FAIL " + name, info === undefined ? "" : JSON.stringify(info));
  }
}

const chat = parseChat(readFileSync(process.env.DEMO || join(process.cwd(), "public", "demo-chat.txt"), "utf8"));
const stats = computeStats(chat);

const sample = stratifiedSample(chat, 2000);
const months = new Set(sample.map((s) => s.month));
check("sample size <= 2000", sample.length <= 2000 && sample.length > 1500, sample.length);
check("sample covers every month", months.size === stats.monthly.filter((m) => m.total > 0).length, [months.size, stats.monthly.length]);
check("sample has both authors", new Set(sample.map((s) => s.author)).size === 2);
check("sample skips short/links", sample.every((s) => s.text.split(/\s+/).length >= 3 && !/https?:/.test(s.text)));
const balance = sample.filter((s) => s.author === "Riya").length / sample.length;
check("sample balanced by author", balance > 0.35 && balance < 0.65, balance);

const chunks = topicChunks(chat, 1500);
check("topic chunks", chunks.length > 300 && chunks.length <= 1500 && chunks.every((c) => c.text.length <= 600), chunks.length);

const snippets = promptSnippets(chat, 60);
check("60 snippets", snippets.length === 60);
const digest = statsDigest(stats);
check("digest is compact", digest.length < 4000, digest.length);
console.log("  digest chars:", digest.length);

const bm = new BM25(chat);
const hits = bm.query("when did we go to goa?", 10);
check("bm25 finds goa", hits.length > 0 && /goa/i.test(chat.messages[hits[0].i].text), hits.slice(0, 3).map((h) => chat.messages[h.i].text));

const good = parseInsights('Sure! {"summary":"A story.","vibe":"chai and chess","memorableMoments":[{"date":"2025-01-04","title":"Start","detail":"x"}],"personas":{"Riya":"r","Arjun":"a"}} trailing', ["Riya", "Arjun"]);
check("parse insights", !!good && good.personas.Riya === "r" && good.memorableMoments.length === 1);
const trailingComma = parseInsights('{"summary":"S","vibe":"v","memorableMoments":[],"personas":{"Riya":"r",},}', ["Riya"]);
check("parse insights with trailing commas", !!trailingComma && trailingComma.personas.Riya === "r");
const truncated = parseInsights('{"summary":"S","vibe":"v","memorableMoments":[{"date":"d","title":"t","detail":"x"}', ["Riya"]);
check("parse truncated insights", !!truncated && truncated.summary === "S");
check("reject garbage", parseInsights("no json here", ["a"]) === null);
const fb = fallbackInsights(stats);
check("fallback insights", fb.summary.length > 50 && Object.keys(fb.personas).length === 2 && fb.memorableMoments.length >= 2);

// clustering on synthetic 3-blob data
const rand = (() => { let s = 3; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
const X: Float32Array[] = [];
const truth: number[] = [];
for (let c = 0; c < 3; c++)
  for (let i = 0; i < 60; i++) {
    const v = new Float32Array(16);
    v[c * 5] = 1;
    for (let j = 0; j < 16; j++) v[j] += (rand() - 0.5) * 0.3;
    X.push(normalize(v));
    truth.push(c);
  }
const r3 = kmeans(X, 3, 5);
const purity = [0, 1, 2].every((c) => new Set(truth.map((t, i) => (t === c ? r3.assign[i] : -1)).filter((x) => x >= 0)).size === 1);
check("kmeans recovers 3 blobs", purity);
const s3 = silhouette(X, r3.assign, 3);
const r6 = kmeans(X, 6, 5);
const s6 = silhouette(X, r6.assign, 6);
check("silhouette prefers k=3", s3 > s6, [s3, s6]);
const lab = labelClusters(
  [{ text: "goa beach trip goa" }, { text: "beach goa sunset" }, { text: "chess rematch tonight" }, { text: "chess game won chess" }],
  Int32Array.from([0, 0, 1, 1]),
  2,
);
check("cluster labels", lab[0].keywords[0] === "goa" && lab[1].keywords[0] === "chess", lab);

check("lexicon positive", lexiconSentiment("this is amazing, love it 😍").label === "positive");
check("lexicon negative", lexiconSentiment("so sad and tired 😭").label === "negative");
check("lexicon negation", lexiconSentiment("not happy").score < 0);
const em = lexiconEmotions("I miss you ❤️");
check("lexicon emotion love", em.love > 0.5, em);

if (failed) {
  console.log(`\n${failed} check(s) failed`);
  process.exit(1);
} else console.log("\nall checks passed");
