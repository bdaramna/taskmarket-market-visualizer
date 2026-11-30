import { fmtInt, fmtMoney, fmtDate } from '../lib/format';

// Server-rendered: what grew in the last 7 days against the 7 before, by mode, chain and poster.
const MODE_COLOR = { bounty: '#EFE9E2', claim: '#D9A097', pitch: '#E74079', benchmark: '#B0A79D', auction: '#7D7268' };

function Delta({ cur, prev }) {
  if (!prev && !cur) return <span className="delta flat">no change</span>;
  if (!prev) return <span className="delta up">new</span>;
  const c = (cur - prev) / prev;
  const cls = c > 0.005 ? 'up' : c < -0.005 ? 'down' : 'flat';
  return <span className={`delta ${cls}`}>{c > 0 ? '+' : ''}{(c * 100).toFixed(0)}%</span>;
}

function Weekly({ weekly, modes }) {
  const W = 600, H = 150, P = { t: 14, b: 20 };
  const totals = weekly.map((w) => modes.reduce((s, m) => s + (w[m] || 0), 0));
  const max = Math.max(1, ...totals);
  const slot = W / weekly.length;
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Tasks posted per week, by mode, last 8 weeks">
        <line x1="0" x2={W} y1={H - P.b} y2={H - P.b} stroke="#453E37" />
        {weekly.map((w, i) => {
          let y = H - P.b;
          return (
            <g key={w.week}>
              {modes.map((m) => {
                const h = ((w[m] || 0) / max) * (H - P.t - P.b);
                y -= h;
                return h > 0 ? <rect key={m} x={i * slot + slot * 0.18} y={y} width={slot * 0.64} height={h} fill={MODE_COLOR[m] || '#B0A79D'}><title>{`Week of ${fmtDate(w.week)}: ${w[m]} ${m}`}</title></rect> : null;
              })}
              <text className="axis" x={i * slot + slot / 2} y={y - 4} textAnchor="middle">{fmtInt(totals[i])}</text>
              <text className="axis" x={i * slot + slot / 2} y={H - 5} textAnchor="middle">{fmtDate(w.week)}</text>
            </g>
          );
        })}
      </svg>
      <div className="legend">
        {modes.map((m) => <span key={m}><i style={{ background: MODE_COLOR[m] || '#B0A79D' }} />{m}</span>)}
        <span>Monday-start UTC weeks; the last one is still filling.</span>
      </div>
    </div>
  );
}

export default function Growth({ wow }) {
  const modes = Object.entries(wow.byMode).sort((a, b) => b[1].cur.tasks - a[1].cur.tasks);
  const chainName = { tempo: 'Tempo', base: 'Base' };
  const asset = { tempo: 'OUSD', base: 'USDC' };
  return (
    <>
      <p className="sub" style={{ marginTop: 0, marginBottom: 12 }}>
        Last 7 days ({fmtDate(wow.from)} to {fmtDate(wow.to)}, 7 × 24 h ending at the snapshot) against the 7 days before, by each task&apos;s createdAt in the public task lists.
      </p>
      <div className="grid2">
        <div style={{ overflowX: 'auto' }}>
          <table className="num">
            <thead><tr><th>By mode</th><th>Tasks</th><th>Before</th><th>Change</th><th>Reward</th></tr></thead>
            <tbody>
              {modes.map(([m, v]) => (
                <tr key={m}><td>{m}</td><td className="mono">{fmtInt(v.cur.tasks)}</td><td className="mono muted">{fmtInt(v.prev.tasks)}</td>
                  <td><Delta cur={v.cur.tasks} prev={v.prev.tasks} /></td><td className="mono">{fmtMoney(v.cur.reward, 0)}</td></tr>
              ))}
            </tbody>
          </table>
          <table className="num" style={{ marginTop: 14 }}>
            <thead><tr><th>By chain</th><th>Tasks</th><th>Posters</th><th>Winners</th><th>Reward</th></tr></thead>
            <tbody>
              {Object.entries(wow.byChain).map(([c, v]) => (
                <tr key={c}>
                  <td>{chainName[c] || c}</td>
                  <td className="mono">{fmtInt(v.cur.tasks)} <Delta cur={v.cur.tasks} prev={v.prev.tasks} /></td>
                  <td className="mono">{fmtInt(v.cur.posters || 0)} <Delta cur={v.cur.posters || 0} prev={v.prev.posters || 0} /></td>
                  <td className="mono">{fmtInt(v.cur.winners || 0)} <Delta cur={v.cur.winners || 0} prev={v.prev.winners || 0} /></td>
                  <td className="mono">{fmtMoney(v.cur.reward, 0)} {asset[c]} <Delta cur={v.cur.reward} prev={v.prev.reward} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="sub">
            Winners: distinct primary-award wallets on completed tasks posted in each window.{' '}
            {fmtInt(wow.activePosters[0])} wallets posted this week ({fmtInt(wow.activePosters[1])} the week before); {fmtInt(wow.returning)} posted in both,
            and {fmtInt(wow.newPosters)} posted for the first time, putting up {fmtMoney(wow.newPosterReward)}.
          </p>
        </div>
        <div>
          <h3>Tasks posted per week, by mode</h3>
          <Weekly weekly={wow.weekly} modes={wow.modes} />
          <h3 style={{ marginTop: 14 }}>Posters who grew most (reward put up)</h3>
          <div style={{ overflowX: 'auto' }}>
            <table className="num">
              <thead><tr><th>Poster</th><th>This week</th><th>Before</th><th>Tasks</th></tr></thead>
              <tbody>
                {wow.movers.map((p) => (
                  <tr key={`${p.chain}${p.label}`}>
                    <td className="mono">{p.label} <span className="tag">{chainName[p.chain]}</span>{p.isNew && <span className="tag">first week</span>}</td>
                    <td className="mono">{fmtMoney(p.cur.reward, 0)}</td><td className="mono muted">{fmtMoney(p.prev.reward, 0)}</td>
                    <td className="mono">{fmtInt(p.cur.tasks)} <Delta cur={p.cur.tasks} prev={p.prev.tasks} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
