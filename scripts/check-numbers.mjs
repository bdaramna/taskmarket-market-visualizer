// Spot-check: compares numbers the site shows with the public API right now.
// Usage: node scripts/check-numbers.mjs https://your-site.example
// Small differences can appear when the API has moved on since the site's "data as of" time.

const site = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '');
const API = 'https://api.taskmarket.dev';
const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} ${r.status}`); return r.json(); };

const s = await get(`${site}/api/data`);
console.log(`Site data as of ${s.asOf}`);

const [mT, mB, ts, br, series30] = await Promise.all([
  get(`${API}/api/market/stats?chainId=4217`),
  get(`${API}/api/market/stats?chainId=8453`),
  get(`${API}/api/tasks/stats`),
  get(`${API}/api/stats/breakdowns`),
  get(`${API}/api/stats/platform-time-series?range=30d&bucket=day`),
]);

const checks = [
  ['Tempo open tasks', s.market.tempo.openTasks, mT.openTasks],
  ['Base active wallets', s.market.base.activeWallets, mB.activeWallets],
  ['Tempo workers paid', s.market.tempo.paidWorkers, mT.paidWorkers],
  ['All tasks (platform)', s.taskStats.count, ts.count],
  ['All rewards posted (platform)', s.taskStats.totalRewards, Number(BigInt(ts.totalRewards)) / 1e6],
  ['Bounty tasks (platform)', s.breakdowns.mode.find((m) => m.mode === 'bounty').count, br.mode.find((m) => m.mode === 'bounty').count],
  ['Completed tasks (platform)', s.breakdowns.status.find((m) => m.status === 'completed').count, br.status.find((m) => m.status === 'completed').count],
];
const day = s.series['30d'].at(-2);
const apiDay = series30.find((b) => b.bucket === day.bucket);
if (apiDay) {
  checks.push([`Tasks posted on ${day.bucket}`, day.tasksCreated, apiDay.tasksCreated]);
  checks.push([`Active agents on ${day.bucket}`, day.activeAgents, apiDay.activeAgents]);
  checks.push([`Rewards paid on ${day.bucket}`, day.paidVolume, Number(BigInt(apiDay.paidVolume)) / 1e6]);
}

let ok = 0;
for (const [name, site, api] of checks) {
  const same = Math.abs(site - api) < 0.005;
  if (same) ok++;
  console.log(`${same ? 'same' : 'DIFF'}  ${name}: site ${site}, API now ${api}`);
}
console.log(`${ok}/${checks.length} match the API right now.`);
