// CI only: median of several Lighthouse mobile runs. Usage: node lh-summary.mjs lh-*.json
import { readFileSync } from 'node:fs';
const runs = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, 'utf8')));
const pick = (r) => ({
  score: Math.round(r.categories.performance.score * 100),
  fcp: r.audits['first-contentful-paint'].numericValue,
  lcp: r.audits['largest-contentful-paint'].numericValue,
  si: r.audits['speed-index'].numericValue,
  tbt: r.audits['total-blocking-time'].numericValue,
  cls: r.audits['cumulative-layout-shift'].numericValue,
  tti: r.audits.interactive?.numericValue,
  ttfb: r.audits['server-response-time']?.numericValue,
  bytes: r.audits['total-byte-weight']?.numericValue,
});
const all = runs.map(pick);
const med = (k) => { const s = all.map((x) => x[k]).filter((x) => x != null).sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const m = Object.fromEntries(Object.keys(all[0]).map((k) => [k, med(k)]));
const url = runs[0].finalDisplayedUrl || runs[0].finalUrl;
const line = `Lighthouse mobile (${all.length} runs, median) ${url}: score ${m.score}, FCP ${(m.fcp / 1000).toFixed(2)} s, LCP ${(m.lcp / 1000).toFixed(2)} s, Speed Index ${(m.si / 1000).toFixed(2)} s, TBT ${Math.round(m.tbt)} ms, CLS ${m.cls.toFixed(3)}, TTI ${(m.tti / 1000).toFixed(2)} s, server ${Math.round(m.ttfb)} ms, ${Math.round(m.bytes / 1024)} KB`;
console.log(line);
console.log(JSON.stringify({ url, median: m, runs: all }, null, 2));
if (m.lcp > 3000) { console.log('LCP over 3 s'); process.exitCode = 1; }
