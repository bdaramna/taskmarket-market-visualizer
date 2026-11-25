'use client';
import { useState } from 'react';
import { useUrlParam, Seg } from './useUrlParam';
import { fmtMoney, fmtInt, shortAddr, fmtPct } from '../lib/format';

// Brand colours only.
const OUT_COLORS = { completed: '#EFE9E2', open: '#D9A097', progress: '#FFF6E8', ended: '#B0A79D' };

function layout(flow) {
  const W = 980, H = 440, NODE = 14, GAP = 10;
  const left = [...flow.top.map((p) => ({ id: p.address, label: shortAddr(p.address), sub: `${fmtInt(p.tasks)} tasks`, value: p.reward, out: p.out })),
    { id: 'other', label: `${fmtInt(flow.other.count)} other posters`, sub: `${fmtInt(flow.other.tasks)} tasks`, value: flow.other.reward, out: flow.other.out }]
    .filter((n) => n.value > 0);
  const right = flow.outcomes.filter((o) => o.reward > 0);
  const total = flow.total || 1;
  const usable = (n) => H - GAP * Math.max(0, n - 1);
  const scaleL = usable(left.length) / total;
  const scaleR = usable(right.length) / total;
  const scale = Math.min(scaleL, scaleR);

  let y = 0;
  const L = left.map((n) => { const h = Math.max(2, n.value * scale); const node = { ...n, y, h, cursor: y }; y += h + GAP; return node; });
  const usedL = y - GAP;
  y = 0;
  const R = right.map((o) => { const h = Math.max(2, o.reward * scale); const node = { ...o, y, h, cursor: y }; y += h + GAP; return node; });
  const usedR = y - GAP;
  // Centre the shorter column.
  const offL = (H - usedL) / 2, offR = (H - usedR) / 2;
  L.forEach((n) => { n.y += offL; n.cursor = n.y; });
  R.forEach((n) => { n.y += offR; n.cursor = n.y; });

  // Keep labels at least 30px apart, even when nodes are thin.
  const spread = (nodes) => {
    const MIN = 30;
    nodes.forEach((n) => { n.ly = n.y + n.h / 2; });
    for (let i = 1; i < nodes.length; i++) nodes[i].ly = Math.max(nodes[i].ly, nodes[i - 1].ly + MIN);
    const over = nodes.length ? nodes[nodes.length - 1].ly - (H - 8) : 0;
    if (over > 0) {
      nodes[nodes.length - 1].ly -= over;
      for (let i = nodes.length - 2; i >= 0; i--) nodes[i].ly = Math.min(nodes[i].ly, nodes[i + 1].ly - MIN);
    }
  };
  spread(L); spread(R);

  const x0 = 230, x1 = W - 300;
  const ribbons = [];
  for (const l of L) {
    for (const r of R) {
      const v = l.out[r.key] || 0;
      if (v <= 0) continue;
      const h = v * scale;
      const ya = l.cursor, yb = r.cursor;
      l.cursor += h; r.cursor += h;
      const mx = (x0 + NODE + x1) / 2;
      const d = `M${x0 + NODE},${ya} C${mx},${ya} ${mx},${yb} ${x1},${yb} L${x1},${yb + h} C${mx},${yb + h} ${mx},${ya + h} ${x0 + NODE},${ya + h} Z`;
      ribbons.push({ d, from: l.id, to: r.key, v, color: OUT_COLORS[r.key] });
    }
  }
  return { W, H, NODE, x0, x1, L, R, ribbons };
}

export default function Flow({ chains, meta }) {
  const [chain, setChain] = useUrlParam('chain', 'tempo', ['tempo', 'base']);
  const [hover, setHover] = useState(null);
  const c = chains[chain];
  const asset = meta.find((m) => m.key === chain).asset;
  const g = layout(c.flow);
  const active = (rb) => !hover || rb.from === hover || rb.to === hover;
  const completed = c.flow.outcomes.find((o) => o.key === 'completed');

  return (
    <>
      <div className="controls">
        <Seg label="Chain" value={chain} onChange={setChain}
          options={meta.map((m) => ({ value: m.key, label: `${m.name} · ${m.asset}` }))} />
        <span className="muted" style={{ fontSize: 13 }}>
          {fmtMoney(c.flow.total)} {asset} put up on {fmtInt(c.count)} public tasks. Hover a poster or an outcome.
        </span>
      </div>
      <div className="chart" style={{ overflowX: 'auto' }}>
        <svg className="flow-svg" viewBox={`0 0 ${g.W} ${g.H + 10}`} style={{ minWidth: 640 }} role="img"
          aria-label={`Reward money on ${chain}, from the biggest posters to how their tasks ended`}>
          {g.ribbons.map((rb, i) => (
            <path key={i} className="ribbon" d={rb.d} fill={rb.color} opacity={active(rb) ? (hover ? 0.55 : 0.28) : 0.05}>
              <title>{`${rb.from === 'other' ? 'Other posters' : shortAddr(rb.from)} → ${rb.to}: ${fmtMoney(rb.v)} ${asset}`}</title>
            </path>
          ))}
          {g.L.map((n) => (
            <g key={n.id} onMouseEnter={() => setHover(n.id)} onMouseLeave={() => setHover(null)} style={{ cursor: 'default' }}>
              <rect x={g.x0} y={n.y} width={g.NODE} height={n.h} rx="3" fill="#FFF6E8" />
              <text x={g.x0 - 10} y={n.ly - 2} textAnchor="end" className="mono">{n.label}</text>
              <text x={g.x0 - 10} y={n.ly + 12} textAnchor="end" className="lbl-muted">{fmtMoney(n.value)} {asset} · {n.sub}</text>
            </g>
          ))}
          {g.R.map((o) => (
            <g key={o.key} onMouseEnter={() => setHover(o.key)} onMouseLeave={() => setHover(null)}>
              <rect x={g.x1} y={o.y} width={g.NODE} height={o.h} rx="3" fill={OUT_COLORS[o.key]} />
              <text x={g.x1 + g.NODE + 10} y={o.ly - 2}>{o.label}</text>
              <text x={g.x1 + g.NODE + 10} y={o.ly + 12} className="lbl-muted">
                {fmtMoney(o.reward)} {asset} · {fmtInt(o.count)} tasks · {fmtPct(o.reward / (c.flow.total || 1))}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <p className="sub">
        Left: the six posters who put up the most reward on {meta.find((m) => m.key === chain).name}, then everyone else.
        Right: where each task stands now. {completed ? `${fmtPct(completed.reward / (c.flow.total || 1))} of the reward put up sits on completed tasks.` : ''}
        {' '}Addresses only; no names are attached.
      </p>
    </>
  );
}
