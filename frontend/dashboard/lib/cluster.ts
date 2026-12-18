/** k-means on unit vectors (cosine), silhouette score, TF-IDF cluster labels. Pure. */
import { contentWords } from "./text";

export function dot(a: Float32Array, b: Float32Array) {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}

export function normalize(v: Float32Array) {
  let n = 0;
  for (let i = 0; i < v.length; i++) n += v[i] * v[i];
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= n;
  return v;
}

export function kmeans(X: Float32Array[], k: number, seed = 1, iters = 30): { assign: Int32Array; centroids: Float32Array[] } {
  let s = seed;
  const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const n = X.length, d = X[0].length;
  // k-means++ init on cosine distance
  const centroids: Float32Array[] = [Float32Array.from(X[Math.floor(rand() * n)])];
  const dist = new Float64Array(n).fill(Infinity);
  while (centroids.length < k) {
    const c = centroids[centroids.length - 1];
    let total = 0;
    for (let i = 0; i < n; i++) {
      const dd = Math.max(0, 1 - dot(X[i], c));
      if (dd < dist[i]) dist[i] = dd;
      total += dist[i] * dist[i];
    }
    let r = rand() * total;
    let pick = 0;
    for (let i = 0; i < n; i++) {
      r -= dist[i] * dist[i];
      if (r <= 0) { pick = i; break; }
    }
    centroids.push(Float32Array.from(X[pick]));
  }
  const assign = new Int32Array(n).fill(-1);
  for (let it = 0; it < iters; it++) {
    let changed = 0;
    for (let i = 0; i < n; i++) {
      let best = 0, bs = -Infinity;
      for (let c = 0; c < k; c++) {
        const sc = dot(X[i], centroids[c]);
        if (sc > bs) { bs = sc; best = c; }
      }
      if (assign[i] !== best) { assign[i] = best; changed++; }
    }
    const sums = Array.from({ length: k }, () => new Float32Array(d));
    const counts = new Int32Array(k);
    for (let i = 0; i < n; i++) {
      const c = assign[i];
      counts[c]++;
      const sv = sums[c], x = X[i];
      for (let j = 0; j < d; j++) sv[j] += x[j];
    }
    for (let c = 0; c < k; c++) {
      if (counts[c]) centroids[c] = normalize(sums[c]);
      else centroids[c] = Float32Array.from(X[Math.floor(rand() * n)]);
    }
    if (!changed) break;
  }
  return { assign, centroids };
}

export function silhouette(X: Float32Array[], assign: Int32Array, k: number, sample = 300): number {
  const n = X.length;
  const idx: number[] = [];
  const step = Math.max(1, Math.floor(n / sample));
  for (let i = 0; i < n; i += step) idx.push(i);
  let total = 0, cnt = 0;
  for (const i of idx) {
    const sums = new Float64Array(k), counts = new Int32Array(k);
    for (const j of idx) {
      if (i === j) continue;
      sums[assign[j]] += 1 - dot(X[i], X[j]);
      counts[assign[j]]++;
    }
    const own = assign[i];
    if (!counts[own]) continue;
    const a = sums[own] / counts[own];
    let b = Infinity;
    for (let c = 0; c < k; c++) if (c !== own && counts[c]) b = Math.min(b, sums[c] / counts[c]);
    if (b === Infinity) continue;
    total += (b - a) / Math.max(a, b);
    cnt++;
  }
  return cnt ? total / cnt : -1;
}

export function labelClusters(chunks: Array<{ text: string }>, assign: Int32Array, k: number): Array<{ keywords: string[] }> {
  const tfs = Array.from({ length: k }, () => new Map<string, number>());
  const df = new Map<string, number>();
  for (let i = 0; i < chunks.length; i++) {
    const words = new Set(contentWords(chunks[i].text));
    const m = tfs[assign[i]];
    words.forEach((w) => m.set(w, (m.get(w) || 0) + 1));
  }
  tfs.forEach((m) => m.forEach((_, w) => df.set(w, (df.get(w) || 0) + 1)));
  return tfs.map((m) => {
    const arr: Array<[string, number]> = [];
    m.forEach((c, w) => {
      if (c < 2) return;
      arr.push([w, c * Math.log(1 + k / (df.get(w) || 1))]);
    });
    arr.sort((a, b) => b[1] - a[1]);
    return { keywords: arr.slice(0, 6).map((x) => x[0]) };
  });
}

