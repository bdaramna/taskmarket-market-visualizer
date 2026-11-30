// Pure functions that turn API records into the derived views. No fetching here, so every
// figure can be re-worked from the same API answers (see scripts/check-numbers.mjs).
import { shortAddr } from './format.js';

const units = (micros) => Number(BigInt(micros || '0')) / 1e6;
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

const PROGRESS = ['claimed', 'worker_selected', 'pending_approval', 'review', 'appealing', 'disputed'];
const ENDED = ['expired', 'cancelled'];

export function quantile(sorted, q) {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}
const summary = (vals) => {
  const s = [...vals].sort((a, b) => a - b);
  return { n: s.length, p25: quantile(s, 0.25), median: quantile(s, 0.5), p75: quantile(s, 0.75), p90: quantile(s, 0.9) };
};

// Money flow for one chain: every public task's reward, from the poster who put it up to
// the wallet that won it. A completed task's whole reward is credited to its primary award
// (primaryAward.workerAddress in /api/tasks); tasks not completed go to "not paid yet" or
// "ended unpaid".
export function computeFlow(tasks, TOPP = 6, TOPW = 6) {
  const posters = new Map();
  const winners = new Map();
  let total = 0, paid = 0, completed = 0, multi = 0;
  for (const t of tasks) {
    const r = units(t.reward);
    total += r;
    const p = posters.get(t.requester) || { address: t.requester, reward: 0, tasks: 0 };
    p.reward += r; p.tasks++; posters.set(t.requester, p);
    if (t.status === 'completed' && t.winner) {
      completed++; paid += r;
      if (t.awards > 1) multi++;
      const w = winners.get(t.winner) || { address: t.winner, reward: 0, tasks: 0 };
      w.reward += r; w.tasks++; winners.set(t.winner, w);
    }
  }
  const rp = [...posters.values()].sort((a, b) => b.reward - a.reward || a.address.localeCompare(b.address));
  const rw = [...winners.values()].sort((a, b) => b.reward - a.reward || a.address.localeCompare(b.address));
  const topP = rp.slice(0, TOPP), topW = rw.slice(0, TOPW);
  const pIdx = new Map(topP.map((p, i) => [p.address, i]));
  const wIdx = new Map(topW.map((w, i) => [w.address, i]));

  const left = topP.map((p) => ({ id: p.address, label: shortAddr(p.address), value: p.reward, tasks: p.tasks }));
  const restP = rp.slice(TOPP);
  left.push({ id: 'other', label: `${restP.length} other posters`, short: `${restP.length} others`, value: restP.reduce((s, p) => s + p.reward, 0), tasks: restP.reduce((s, p) => s + p.tasks, 0), count: restP.length });

  const right = topW.map((w) => ({ id: w.address, kind: 'winner', label: shortAddr(w.address), value: w.reward, tasks: w.tasks }));
  const restW = rw.slice(TOPW);
  right.push({ id: 'others', kind: 'others', label: `${restW.length} other winners`, short: `${restW.length} others`, value: restW.reduce((s, w) => s + w.reward, 0), tasks: restW.reduce((s, w) => s + w.tasks, 0), count: restW.length });
  right.push({ id: 'pending', kind: 'pending', label: 'Not paid yet', hint: 'open or in progress', value: 0, tasks: 0 });
  right.push({ id: 'ended', kind: 'ended', label: 'Ended unpaid', hint: 'expired or cancelled', value: 0, tasks: 0 });
  right.push({ id: 'nowinner', kind: 'ended', label: 'Completed, no award listed', value: 0, tasks: 0 });
  const rIdx = Object.fromEntries(right.map((r, i) => [r.id, i]));

  const edges = new Map();
  for (const t of tasks) {
    const r = units(t.reward);
    const li = pIdx.has(t.requester) ? pIdx.get(t.requester) : left.length - 1;
    let ri;
    if (t.status === 'completed') ri = t.winner ? (wIdx.has(t.winner) ? wIdx.get(t.winner) : rIdx.others) : rIdx.nowinner;
    else if (ENDED.includes(t.status)) ri = rIdx.ended;
    else ri = rIdx.pending;
    if (ri >= rIdx.pending) { right[ri].value += r; right[ri].tasks++; }
    const k = `${li}|${ri}`;
    const e = edges.get(k) || { l: li, r: ri, v: 0, n: 0 };
    e.v += r; e.n++; edges.set(k, e);
  }
  const keep = right.map((r) => r.tasks > 0 || r.value > 0);
  const remap = []; let j = 0;
  keep.forEach((k, i) => { remap[i] = k ? j++ : -1; });
  return {
    left: left.filter((l) => l.tasks > 0),
    right: right.filter((_, i) => keep[i]),
    edges: [...edges.values()].filter((e) => remap[e.r] >= 0).map((e) => ({ ...e, r: remap[e.r] })),
    total, paid, completed, multiAward: multi, winners: winners.size, posters: posters.size,
    topWinnersShare: paid ? topW.reduce((s, w) => s + w.reward, 0) / paid : 0,
  };
}

// What grew: the last 7 days (7 x 24 h ending at the snapshot) against the 7 days before,
// from each task's createdAt in the public task lists.
export function computeGrowth(allTasks, nowMs) {
  const curFrom = nowMs - 7 * DAY, prevFrom = nowMs - 14 * DAY;
  const win = (t) => { const c = Date.parse(t.createdAt); return c >= curFrom && c < nowMs ? 'cur' : c >= prevFrom && c < curFrom ? 'prev' : null; };
  const blank = () => ({ cur: { tasks: 0, reward: 0 }, prev: { tasks: 0, reward: 0 } });

  const byMode = {}, byChain = {}, byPoster = new Map(), firstSeen = new Map();
  const chainSets = {};
  for (const t of allTasks) {
    const key = t.requester;
    const c = Date.parse(t.createdAt);
    if (!firstSeen.has(key) || firstSeen.get(key) > c) firstSeen.set(key, c);
    const w = win(t);
    if (!w) continue;
    const r = units(t.reward);
    (byMode[t.mode] ||= blank())[w].tasks++; byMode[t.mode][w].reward += r;
    (byChain[t.chain] ||= blank())[w].tasks++; byChain[t.chain][w].reward += r;
    const cs = (chainSets[t.chain] ||= { cur: { p: new Set(), w: new Set() }, prev: { p: new Set(), w: new Set() } });
    cs[w].p.add(t.requester);
    if (t.status === 'completed' && t.winner) cs[w].w.add(t.winner);
    const pk = `${t.chain}|${t.requester}`;
    const p = byPoster.get(pk) || { chain: t.chain, address: t.requester, ...blank() };
    p[w].tasks++; p[w].reward += r; byPoster.set(pk, p);
  }
  for (const [chain, sets] of Object.entries(chainSets)) {
    byChain[chain].cur.posters = sets.cur.p.size; byChain[chain].prev.posters = sets.prev.p.size;
    byChain[chain].cur.winners = sets.cur.w.size; byChain[chain].prev.winners = sets.prev.w.size;
  }
  const posters = [...byPoster.values()];
  const movers = posters
    .map((p) => ({ chain: p.chain, label: shortAddr(p.address), cur: p.cur, prev: p.prev, delta: p.cur.reward - p.prev.reward, isNew: firstSeen.get(p.address) >= curFrom }))
    .sort((a, b) => b.delta - a.delta || b.cur.tasks - a.cur.tasks).slice(0, 6);
  const fallers = posters
    .map((p) => ({ chain: p.chain, label: shortAddr(p.address), cur: p.cur, prev: p.prev, delta: p.cur.reward - p.prev.reward }))
    .filter((p) => p.delta < 0).sort((a, b) => a.delta - b.delta).slice(0, 3);
  const newPosters = [...firstSeen.entries()].filter(([, c]) => c >= curFrom && c < nowMs).map(([a]) => a);
  const newSet = new Set(newPosters);
  const newReward = allTasks.filter((t) => newSet.has(t.requester) && win(t) === 'cur').reduce((s, t) => s + units(t.reward), 0);
  const activeCur = new Set(posters.filter((p) => p.cur.tasks).map((p) => p.address));
  const activePrev = new Set(posters.filter((p) => p.prev.tasks).map((p) => p.address));
  const returning = [...activeCur].filter((a) => activePrev.has(a)).length;

  // Tasks posted per Monday-start UTC week, by mode, last 8 weeks.
  const weekOf = (ms) => { const d = new Date(ms); const day = (d.getUTCDay() + 6) % 7; return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day); };
  const thisWeek = weekOf(nowMs);
  const weeks = Array.from({ length: 8 }, (_, i) => thisWeek - (7 - i) * 7 * DAY);
  const modes = [...new Set(allTasks.map((t) => t.mode))].sort();
  const weekly = weeks.map((w) => {
    const row = { week: new Date(w).toISOString().slice(0, 10) };
    for (const m of modes) row[m] = 0;
    return row;
  });
  for (const t of allTasks) {
    const i = weeks.indexOf(weekOf(Date.parse(t.createdAt)));
    if (i >= 0) weekly[i][t.mode] = (weekly[i][t.mode] || 0) + 1;
  }
  return {
    from: new Date(curFrom).toISOString(), prevFrom: new Date(prevFrom).toISOString(), to: new Date(nowMs).toISOString(),
    byMode, byChain, movers, fallers,
    newPosters: newPosters.length, newPosterReward: newReward,
    activePosters: [activeCur.size, activePrev.size], returning,
    weekly, modes,
  };
}

const RESPONSE = new Set(['task_submitted', 'task_claimed', 'task_pitched', 'bid_placed']);

// Time to first entry: tasks posted inside the feed window, from createdAt to the first
// entry, claim, pitch or bid in the activity feed. Time to decision: the most recently
// posted completed tasks, from createdAt to the primary award's settledAt.
export function computeSpeed(allTasks, history, recentDone, awards, nowMs) {
  const byId = new Map(allTasks.map((t) => [t.id, t]));
  const firstResp = new Map();
  for (const e of history.events) {
    if (!RESPONSE.has(e.type)) continue;
    const ts = Date.parse(e.timestamp);
    if (!firstResp.has(e.taskId) || firstResp.get(e.taskId) > ts) firstResp.set(e.taskId, ts);
  }
  const posted = allTasks.filter((t) => { const c = Date.parse(t.createdAt); return c >= history.startMs && c <= nowMs; });
  const waits = [], dots = [], waiting = [];
  const byMode = {};
  for (const t of posted) {
    const c = Date.parse(t.createdAt);
    const f = firstResp.get(t.id);
    if (f != null && f >= c) {
      const m = (f - c) / 60000;
      waits.push(m);
      dots.push({ m: Math.round(m * 10) / 10, mode: t.mode, chain: t.chain, reward: units(t.reward) });
      (byMode[t.mode] ||= []).push(m);
    } else {
      waiting.push({ ageMin: Math.round((nowMs - c) / 60000), mode: t.mode, chain: t.chain, status: t.status });
    }
  }
  const BUCKETS = [['under 1 min', 0, 1], ['1–5 min', 1, 5], ['5–15 min', 5, 15], ['15–60 min', 15, 60], ['1–6 h', 60, 360], ['over 6 h', 360, Infinity]];
  const firstEntry = {
    windowFrom: new Date(history.startMs).toISOString(),
    events: history.events.length,
    posted: posted.length,
    ...summary(waits),
    within5: waits.filter((m) => m < 5).length,
    buckets: BUCKETS.map(([label, lo, hi]) => ({ label, count: waits.filter((m) => m >= lo && m < hi).length })),
    none: waiting.length,
    noneOver1h: waiting.filter((w) => w.ageMin >= 60).length,
    byMode: Object.fromEntries(Object.entries(byMode).map(([k, v]) => [k, summary(v)])),
    dots: dots.slice(0, 400),
  };

  const aw = new Map(awards.map((a) => [a.id, a]));
  const hours = [], ddots = [];
  for (const t of recentDone) {
    const a = aw.get(t.id);
    if (!a || !a.settledAt) continue;
    const h = (Date.parse(a.settledAt) - Date.parse(t.createdAt)) / HOUR;
    if (h < 0) continue;
    hours.push(h);
    ddots.push({ h: Math.round(h * 100) / 100, mode: t.mode, chain: t.chain, reward: units(t.reward), entries: t.submissions });
  }
  const DB = [['under 1 h', 0, 1], ['1–6 h', 1, 6], ['6–24 h', 6, 24], ['1–3 days', 24, 72], ['over 3 days', 72, Infinity]];
  const created = recentDone.map((t) => t.createdAt).sort();
  const decision = {
    sample: recentDone.length,
    ...summary(hours),
    postedFrom: created[0] || null, postedTo: created.at(-1) || null,
    buckets: DB.map(([label, lo, hi]) => ({ label, count: hours.filter((h) => h >= lo && h < hi).length })),
    dots: ddots,
  };
  return { firstEntry, decision };
}

// The swarm: entries arriving on the busiest open tasks over the feed window.
export function computeSwarm(allTasks, history, nowMs, TOP = 6) {
  const nowIso = new Date(nowMs).toISOString();
  const live = new Map(allTasks.filter((t) => t.status === 'open' && t.expiresAt && t.expiresAt > nowIso).map((t) => [t.id, t]));
  const per = new Map();
  const titles = new Map();
  const hourly = Array(24).fill(0);
  const wallets = new Set();
  let entries = 0;
  const tasksHit = new Set();
  for (const e of history.events) {
    if (e.taskTitle && !titles.has(e.taskId)) titles.set(e.taskId, e.taskTitle);
    if (e.type !== 'task_submitted') continue;
    const ts = Date.parse(e.timestamp);
    entries++; wallets.add(e.actor.toLowerCase()); tasksHit.add(e.taskId);
    const bin = 23 - Math.min(23, Math.floor((nowMs - ts) / HOUR));
    if (bin >= 0) hourly[bin]++;
    if (!live.has(e.taskId)) continue;
    const list = per.get(e.taskId) || [];
    list.push({ ts, a: e.actor.toLowerCase() });
    per.set(e.taskId, list);
  }
  const ranked = [...per.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).slice(0, TOP);
  const tasks = ranked.map(([id, list]) => {
    const t = live.get(id);
    const sorted = list.sort((a, b) => a.ts - b.ts);
    const distinct = new Set(sorted.map((x) => x.a));
    const title = (titles.get(id) || t.code || id).replace(/\s+/g, ' ').trim();
    return {
      id, code: t.code, chain: t.chain, mode: t.mode, reward: units(t.reward),
      title: title.length > 72 ? `${title.slice(0, 70)}…` : title,
      totalEntries: t.submissions, createdAt: t.createdAt, expiresAt: t.expiresAt,
      entries24h: sorted.length, wallets: distinct.size,
      // Minutes before the snapshot, oldest first; addresses shortened.
      dots: sorted.slice(-240).map((x) => ({ m: Math.round((nowMs - x.ts) / 6000) / 10, a: shortAddr(x.a) })),
      lastMin: Math.round((nowMs - sorted.at(-1).ts) / 60000),
    };
  });
  return {
    windowFrom: new Date(history.startMs).toISOString(),
    entries, wallets: wallets.size, tasks: tasksHit.size, liveOpen: live.size,
    hourly, top: tasks,
  };
}
