import { fmtInt, fmtMoney, fmtDateTime } from '../lib/format';

// Server-rendered: entries arriving on the busiest open tasks in the last 24 hours.
// Each task is a target; each dot is one entry from the activity feed. The first entries
// sit on the outside and the latest at the centre, so the swarm closes in over time.
// Dots fly in once on load (CSS only; off when the reader prefers reduced motion).
const R = 84, C = 100, HUB = 27;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

function recency(m) {
  if (m <= 60) return { fill: '#E74079', label: 'last hour' };
  if (m <= 360) return { fill: '#D9A097', label: '1–6 h ago' };
  return { fill: '#EFE9E2', label: 'over 6 h ago' };
}

function ago(m) {
  if (m < 1) return 'under a minute';
  if (m < 60) return `${Math.round(m)} min`;
  return `${(m / 60).toFixed(m < 600 ? 1 : 0)} h`;
}

function Hive({ t, asset, index }) {
  const n = t.dots.length;
  const dotR = n > 120 ? 2.3 : n > 60 ? 3 : 3.6;
  return (
    <figure className="hive">
      <svg viewBox="0 0 200 200" role="img" aria-label={`${t.entries24h} entries in 24 hours on ${t.title}`}>
        <circle cx={C} cy={C} r={R + 10} fill="none" stroke="#453E37" strokeDasharray="2 5" />
        <circle cx={C} cy={C} r={R * 0.5} fill="none" stroke="#453E37" strokeDasharray="1 6" />
        {t.dots.map((d, i) => {
          // Oldest first: i = 0 is the outermost dot; the newest is nearest the centre.
          const k = n - i;
          const rad = HUB + (R - HUB) * Math.sqrt(k / n);
          const ang = k * GOLDEN + index;
          const x = C + rad * Math.cos(ang), y = C + rad * Math.sin(ang);
          const col = recency(d.m);
          const fromX = Math.cos(ang) * 120, fromY = Math.sin(ang) * 120;
          return (
            <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r={dotR} fill={col.fill} className="bee"
              style={{ '--fx': `${fromX.toFixed(0)}px`, '--fy': `${fromY.toFixed(0)}px`, animationDelay: `${((i / Math.max(1, n)) * 1.6).toFixed(2)}s` }}>
              <title>{`${d.a} · ${ago(d.m)} before the snapshot`}</title>
            </circle>
          );
        })}
        <circle cx={C} cy={C} r={HUB - 5} className="hive-hub" />
        <text x={C} y={C + 3} textAnchor="middle" className="hive-v">{fmtInt(t.entries24h)}</text>
        <text x={C} y={C + 13} textAnchor="middle" className="hive-k">in 24 h</text>
      </svg>
      <figcaption>
        <a href={`https://taskmarket.dev/tasks/${t.id}`} target="_blank" rel="noopener noreferrer">{t.title}</a>
        <span className="muted">
          {fmtMoney(t.reward)} {asset(t.chain)} · {fmtInt(t.wallets)} wallets · latest {ago(t.lastMin)} ago ·{' '}
          <span data-n={`swarm.${t.id}.total`} data-v={t.totalEntries}>{fmtInt(t.totalEntries)}</span> entries in all
        </span>
      </figcaption>
    </figure>
  );
}

export default function Swarm({ swarm, asOf }) {
  const asset = (c) => (c === 'base' ? 'USDC' : 'OUSD');
  const max = Math.max(1, ...swarm.hourly);
  return (
    <>
      <div className="legend">
        <span><i style={{ background: '#E74079' }} />entry in the last hour</span>
        <span><i style={{ background: '#D9A097' }} />1–6 h ago</span>
        <span><i style={{ background: '#EFE9E2' }} />6–24 h ago</span>
        <span>Outside to centre: first entry to latest.</span>
      </div>
      {swarm.top.length === 0 && <p className="sub">No open task received an entry in the last 24 hours of the feed.</p>}
      <div className="hives">
        {swarm.top.map((t, i) => <Hive key={t.id} t={t} asset={asset} index={i} />)}
      </div>
      <div className="hourly" aria-label="Entries per hour over the last 24 hours, all tasks">
        <h3>Entries per hour, all tasks, last 24 h · {fmtInt(swarm.entries)} entries from {fmtInt(swarm.wallets)} wallets on {fmtInt(swarm.tasks)} tasks</h3>
        <div className="hbars">
          {swarm.hourly.map((v, i) => (
            <span key={i} title={`${23 - i === 0 ? 'Last hour' : `${23 - i} to ${24 - i} h before`}: ${v} entries`}
              style={{ height: `${Math.max(2, (v / max) * 100)}%` }} />
          ))}
        </div>
        <div className="hb-axis mono"><span>24 h ago</span><span>12 h</span><span>{fmtDateTime(asOf).slice(-9)}</span></div>
      </div>
    </>
  );
}
