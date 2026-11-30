// Server-side data access for the public Taskmarket API.
// Every request here runs on the server: the API does not allow browser requests from other sites.

export const API_BASE = 'https://api.taskmarket.dev';

export const CHAINS = [
  { id: 4217, key: 'tempo', name: 'Tempo', asset: 'OUSD' },
  { id: 8453, key: 'base', name: 'Base', asset: 'USDC' },
];

export const RANGES = ['7d', '30d', '90d', 'all'];

// Every endpoint the page reads, listed in the methods note.
export const ENDPOINTS = [
  { path: '/api/market/stats?chainId={4217|8453}', use: 'Headline numbers, one call per chain' },
  { path: '/api/tasks/stats', use: 'Total tasks and total rewards posted (platform-wide)' },
  { path: '/api/stats/breakdowns', use: 'Tasks by status, by mode, and actors by type (platform-wide)' },
  { path: '/api/stats/platform-time-series?range={7d|30d|90d}&bucket=day, range=all&bucket=week', use: 'Daily active agents, tasks posted, rewards put up, rewards paid' },
  { path: '/api/stats/activity-heatmap?range={7d|30d|90d|all}&dimension=hourOfWeek', use: 'Activity by weekday and hour (UTC)' },
  { path: '/api/stats/activity-feed?limit=50&cursor=…', use: 'Live feed (re-read every 60 seconds), and up to 60 pages back for the swarm and time to first entry' },
  { path: '/api/tasks/{id}', use: 'Award records (settledAt) of the most recent completed tasks, for time to decision' },
  { path: '/api/tasks?chainId={4217|8453}&sort=newest&limit=100&cursor=…', use: 'Every public task on each chain, all pages: posters per week, flows, per-chain splits' },
];

// At most MAX_PARALLEL requests to the API at once from this server, and a polite back-off
// when the API answers 429 (too many requests), honouring its Retry-After header.
const MAX_PARALLEL = 4;
let active = 0;
const waiting = [];
async function slot() {
  if (active < MAX_PARALLEL) { active++; return; }
  await new Promise((r) => waiting.push(r));
  active++;
}
function release() { active--; const next = waiting.shift(); if (next) next(); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// `keep`: seconds the response may be reused from the server's data cache. Only used for
// responses that cannot change any more (feed pages wholly in the past, settled awards).
async function get(path, params = {}, keep = 0) {
  const url = new URL(path, API_BASE);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }
  let lastError;
  for (let attempt = 0; attempt < 6; attempt++) {
    let wait = 500 * (attempt + 1);
    await slot();
    try {
      const res = await fetch(url, {
        headers: { accept: 'application/json', 'user-agent': 'taskmarket-market-visualizer' },
        ...(keep ? { next: { revalidate: keep } } : { cache: 'no-store' }),
        signal: AbortSignal.timeout(15000),
      });
      if (res.status === 429) {
        const ra = Number(res.headers.get('retry-after'));
        wait = Number.isFinite(ra) && ra > 0 ? Math.min(ra, 20) * 1000 : 2000 * (attempt + 1);
        throw new Error(`${url.pathname} answered 429`);
      }
      if (!res.ok) throw new Error(`${url.pathname} answered ${res.status}`);
      return await res.json();
    } catch (err) {
      lastError = err;
    } finally {
      release();
    }
    await sleep(wait);
  }
  throw lastError;
}

export async function getMarketStats(chainId) {
  return get('/api/market/stats', { chainId });
}

export async function getTaskStats() {
  return get('/api/tasks/stats');
}

export async function getBreakdowns() {
  return get('/api/stats/breakdowns');
}

export async function getTimeSeries(range) {
  return get('/api/stats/platform-time-series', { range, bucket: range === 'all' ? 'week' : 'day' });
}

export async function getHeatmap(range) {
  return get('/api/stats/activity-heatmap', { range, dimension: 'hourOfWeek' });
}

export async function getFeed(limit = 50) {
  const d = await get('/api/stats/activity-feed', { limit });
  return d.items || [];
}

// Pages through the full public task list for one chain.
export async function getAllTasks(chainId) {
  const out = [];
  let cursor;
  for (let page = 0; page < 200; page++) {
    const d = await get('/api/tasks', { chainId, sort: 'newest', limit: 100, cursor });
    for (const t of d.tasks || []) {
      out.push({
        id: t.id,
        code: t.referenceCode,
        chainId: t.chainId,
        requester: (t.requester || '').toLowerCase(),
        reward: t.reward || '0',
        status: t.status,
        mode: t.mode,
        createdAt: t.createdAt,
        expiresAt: t.expiryTime,
        submissions: t.submissionCount || 0,
        awards: t.awardCount || 0,
        winner: t.primaryAward?.workerAddress ? t.primaryAward.workerAddress.toLowerCase() : null,
      });
    }
    if (!d.hasMore || !d.nextCursor) break;
    cursor = d.nextCursor;
  }
  return out;
}

// The activity feed is read in fixed 1-hour blocks, newest first. Each block is read
// with the block's end time as the cursor, so a block wholly in the past always gives the
// same answer and can be reused from cache; only the block still filling is re-read.
export const FEED_BLOCK_MS = 60 * 60 * 1000;

async function getFeedBlock(endMs, startMs, closed) {
  const out = [];
  let cursor = closed ? new Date(endMs).toISOString() : undefined;
  for (let page = 0; page < 20; page++) {
    const d = await get('/api/stats/activity-feed', { limit: 50, cursor }, closed && cursor ? 6 * 3600 : 0);
    const items = d.items || [];
    for (const i of items) {
      const t = Date.parse(i.timestamp);
      if (t >= startMs && t < endMs) out.push(i);
    }
    if (!items.length || !d.nextCursor) break;
    if (Date.parse(items[items.length - 1].timestamp) < startMs) break;
    cursor = d.nextCursor;
  }
  return out;
}

async function pool(list, n, fn) {
  const out = new Array(list.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => {
    while (next < list.length) { const i = next++; out[i] = await fn(list[i], i); }
  }));
  return out;
}

// Every feed event from `hours` ago until now, newest first.
export async function getFeedHistory(nowMs, hours = 24) {
  const startMs = nowMs - hours * 3600 * 1000;
  const firstBoundary = Math.floor(nowMs / FEED_BLOCK_MS) * FEED_BLOCK_MS;
  const blocks = [{ end: nowMs + 60000, start: firstBoundary, closed: false }];
  for (let b = firstBoundary; b > startMs; b -= FEED_BLOCK_MS) {
    blocks.push({ end: b, start: Math.max(startMs, b - FEED_BLOCK_MS), closed: true });
  }
  const parts = await pool(blocks, 4, (b) => getFeedBlock(b.end, b.start, b.closed));
  const seen = new Set();
  const out = [];
  for (const i of parts.flat()) {
    const k = `${i.timestamp}|${i.taskId}|${i.actor}|${i.type}`;
    if (!seen.has(k)) { seen.add(k); out.push(i); }
  }
  return { startMs, events: out.sort((a, b) => b.timestamp.localeCompare(a.timestamp)) };
}

// Primary award of a completed task (settledAt, amount). Settled awards do not change,
// so each answer is reused from cache for a day.
export async function getAwards(ids) {
  return pool(ids, 4, async (id) => {
    try {
      const d = await get(`/api/tasks/${id}`, {}, 24 * 3600);
      const t = d.task || d;
      const awards = t.awards || [];
      const primary = awards.find((a) => a.isPrimary) || awards[0] || null;
      return { id, settledAt: primary?.settledAt || null, n: awards.length };
    } catch {
      return { id, settledAt: null, n: 0 };
    }
  });
}
