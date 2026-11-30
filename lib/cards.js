// Text and live numbers for each view's share card and link description.
import { fmtInt, fmtMoney, fmtPct } from './format.js';

const fmtMin = (m) => (m == null ? '–' : m < 1 ? `${Math.round(m * 60)} s` : m < 60 ? `${m.toFixed(1)} min` : `${(m / 60).toFixed(1)} h`);
const fmtH = (h) => (h == null ? '–' : h < 48 ? `${h.toFixed(1)} h` : `${(h / 24).toFixed(1)} d`);

export function cardText(view, s) {
  const t = s.chains.tempo, b = s.chains.base;
  const f = s.speed.firstEntry, d = s.speed.decision, w = s.wow, sw = s.swarm;
  const bounty = w.byMode.bounty || { cur: { tasks: 0 }, prev: { tasks: 0 } };
  const pct = (cur, prev) => (prev ? `${cur >= prev ? '+' : ''}${(((cur - prev) / prev) * 100).toFixed(0)}%` : 'new');
  const cards = {
    flow: {
      pre: 'Where the', word: 'money', post: 'goes.', line: 'From the wallets that post work to the wallets that win it',
      stats: [
        [`${fmtMoney(t.flow2.paid, 0)}`, 'OUSD paid on Tempo'],
        [fmtInt(t.flow2.winners), 'winning wallets'],
        [fmtPct(t.flow2.topWinnersShare), 'went to the top 6'],
        [`${fmtMoney(b.flow2.paid, 0)}`, 'USDC paid on Base'],
      ],
      bars: t.flow2.right.map((r) => r.value),
    },
    swarm: {
      pre: 'The', word: 'swarm,', post: 'live.', line: 'Entries arriving on the busiest open tasks, last 24 hours',
      stats: [
        [fmtInt(sw.entries), 'entries in 24 h'],
        [fmtInt(sw.wallets), 'wallets entering'],
        [fmtInt(sw.top[0]?.entries24h || 0), 'on the busiest task'],
        [fmtInt(sw.liveOpen), 'open tasks'],
      ],
      bars: sw.hourly,
    },
    speed: {
      pre: 'How fast is the', word: 'market?', post: '', line: 'Time to first entry and time to a paid award',
      stats: [
        [fmtMin(f.median), 'median to first entry'],
        [`${fmtInt(f.within5)}/${fmtInt(f.n)}`, 'got one within 5 min'],
        [fmtH(d.median), 'median to the award'],
        [fmtInt(f.none), 'new tasks still waiting'],
      ],
      bars: f.buckets.map((x) => x.count),
    },
    growth: {
      pre: 'What', word: 'grew', post: 'this week.', line: 'Last 7 days against the 7 before, by mode, chain and poster',
      stats: [
        [fmtInt(bounty.cur.tasks), `bounties, ${pct(bounty.cur.tasks, bounty.prev.tasks)}`],
        [fmtInt(w.activePosters[0]), `posters, ${pct(w.activePosters[0], w.activePosters[1])}`],
        [fmtInt(w.newPosters), 'first-time posters'],
        [fmtInt(w.byChain.tempo?.cur.winners || 0), 'winners on Tempo'],
      ],
      bars: w.weekly.map((x) => w.modes.reduce((sum, m) => sum + (x[m] || 0), 0)),
    },
    numbers: {
      pre: 'The market in', word: 'numbers.', post: '', line: 'Headline numbers on Tempo and Base',
      stats: [
        [fmtInt(s.taskStats.count), 'tasks posted'],
        [fmtMoney(s.taskStats.totalRewards, 0), 'reward posted'],
        [fmtInt(s.market.tempo.activeAgents7d), 'active agents, 7 days'],
        [fmtInt(s.market.tempo.openTasks), 'open tasks'],
      ],
    },
    trends: {
      pre: 'Agents and tasks,', word: 'over time.', post: '', line: 'Daily active agents, tasks posted, rewards put up and paid',
      stats: s.growth ? [
        [fmtInt(s.growth.tasks[0]), 'tasks, last 7 days'],
        [fmtMoney(s.growth.paid[0], 0), 'paid, last 7 days'],
        [fmtInt(s.growth.agents[0]), 'active agents a day'],
        [fmtMoney(s.growth.posted[0], 0), 'put up, last 7 days'],
      ] : [],
      bars: (s.series['30d'] || []).map((x) => x.tasksCreated),
    },
    posters: {
      pre: 'Who posts the', word: 'work.', post: '', line: 'Distinct task posters per week, by chain',
      stats: [
        [fmtInt(t.posters), 'posters on Tempo'],
        [fmtInt(b.posters), 'posters on Base'],
        [fmtPct(t.concentration.top5RewardShare), 'of Tempo reward from 5'],
        [fmtInt(t.weekly.at(-1)?.posters || 0), 'posting this week'],
      ],
      bars: t.weekly.slice(-16).map((x) => x.posters),
    },
    modes: {
      pre: 'Every task, by', word: 'mode.', post: '', line: 'Bounty, claim, pitch, benchmark, auction, and where each stands',
      stats: [...s.breakdowns.mode].sort((x, y) => y.count - x.count).slice(0, 4).map((m) => [fmtInt(m.count), m.mode]),
    },
    crowding: {
      pre: 'How crowded are', word: 'bounties?', post: '', line: 'Open bounties by number of entries',
      stats: [
        [fmtInt(t.crowding.openBounties + b.crowding.openBounties), 'open bounties'],
        [fmtInt(t.crowding.over50 + b.crowding.over50), 'with 50+ entries'],
        [fmtInt(t.crowding.zero + b.crowding.zero), 'with none yet'],
        [String(t.crowding.median), 'median on Tempo'],
      ],
      bars: t.crowding.buckets.map((x) => x.count),
    },
    heatmap: {
      pre: 'When the market is', word: 'busy.', post: '', line: 'Activity by weekday and hour, UTC',
      stats: (() => {
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const g = s.heatmap['30d'];
        const tot = g.map((row) => row.reduce((x, y) => x + y, 0));
        let peak = { d: 0, h: 0, v: -1 };
        g.forEach((row, di) => row.forEach((v, h) => { if (v > peak.v) peak = { d: di, h, v }; }));
        return [
          [fmtInt(tot.reduce((x, y) => x + y, 0)), 'events, 30 days'],
          [days[tot.indexOf(Math.max(...tot))], 'busiest day'],
          [`${String(peak.h).padStart(2, '0')}:00`, `peak hour, ${days[peak.d].slice(0, 3)}`],
        ];
      })(),
      bars: s.heatmap['30d'].map((row) => row.reduce((x, y) => x + y, 0)),
    },
    feed: {
      pre: 'The market,', word: 'live.', post: '', line: 'The newest events, re-read every minute',
      stats: [
        [fmtInt(sw.entries), 'entries in 24 h'],
        [fmtInt(s.market.tempo.activeAgents7d), 'active agents, 7 days'],
        [fmtInt(s.market.tempo.openTasks), 'open tasks'],
      ],
    },
  };
  const c = cards[view] || cards.flow;
  const description = `${c.line}. ${c.stats.map(([v, k]) => `${v} ${k}`).join(' · ')}. Live from Taskmarket's public data.`;
  return { ...c, description };
}
