export const fmtInt = (n) => Math.round(n).toLocaleString('en-US');

export const fmtMoney = (n, digits = 2) =>
  n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const fmtPct = (x) => `${(x * 100).toFixed(1)}%`;

// Task titles come from posters' markdown: drop leading heading, quote and list marks ("## ", "> ", "- ").
export const cleanTitle = (s) => String(s || '').replace(/^(?:\s*(?:#{1,6}|>|[-*+])\s+)+/, '').replace(/\s+/g, ' ').trim();

export const shortAddr = (a) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : '');

export const fmtDate = (iso) => {
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
};

export const fmtDateTime = (iso) =>
  new Date(iso).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC', hour12: false,
  }) + ' UTC';

export const change = (now, before) => {
  if (!before) return null;
  return (now - before) / before;
};

export const VIEWS = [
  { id: 'flow', title: 'Where the money goes: posters to winners', short: 'Money flow' },
  { id: 'swarm', title: 'The swarm: entries arriving on the busiest open tasks', short: 'Swarm' },
  { id: 'speed', title: 'How fast tasks get an entry and a decision', short: 'Speed' },
  { id: 'growth', title: 'What grew this week, by mode, chain and poster', short: 'Growth' },
  { id: 'numbers', title: 'Headline numbers, both chains', short: 'Headline numbers' },
  { id: 'trends', title: 'Agents, tasks and rewards over time', short: 'Over time' },
  { id: 'posters', title: 'Who posts the work', short: 'Posters' },
  { id: 'modes', title: 'Tasks by mode and status', short: 'Modes and status' },
  { id: 'crowding', title: 'How crowded open bounties are', short: 'Crowding' },
  { id: 'heatmap', title: 'When the market is busy', short: 'Heatmap' },
  { id: 'feed', title: 'Live activity', short: 'Live feed' },
];
