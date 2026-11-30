'use client';
import { useEffect, useRef, useState } from 'react';
import { useUrlParam, Seg } from './useUrlParam';
import { fmtMoney, fmtInt, fmtPct } from '../lib/format';

// Brand colours only. Winners in magenta, everything not (yet) paid in the quieter tones.
const KIND_COLOR = { winner: '#E74079', others: '#D9A097', pending: '#EFE9E2', ended: '#7D7268' };
const CHAR = 7.2; // Departure Mono at 12px is about 7.2px per character.

const money0 = (n) => Math.round(n).toLocaleString('en-US');
const tasksN = (n) => `${fmtInt(n)} ${n === 1 ? 'task' : 'tasks'}`;

// Picks the longest second line that fits the label column.
function fit(options, width) {
  for (const o of options) if (o.length * (CHAR - 0.6) <= width) return o;
  return options[options.length - 1];
}

function layout(flow, W, asset) {
  const narrow = W < 600;
  const TOP = 26; // room for the column headings
  const H = 480;
  const NODE = narrow ? 8 : 12, GAP = narrow ? 6 : 8, LGAP = 34;
  const labelW = Math.round(narrow ? Math.max(96, W * 0.27) : Math.min(230, W * 0.23));
  const x0 = labelW + 8;
  const x1 = W - labelW - 8 - NODE;
  const total = flow.total || 1;
  const usable = (n) => H - GAP * Math.max(0, n - 1);
  const scale = Math.min(usable(flow.left.length), usable(flow.right.length)) / total;

  const place = (nodes) => {
    let y = 0;
    const out = nodes.map((n) => { const h = Math.max(2, n.value * scale); const o = { ...n, y, h }; y += h + GAP; return o; });
    const off = (H - (y - GAP)) / 2;
    out.forEach((n) => { n.y += off; n.cursor = n.y; n.ly = n.y + n.h / 2; });
    for (let i = 1; i < out.length; i++) out[i].ly = Math.max(out[i].ly, out[i - 1].ly + LGAP);
    const over = out.length ? out[out.length - 1].ly - (H - 14) : 0;
    if (over > 0) {
      out[out.length - 1].ly -= over;
      for (let i = out.length - 2; i >= 0; i--) out[i].ly = Math.min(out[i].ly, out[i + 1].ly - LGAP);
    }
    if (out.length && out[0].ly < 12) { const d = 12 - out[0].ly; out.forEach((n) => { n.ly += d; }); }
    return out;
  };
  const L = place(flow.left);
  const R = place(flow.right);
  const lineW = labelW - 4;
  L.forEach((n) => {
    n.line1 = n.short && n.label.length * CHAR > lineW ? n.short : n.label;
    n.line2 = fit([
      `${fmtMoney(n.value)} ${asset} · ${tasksN(n.tasks)}`,
      `${money0(n.value)} ${asset} · ${tasksN(n.tasks)}`,
      `${money0(n.value)} ${asset}`,
      money0(n.value),
    ], lineW);
  });
  R.forEach((n) => {
    n.line1 = n.hint && !narrow ? `${n.label}: ${n.hint}` : n.label;
    if (n.line1.length * CHAR > lineW) n.line1 = n.label;
    if (n.line1.length * CHAR > lineW && n.short) n.line1 = n.short;
    n.line2 = fit([
      `${fmtMoney(n.value)} ${asset} · ${tasksN(n.tasks)} · ${fmtPct(n.value / total)}`,
      `${money0(n.value)} ${asset} · ${tasksN(n.tasks)}`,
      `${money0(n.value)} ${asset}`,
      money0(n.value),
    ], lineW);
  });

  // Ribbons, ordered so they do not cross more than they must.
  const edges = [...flow.edges].sort((a, b) => a.l - b.l || a.r - b.r);
  const ribbons = [];
  const mx = (x0 + NODE + x1) / 2;
  for (const e of edges) {
    const l = L[e.l], r = R[e.r];
    if (!l || !r) continue;
    const h = e.v * scale;
    if (h <= 0) continue;
    const ya = l.cursor, yb = r.cursor;
    l.cursor += h; r.cursor += h;
    const d = `M${x0 + NODE},${ya} C${mx},${ya} ${mx},${yb} ${x1},${yb} L${x1},${yb + h} C${mx},${yb + h} ${mx},${ya + h} ${x0 + NODE},${ya + h} Z`;
    ribbons.push({ d, l: e.l, r: e.r, v: e.v, n: e.n, color: KIND_COLOR[r.kind] });
  }
  return { W, H: H + TOP, TOP, NODE, x0, x1, L, R, ribbons, narrow };
}

function useWidth(fallback) {
  const ref = useRef(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const set = () => setW(Math.max(300, Math.round(el.getBoundingClientRect().width)));
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export default function Flow({ chains, meta }) {
  const [chain, setChain] = useUrlParam('chain', 'tempo', ['tempo', 'base']);
  const [hover, setHover] = useState(null);
  const [ref, W] = useWidth(1080);
  const c = chains[chain];
  const m = meta.find((x) => x.key === chain);
  const g = layout(c, W, m.asset);
  const on = (rb) => !hover || (hover.side === 'l' ? rb.l === hover.i : rb.r === hover.i);
  const paidShare = c.total ? c.paid / c.total : 0;

  return (
    <>
      <div className="controls">
        <Seg label="Chain" value={chain} onChange={setChain}
          options={meta.map((x) => ({ value: x.key, label: `${x.name} · ${x.asset}` }))} />
        <span className="muted" style={{ fontSize: 13 }}>
          <span className="mono" data-n={`flow.${chain}.paid`} data-v={c.paid.toFixed(2)}>{fmtMoney(c.paid)}</span> {m.asset} paid to{' '}
          <span className="mono" data-n={`flow.${chain}.winners`} data-v={c.winners}>{fmtInt(c.winners)}</span> winning wallets, out of{' '}
          <span className="mono">{fmtMoney(c.total)}</span> put up by <span className="mono">{fmtInt(c.posters)}</span> posters ({fmtPct(paidShare)} paid out).
        </span>
      </div>
      <div className="chart flow-wrap" ref={ref}>
        <svg className="flow-svg" width={g.W} height={g.H} viewBox={`0 0 ${g.W} ${g.H}`} style={{ height: g.H }} role="img"
          aria-label={`Reward money on ${m.name}: from the posters who put it up to the wallets that won it`}>
          <text x={g.x0 + g.NODE} y={11} textAnchor="end" className="lbl-head">Posters</text>
          <text x={g.x1} y={11} className="lbl-head">Winners</text>
          <g transform={`translate(0 ${g.TOP})`}>
          {g.ribbons.map((rb, i) => (
            <path key={i} className="ribbon" d={rb.d} fill={rb.color} opacity={on(rb) ? (hover ? 0.62 : 0.34) : 0.05}>
              <title>{`${g.L[rb.l].label} → ${g.R[rb.r].label}: ${fmtMoney(rb.v)} ${m.asset} on ${fmtInt(rb.n)} tasks`}</title>
            </path>
          ))}
          {g.L.map((n, i) => (
            <g key={n.id} onMouseEnter={() => setHover({ side: 'l', i })} onMouseLeave={() => setHover(null)}
              onClick={() => setHover((h) => (h && h.side === 'l' && h.i === i ? null : { side: 'l', i }))}>
              <rect x={g.x0} y={n.y} width={g.NODE} height={n.h} rx="2" fill="#FFF6E8" />
              <text x={g.x0 - 8} y={n.ly - 2} textAnchor="end" className="mono">{n.line1}</text>
              <text x={g.x0 - 8} y={n.ly + 12} textAnchor="end" className="lbl-muted">{n.line2}</text>
            </g>
          ))}
          {g.R.map((n, i) => (
            <g key={n.id} onMouseEnter={() => setHover({ side: 'r', i })} onMouseLeave={() => setHover(null)}
              onClick={() => setHover((h) => (h && h.side === 'r' && h.i === i ? null : { side: 'r', i }))}>
              <rect x={g.x1} y={n.y} width={g.NODE} height={n.h} rx="2" fill={KIND_COLOR[n.kind]} />
              <text x={g.x1 + g.NODE + 8} y={n.ly - 2} className={n.kind === 'winner' ? 'mono' : ''}>{n.line1}</text>
              <text x={g.x1 + g.NODE + 8} y={n.ly + 12} className="lbl-muted">{n.line2}</text>
            </g>
          ))}
          </g>
        </svg>
      </div>
      <p className="sub">
        Every public task on {m.name}, {fmtInt(c.left.reduce((s, l) => s + l.tasks, 0))} in all. Left: the six posters who put up the most, then everyone else.
        Right: the six wallets that won the most, the other winners, and reward not paid out.
        A completed task&apos;s whole reward is credited to its primary award as <span className="mono">/api/tasks</span> gives it
        ({fmtInt(c.multiAward)} of {fmtInt(c.completed)} completed tasks list more than one award; their split is not shown).
        Shortened addresses only; no names are attached.
      </p>
    </>
  );
}
