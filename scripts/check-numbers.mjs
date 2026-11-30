// Checks the numbers a deployed page DISPLAYS against the public API, worked out again here
// from scratch. Every checked number on the page carries data-n (what it is) and data-v
// (its raw value); the script also checks that the text shown is that value, formatted.
//
// Usage: node scripts/check-numbers.mjs https://your-site.example [--min 20] [--tries 3]
// Exit code 0 only if at least --min numbers were compared and all of them match on one try.
// The API moves on, so the script first asks the site to refresh (/api/refresh), then reads
// the page and the API at the same moment, and tries again after a minute if a number moved.

const args = process.argv.slice(2);
const site = (args.find((a) => !a.startsWith('--')) || 'http://localhost:3000').replace(/\/$/, '');
const opt = (name, d) => { const i = args.indexOf(`--${name}`); return i >= 0 ? Number(args[i + 1]) : d; };
const MIN = opt('min', 20), TRIES = opt('tries', 3);
const API = 'https://api.taskmarket.dev';
const UA = { 'user-agent': 'taskmarket-visualizer-check', accept: 'application/json' };

// Polite: one request at a time, and on 429 (too many requests) wait as the API asks.
async function get(u, json = true) {
  for (let i = 0; i < 7; i++) {
    let wait = 1000 * (i + 1);
    try {
      const r = await fetch(u, { headers: UA, cache: 'no-store' });
      if (r.status === 429) {
        const ra = Number(r.headers.get('retry-after'));
        wait = Number.isFinite(ra) && ra > 0 ? Math.min(ra, 30) * 1000 : 5000 * (i + 1);
        throw new Error(`${u} answered 429`);
      }
      if (!r.ok) throw new Error(`${u} answered ${r.status}`);
      return json ? r.json() : r.text();
    } catch (e) { if (i === 6) throw e; await new Promise((r) => setTimeout(r, wait)); }
  }
}
const units = (m) => Number(BigInt(m || '0')) / 1e6;

async function allTasks(chainId) {
  const out = [];
  let cursor;
  for (let p = 0; p < 200; p++) {
    const d = await get(`${API}/api/tasks?chainId=${chainId}&sort=newest&limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
    out.push(...(d.tasks || []));
    if (!d.hasMore || !d.nextCursor) break;
    cursor = d.nextCursor;
  }
  return out;
}

function shown(html) {
  const out = [];
  const re = /<(\w+)\s([^>]*data-n="[^"]+"[^>]*)>([^<]*)</g;
  let m;
  while ((m = re.exec(html))) {
    const attrs = m[2];
    const n = /data-n="([^"]+)"/.exec(attrs)[1];
    const v = /data-v="([^"]*)"/.exec(attrs)?.[1];
    if (v === undefined || v === '') continue;
    out.push({ key: n, value: Number(v), text: m[3].trim() });
  }
  return out;
}

async function apiTruth(keys) {
  const need = (p) => keys.some((k) => k.startsWith(p));
  // Fast-moving numbers first, then the slower full task lists.
  const mT = await get(`${API}/api/market/stats?chainId=4217`);
  const mB = await get(`${API}/api/market/stats?chainId=8453`);
  const ts = await get(`${API}/api/tasks/stats`);
  const br = await get(`${API}/api/stats/breakdowns`);
  const tT = need('chain.') || need('flow.') ? await allTasks(4217) : [];
  const tB = need('chain.') || need('flow.') ? await allTasks(8453) : [];
  const truth = {};
  for (const [c, m] of [['tempo', mT], ['base', mB]]) for (const [k, v] of Object.entries(m)) if (typeof v === 'number') truth[`market.${c}.${k}`] = v;
  truth['taskStats.count'] = ts.count;
  truth['taskStats.totalRewards'] = units(ts.totalRewards);
  for (const x of br.mode) truth[`breakdowns.mode.${x.mode}`] = x.count;
  for (const x of br.status) truth[`breakdowns.status.${x.status}`] = x.count;
  for (const [c, list] of [['tempo', tT], ['base', tB]]) {
    truth[`chain.${c}.count`] = list.length;
    truth[`chain.${c}.reward`] = list.reduce((s, t) => s + units(t.reward), 0);
    truth[`chain.${c}.posters`] = new Set(list.map((t) => (t.requester || '').toLowerCase())).size;
    const done = list.filter((t) => t.status === 'completed' && t.primaryAward?.workerAddress);
    truth[`flow.${c}.paid`] = done.reduce((s, t) => s + units(t.reward), 0);
    truth[`flow.${c}.winners`] = new Set(done.map((t) => t.primaryAward.workerAddress.toLowerCase())).size;
  }
  for (const k of keys.filter((x) => x.startsWith('swarm.'))) {
    const id = k.split('.')[1];
    const d = await get(`${API}/api/tasks/${id}`);
    truth[k] = (d.task || d).submissionCount;
  }
  return truth;
}

const textMatches = (text, v) => {
  const num = Number(text.replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(num) && (Math.abs(num - v) < 0.005 || Math.abs(num - Math.round(v)) < 0.5);
};

let best = null;
for (let attempt = 1; attempt <= TRIES; attempt++) {
  try { const r = await get(`${site}/api/refresh`); console.log(`refresh: ${JSON.stringify(r)}`); } catch (e) { console.log(`refresh failed: ${e.message}`); }
  const html = await get(`${site}/`, false);
  const asOf = /data-asof="([^"]+)"/.exec(html)?.[1];
  const items = shown(html);
  const truth = await apiTruth(items.map((i) => i.key));
  const rows = items.map((i) => {
    const api = truth[i.key];
    const same = api !== undefined && Math.abs(i.value - api) < 0.005;
    return { ...i, api, same, fmtOk: textMatches(i.text, i.value) };
  }).filter((r) => r.api !== undefined);
  const ok = rows.filter((r) => r.same && r.fmtOk).length;
  console.log(`\nTry ${attempt}: page data as of ${asOf}, API read at ${new Date().toISOString()}`);
  for (const r of rows) console.log(`${r.same && r.fmtOk ? 'same' : 'DIFF'}  ${r.key}: page shows "${r.text}" (${r.value}), API now ${r.api}${r.fmtOk ? '' : '  [text does not match value]'}`);
  console.log(`${ok}/${rows.length} displayed numbers match the API.`);
  if (!best || ok > best.ok) best = { ok, n: rows.length };
  if (rows.length >= MIN && ok === rows.length) { console.log(`PASS: ${ok} numbers checked (minimum ${MIN}).`); process.exit(0); }
  if (attempt < TRIES) await new Promise((r) => setTimeout(r, 65000));
}
console.log(`FAIL: best try matched ${best.ok}/${best.n} (minimum ${MIN}, all must match).`);
process.exit(1);
