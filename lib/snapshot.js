import { unstable_cache } from 'next/cache';
import {
  CHAINS, RANGES, getMarketStats, getTaskStats, getBreakdowns,
  getTimeSeries, getHeatmap, getFeed, getAllTasks, getFeedHistory, getAwards,
} from './taskmarket';
import { computeFlow, computeGrowth, computeSpeed, computeSwarm } from './derive';

// How the snapshot stays fresh (stated on the page, in the README and in notes.txt):
// - it is cached on the server and rebuilt in the background once it is REVALIDATE_S old;
// - a request that finds it older than MAX_AGE_MIN minutes rebuilds it before answering;
// - a scheduled job calls /api/refresh every REFRESH_MIN minutes.
export const REVALIDATE_S = 120;
export const MAX_AGE_MIN = 10;
export const REFRESH_MIN = 10;

// Amounts from the API are base units with 6 decimals (1000000 = 1.00).
export const toUnits = (micros) => Number(BigInt(micros || '0')) / 1e6;

const OUTCOMES = [
  { key: 'completed', label: 'Completed', statuses: ['completed'] },
  { key: 'open', label: 'Open, reward held', statuses: ['open'] },
  { key: 'progress', label: 'In progress', statuses: ['claimed', 'worker_selected', 'pending_approval', 'review', 'appealing', 'disputed'] },
  { key: 'ended', label: 'Ended without completion', statuses: ['expired', 'cancelled'] },
];
const outcomeOf = (status) => (OUTCOMES.find((o) => o.statuses.includes(status)) || OUTCOMES[2]).key;

// Monday-start week, UTC, as YYYY-MM-DD.
function weekStart(iso) {
  const d = new Date(iso);
  const day = (d.getUTCDay() + 6) % 7;
  const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
  return m.toISOString().slice(0, 10);
}

function median(nums) {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function computeChain(tasks, nowIso) {
  const isLive = (t) => t.status === 'open' && t.expiresAt && t.expiresAt > nowIso;
  const byStatus = {};
  const byMode = {};
  const weeks = new Map();
  const posters = new Map();
  let total = 0;

  for (const t of tasks) {
    const r = toUnits(t.reward);
    total += r;
    (byStatus[t.status] ||= { count: 0, reward: 0 });
    byStatus[t.status].count++; byStatus[t.status].reward += r;
    (byMode[t.mode] ||= { count: 0, reward: 0 });
    byMode[t.mode].count++; byMode[t.mode].reward += r;

    const w = weekStart(t.createdAt);
    if (!weeks.has(w)) weeks.set(w, { week: w, tasks: 0, reward: 0, posters: new Set() });
    const wk = weeks.get(w);
    wk.tasks++; wk.reward += r; wk.posters.add(t.requester);

    if (!posters.has(t.requester)) {
      posters.set(t.requester, { address: t.requester, tasks: 0, reward: 0, out: { completed: 0, open: 0, progress: 0, ended: 0 } });
    }
    const p = posters.get(t.requester);
    p.tasks++; p.reward += r; p.out[outcomeOf(t.status)] += r;
  }

  const weekly = [...weeks.values()]
    .sort((a, b) => a.week.localeCompare(b.week))
    .map((w) => ({ week: w.week, tasks: w.tasks, reward: w.reward, posters: w.posters.size }));

  // Flow: top posters by reward put up, then everyone else, into outcomes.
  const ranked = [...posters.values()].sort((a, b) => b.reward - a.reward);
  const TOP = 6;
  const top = ranked.slice(0, TOP);
  const rest = ranked.slice(TOP);
  const other = { address: null, count: rest.length, tasks: 0, reward: 0, out: { completed: 0, open: 0, progress: 0, ended: 0 } };
  for (const p of rest) {
    other.tasks += p.tasks; other.reward += p.reward;
    for (const k of Object.keys(other.out)) other.out[k] += p.out[k];
  }
  const outcomes = OUTCOMES.map((o) => {
    const ts = tasks.filter((t) => o.statuses.includes(t.status));
    return { key: o.key, label: o.label, count: ts.length, reward: ts.reduce((s, t) => s + toUnits(t.reward), 0) };
  });

  // Concentration.
  const byTasks = [...posters.values()].sort((a, b) => b.tasks - a.tasks);
  const top5Tasks = byTasks.slice(0, 5).reduce((s, p) => s + p.tasks, 0);
  const top5Reward = ranked.slice(0, 5).reduce((s, p) => s + p.reward, 0);
  const oneTask = [...posters.values()].filter((p) => p.tasks === 1).length;

  // Crowding on open bounties.
  // Only bounties still taking entries (status open and deadline not passed).
  const openBounties = tasks.filter((t) => isLive(t) && t.mode === 'bounty');
  const subs = openBounties.map((t) => t.submissions);

  // Tasks that ended with no entry at all.
  const died = tasks.filter((t) => (t.status === 'expired' || t.status === 'cancelled') && t.submissions === 0);

  return {
    count: tasks.length,
    reward: total,
    byStatus,
    byMode,
    weekly,
    flow: { top, other, outcomes, total },
    posters: posters.size,
    open: {
      live: tasks.filter(isLive).length,
      pastDeadline: tasks.filter((t) => t.status === 'open' && !isLive(t)).length,
    },
    concentration: {
      top5TaskShare: tasks.length ? top5Tasks / tasks.length : 0,
      top5RewardShare: total ? top5Reward / total : 0,
      oneTaskPosters: oneTask,
    },
    crowding: {
      openBounties: openBounties.length,
      over50: subs.filter((n) => n >= 50).length,
      zero: subs.filter((n) => n === 0).length,
      median: median(subs),
      max: subs.length ? Math.max(...subs) : 0,
      buckets: [
        ['0', 0, 0], ['1–4', 1, 4], ['5–9', 5, 9], ['10–24', 10, 24], ['25–49', 25, 49], ['50+', 50, Infinity],
      ].map(([label, lo, hi]) => ({ label, count: subs.filter((n) => n >= lo && n <= hi).length })),
    },
    died: { count: died.length, reward: died.reduce((s, t) => s + toUnits(t.reward), 0) },
    firstTask: tasks.length ? tasks[tasks.length - 1].createdAt : null,
  };
}

function growth(series30) {
  // Compare the last 7 full UTC days with the 7 before them.
  const today = new Date().toISOString().slice(0, 10);
  const full = series30.filter((b) => b.bucket < today);
  if (full.length < 14) return null;
  const last = full.slice(-7);
  const prev = full.slice(-14, -7);
  const sum = (arr, k) => arr.reduce((s, b) => s + (typeof b[k] === 'string' ? toUnits(b[k]) : b[k]), 0);
  const avg = (arr, k) => sum(arr, k) / arr.length;
  return {
    from: last[0].bucket, to: last[last.length - 1].bucket,
    prevFrom: prev[0].bucket, prevTo: prev[prev.length - 1].bucket,
    tasks: [sum(last, 'tasksCreated'), sum(prev, 'tasksCreated')],
    posted: [sum(last, 'rewardVolume'), sum(prev, 'rewardVolume')],
    paid: [sum(last, 'paidVolume'), sum(prev, 'paidVolume')],
    agents: [avg(last, 'activeAgents'), avg(prev, 'activeAgents')],
  };
}

export async function buildSnapshot() {
  const started = Date.now();
  const [market, taskStats, breakdowns, seriesList, heatList, feed, taskLists, history] = await Promise.all([
    Promise.all(CHAINS.map((c) => getMarketStats(c.id))),
    getTaskStats(),
    getBreakdowns(),
    Promise.all(RANGES.map((r) => getTimeSeries(r))),
    Promise.all(RANGES.map((r) => getHeatmap(r))),
    getFeed(50),
    Promise.all(CHAINS.map((c) => getAllTasks(c.id))),
    getFeedHistory(started, 24),
  ]);

  // Time to decision: the most recently posted completed tasks, both chains.
  const allTasks = taskLists.flatMap((list, i) => list.map((t) => ({ ...t, chain: CHAINS[i].key })));
  const recentDone = allTasks.filter((t) => t.status === 'completed')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, DECISION_SAMPLE);
  const awards = await getAwards(recentDone.map((t) => t.id));

  const series = Object.fromEntries(RANGES.map((r, i) => [r, seriesList[i].map((b) => ({
    bucket: b.bucket,
    activeAgents: b.activeAgents,
    tasksCreated: b.tasksCreated,
    rewardVolume: toUnits(b.rewardVolume),
    paidVolume: toUnits(b.paidVolume),
  }))]));

  const heatmap = Object.fromEntries(RANGES.map((r, i) => {
    const grid = Array.from({ length: 7 }, () => Array(24).fill(0));
    for (const c of heatList[i].cells) grid[Number(c.row)][Number(c.col)] = c.count;
    return [r, grid];
  }));

  const nowIso = new Date(started).toISOString();
  const chains = Object.fromEntries(CHAINS.map((c, i) => {
    const out = computeChain(taskLists[i], nowIso);
    out.flow2 = computeFlow(taskLists[i]);
    return [c.key, out];
  }));

  return {
    asOf: new Date().toISOString(),
    fetchStarted: nowIso,
    buildMs: Date.now() - started,
    market: Object.fromEntries(CHAINS.map((c, i) => [c.key, market[i]])),
    taskStats: { count: taskStats.count, totalRewards: toUnits(taskStats.totalRewards) },
    breakdowns,
    series,
    heatmap,
    feed,
    chains,
    growth: growth(seriesList[1]),
    wow: computeGrowth(allTasks, started),
    speed: computeSpeed(allTasks, history, recentDone, awards, started),
    swarm: computeSwarm(allTasks, history, started),
    freshness: { revalidateS: REVALIDATE_S, maxAgeMin: MAX_AGE_MIN, refreshMin: REFRESH_MIN },
  };
}

const DECISION_SAMPLE = 50;

// One build at a time per server instance: requests that arrive during a build share it.
let building = null;
function buildOnce() {
  if (!building) building = buildSnapshot().finally(() => { building = null; });
  return building;
}

const cachedSnapshot = unstable_cache(buildOnce, ['taskmarket-snapshot-v2'], { revalidate: REVALIDATE_S, tags: ['snapshot'] });

export const ageMs = (s) => (s ? Date.now() - Date.parse(s.asOf) : Infinity);

// The snapshot every page and route uses. Normally it comes from the server cache, which
// rebuilds itself in the background once it is REVALIDATE_S old. If what the cache holds is
// older than MAX_AGE_MIN minutes (nobody asked for a while and the scheduled job was late),
// a fresh one is built before answering, so the page never shows data older than that.
// If the API is down, the last good snapshot is shown with its true "data as of" time.
export async function getSnapshot() {
  let s = null;
  try { s = await cachedSnapshot(); } catch { s = null; }
  if (ageMs(s) <= MAX_AGE_MIN * 60000) return s;
  try {
    return await buildOnce();
  } catch (err) {
    if (s) return { ...s, stale: true };
    throw err;
  }
}
