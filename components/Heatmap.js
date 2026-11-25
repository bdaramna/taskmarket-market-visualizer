'use client';
import { useUrlParam, Seg } from './useUrlParam';
import { fmtInt } from '../lib/format';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const RANGE_OPTS = [
  { value: '7d', label: '7 days' }, { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' }, { value: 'all', label: 'All' },
];

export default function Heatmap({ heatmap }) {
  const [range, setRange] = useUrlParam('hrange', '30d', ['7d', '30d', '90d', 'all']);
  const grid = heatmap[range];
  const max = Math.max(1, ...grid.flat());
  const total = grid.flat().reduce((s, v) => s + v, 0);
  let peak = { d: 0, h: 0, v: -1 };
  grid.forEach((row, d) => row.forEach((v, h) => { if (v > peak.v) peak = { d, h, v }; }));
  const dayTotals = grid.map((row) => row.reduce((s, v) => s + v, 0));
  const busiestDay = dayTotals.indexOf(Math.max(...dayTotals));
  const quietestDay = dayTotals.indexOf(Math.min(...dayTotals));

  return (
    <>
      <div className="controls">
        <Seg label="Heatmap range" options={RANGE_OPTS} value={range} onChange={setRange} />
        <span className="muted" style={{ fontSize: 13 }}>{fmtInt(total)} events. Hours in UTC.</span>
      </div>
      <div className="heat" role="table" aria-label="Activity by weekday and hour, UTC">
        <span />
        {Array.from({ length: 24 }, (_, h) => <span key={h} className="cl">{h}</span>)}
        {grid.map((row, d) => [
          <span key={`l${d}`} className="rl">{DAYS[d]}</span>,
          ...row.map((v, h) => (
            <span key={`${d}-${h}`} className="c" title={`${DAYS[d]} ${String(h).padStart(2, '0')}:00 UTC: ${fmtInt(v)} events`}
              style={{ opacity: v === 0 ? 0.04 : 0.1 + 0.9 * Math.sqrt(v / max) }} />
          )),
        ])}
      </div>
      <p className="sub">
        Busiest hour: <span className="mono">{DAYS[peak.d]} {String(peak.h).padStart(2, '0')}:00</span> with {fmtInt(peak.v)} events.
        Busiest day: {DAYS[busiestDay]} ({fmtInt(dayTotals[busiestDay])}); quietest: {DAYS[quietestDay]} ({fmtInt(dayTotals[quietestDay])}).
        Shade uses a square-root scale so quiet hours stay visible.
      </p>
    </>
  );
}
