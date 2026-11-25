'use client';
import { useState } from 'react';
import { useUrlParam, Seg } from './useUrlParam';
import { fmtInt, fmtMoney, fmtDate } from '../lib/format';

const METRICS = [
  { key: 'activeAgents', label: 'Daily active agents', money: false, total: false },
  { key: 'tasksCreated', label: 'Tasks posted', money: false, total: true },
  { key: 'rewardVolume', label: 'Rewards put up', money: true, total: true },
  { key: 'paidVolume', label: 'Rewards paid', money: true, total: true },
];
const RANGE_OPTS = [
  { value: '7d', label: '7 days' }, { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' }, { value: 'all', label: 'All (weekly)' },
];

function Spark({ data, metric }) {
  const [hover, setHover] = useState(null);
  const W = 520, H = 170, P = { l: 6, r: 6, t: 10, b: 22 };
  const vals = data.map((d) => d[metric.key]);
  const max = Math.max(1, ...vals);
  const x = (i) => P.l + (data.length <= 1 ? 0 : (i / (data.length - 1)) * (W - P.l - P.r));
  const y = (v) => P.t + (1 - v / max) * (H - P.t - P.b);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d[metric.key]).toFixed(1)}`).join('');
  const area = data.length ? `${line}L${x(data.length - 1).toFixed(1)},${H - P.b}L${x(0).toFixed(1)},${H - P.b}Z` : '';
  const fmt = (v) => (metric.money ? fmtMoney(v) : fmtInt(v));
  const total = vals.reduce((s, v) => s + v, 0);
  const avg = vals.length ? total / vals.length : 0;

  function onMove(e) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0, bd = Infinity;
    data.forEach((_, i) => { const d = Math.abs(x(i) - px); if (d < bd) { bd = d; best = i; } });
    setHover(best);
  }

  const h = hover != null ? data[hover] : null;
  return (
    <div className="chart">
      <div className="label">
        <h3>{metric.label}{metric.money ? ' (stablecoin)' : ''}</h3>
        <span className="big">{metric.total ? fmt(total) : fmtInt(avg)}</span>
      </div>
      <div className="muted" style={{ fontSize: 12, marginTop: -6, marginBottom: 4 }}>
        {metric.total ? 'total in range' : 'average per bucket'}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} onMouseMove={onMove} onMouseLeave={() => setHover(null)}
        onTouchStart={(e) => onMove(e.touches[0] ? { currentTarget: e.currentTarget, clientX: e.touches[0].clientX } : e)}
        role="img" aria-label={`${metric.label} over time`}>
        <line x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} stroke="#453E37" />
        <line x1={P.l} x2={W - P.r} y1={P.t} y2={P.t} stroke="#453E37" strokeDasharray="2 4" />
        <text className="axis" x={W - P.r} y={P.t - 2} textAnchor="end">{fmt(max)}</text>
        <path d={area} fill="#EFE9E2" opacity="0.10" />
        <path d={line} fill="none" stroke="#EFE9E2" strokeWidth="2" strokeLinejoin="round" />
        {data.length > 0 && <>
          <text className="axis" x={P.l} y={H - 6}>{fmtDate(data[0].bucket)}</text>
          <text className="axis" x={W - P.r} y={H - 6} textAnchor="end">{fmtDate(data[data.length - 1].bucket)}</text>
        </>}
        {h && <>
          <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={H - P.b} stroke="#B0A79D" strokeDasharray="3 3" />
          <circle cx={x(hover)} cy={y(h[metric.key])} r="4" fill="#FFF6E8" />
        </>}
      </svg>
      {h && (
        <div className="tip" style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(h[metric.key]) / H) * 100}%` }}>
          <span className="mono">{fmt(h[metric.key])}</span> <span className="muted">· {fmtDate(h.bucket)}</span>
        </div>
      )}
    </div>
  );
}

export default function Trends({ series }) {
  const [range, setRange] = useUrlParam('range', '30d', ['7d', '30d', '90d', 'all']);
  const data = series[range] || [];
  return (
    <>
      <div className="controls">
        <Seg label="Time range" options={RANGE_OPTS} value={range} onChange={setRange} />
        <span className="muted" style={{ fontSize: 13 }}>
          {range === 'all' ? 'Weekly buckets' : 'Daily buckets'}, UTC. The last bucket is still filling.
        </span>
      </div>
      <div className="grid2">
        {METRICS.map((m) => <Spark key={m.key} data={data} metric={m} />)}
      </div>
    </>
  );
}
