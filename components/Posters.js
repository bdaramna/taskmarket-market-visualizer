'use client';
import { useState } from 'react';
import { fmtInt, fmtDate } from '../lib/format';

// Distinct task posters per week (Monday start, UTC), both chains, from the full public task list.
export default function Posters({ tempo, base, weeks = 16 }) {
  const [hover, setHover] = useState(null);
  const all = [...new Set([...tempo.map((w) => w.week), ...base.map((w) => w.week)])].sort().slice(-weeks);
  const t = Object.fromEntries(tempo.map((w) => [w.week, w]));
  const b = Object.fromEntries(base.map((w) => [w.week, w]));
  const max = Math.max(1, ...all.map((w) => Math.max(t[w]?.posters || 0, b[w]?.posters || 0)));
  const W = 980, H = 220, P = { l: 4, r: 4, t: 18, b: 24 };
  const slot = (W - P.l - P.r) / all.length;
  const bw = Math.max(3, slot * 0.36);
  const y = (v) => P.t + (1 - v / max) * (H - P.t - P.b);

  return (
    <div className="chart">
      <div className="legend">
        <span><i style={{ background: '#EFE9E2' }} />Tempo</span>
        <span><i style={{ background: '#D9A097' }} />Base</span>
        <span>Last {all.length} weeks, Monday start, UTC. The last week is still filling.</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Distinct task posters per week, by chain" onMouseLeave={() => setHover(null)}>
        <line x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} stroke="#453E37" />
        <text className="axis" x={P.l} y={P.t - 6}>{fmtInt(max)} posters</text>
        {all.map((w, i) => {
          const x = P.l + i * slot + slot / 2;
          const tv = t[w]?.posters || 0, bv = b[w]?.posters || 0;
          return (
            <g key={w} onMouseEnter={() => setHover(i)}>
              <rect x={x - slot / 2} y={P.t} width={slot} height={H - P.t - P.b} fill="transparent" />
              <rect x={x - bw - 1} y={y(tv)} width={bw} height={H - P.b - y(tv)} rx="2" fill="#EFE9E2" opacity={hover == null || hover === i ? 1 : 0.4} />
              <rect x={x + 1} y={y(bv)} width={bw} height={H - P.b - y(bv)} rx="2" fill="#D9A097" opacity={hover == null || hover === i ? 1 : 0.4} />
              {(i % Math.ceil(all.length / 8) === 0 || i === all.length - 1) && (
                <text className="axis" x={x} y={H - 6} textAnchor="middle">{fmtDate(w)}</text>
              )}
            </g>
          );
        })}
      </svg>
      {hover != null && (
        <div className="tip" style={{ left: `${((P.l + hover * slot + slot / 2) / W) * 100}%`, top: '18%' }}>
          Week of {fmtDate(all[hover])}: <span className="mono">{fmtInt(t[all[hover]]?.posters || 0)}</span> on Tempo,{' '}
          <span className="mono">{fmtInt(b[all[hover]]?.posters || 0)}</span> on Base
        </div>
      )}
    </div>
  );
}
