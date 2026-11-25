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
  { path: '/api/stats/activity-feed?limit=50', use: 'Live activity feed (re-read every 60 seconds)' },
  { path: '/api/tasks?chainId={4217|8453}&sort=newest&limit=100&cursor=…', use: 'Every public task on each chain, all pages: posters per week, flows, per-chain splits' },
];

async function get(path, params = {}) {
  const url = new URL(path, API_BASE);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }
  let lastError;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error(`${url.pathname} answered ${res.status}`);
      return await res.json();
    } catch (err) {
      lastError = err;
      await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
    }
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
      });
    }
    if (!d.hasMore || !d.nextCursor) break;
    cursor = d.nextCursor;
  }
  return out;
}
