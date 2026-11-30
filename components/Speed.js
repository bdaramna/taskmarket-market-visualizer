import { fmtInt, fmtDate, fmtDateTime } from '../lib/format';

// Server-rendered dot strips on a log time axis: one dot per task.
const W = 600, H = 92, P = 8;

function strip(values, lo, hi) {
  const lx = (v) => P + ((Math.log10(Math.max(lo, Math.min(hi, v))) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo))) * (W - 2 * P);
  // Simple beeswarm: stack dots that land in the same 7px column.
  const cols = new Map();
  return values.map((v) => {
    const x = lx(v);
    const c = Math.round(x / 7);
    const k = cols.get(c) || 0;
    cols.set(c, k + 1);
    const y = H / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 6.5;
    return { x, y: Math.max(4, Math.min(H - 4, y)) };
  });
}

function Axis({ ticks, lo, hi }) {
  const pct = (v) => (P + ((Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo))) * (W - 2 * P)) / W * 100;
  return (
    <div className="laxis mono">
      {ticks.map(([v, label]) => <span key={label} style={{ left: `${pct(v)}%` }}>{label}</span>)}
    </div>
  );
}

const fmtMin = (m) => (m == null ? '–' : m < 1 ? `${Math.round(m * 60)} s` : m < 60 ? `${m.toFixed(m < 10 ? 1 : 0)} min` : `${(m / 60).toFixed(1)} h`);
const fmtH = (h) => (h == null ? '–' : h < 1 ? `${Math.round(h * 60)} min` : h < 48 ? `${h.toFixed(1)} h` : `${(h / 24).toFixed(1)} days`);

function Panel({ title, big, bigKey, bigRaw, line, dots, lo, hi, ticks, median, buckets, color, note }) {
  const pts = strip(dots, lo, hi);
  const mx = median != null ? strip([median], lo, hi)[0].x : null;
  const bmax = Math.max(1, ...buckets.map((b) => b.count));
  return (
    <div className="speed">
      <h3>{title}</h3>
      <div className="speed-big"><b className="mono" data-n={bigKey} data-v={bigRaw}>{big}</b><span>{line}</span></div>
      <div className="lstrip">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}: one dot per task`}>
          <line x1={P} x2={W - P} y1={H / 2} y2={H / 2} stroke="#453E37" />
          {pts.map((d, i) => <circle key={i} cx={Math.round(d.x)} cy={Math.round(d.y)} r="2.6" fill={color} />)}
          {mx != null && <line x1={mx} x2={mx} y1={2} y2={H - 2} stroke="#FFF6E8" strokeWidth="2" />}
        </svg>
        <Axis ticks={ticks} lo={lo} hi={hi} />
      </div>
      <div className="bars compact">
        {buckets.map((b) => (
          <div className="row" key={b.label}>
            <span>{b.label}</span>
            <span className="track"><span className="fill" style={{ width: `${(b.count / bmax) * 100}%`, display: 'block', background: color }} /></span>
            <span className="val">{fmtInt(b.count)}</span>
          </div>
        ))}
      </div>
      <p className="sub">{note}</p>
    </div>
  );
}

export default function Speed({ speed }) {
  const f = speed.firstEntry, d = speed.decision;
  return (
    <div className="grid2">
      <Panel title="Time to first entry"
        big={fmtMin(f.median)} bigKey="speed.firstEntry.median" bigRaw={f.median == null ? '' : f.median.toFixed(3)}
        line={`median wait for the first entry, claim, pitch or bid, over ${fmtInt(f.n)} tasks posted in the last 24 h. Half land between ${fmtMin(f.p25)} and ${fmtMin(f.p75)}.`}
        dots={f.dots.map((x) => x.m)} lo={0.05} hi={1440} median={f.median} color="#E74079"
        ticks={[[0.1, '6 s'], [1, '1 min'], [10, '10 min'], [60, '1 h'], [600, '10 h']]}
        buckets={[...f.buckets, { label: 'no entry yet', count: f.none }]}
        note={`From each task's createdAt (/api/tasks) to its first entry, claim, pitch or bid in the activity feed, which this page reads back to ${fmtDateTime(f.windowFrom)} (${fmtInt(f.events)} events). Only tasks posted inside that window are counted, so none is missing its first entry. ${f.none ? `${fmtInt(f.none)} of them ${f.none === 1 ? 'has' : 'have'} no entry yet${f.noneOver1h ? `, ${fmtInt(f.noneOver1h)} after more than an hour` : ''}.` : 'Every one of them has had an entry.'}`} />
      <Panel title="Time to decision"
        big={fmtH(d.median)} bigKey="speed.decision.median" bigRaw={d.median == null ? '' : d.median.toFixed(3)}
        line={`median from posting to the paid award, over the ${fmtInt(d.n)} most recently posted completed tasks. Half fall between ${fmtH(d.p25)} and ${fmtH(d.p75)}.`}
        dots={d.dots.map((x) => x.h * 60)} lo={1} hi={43200} median={d.median == null ? null : d.median * 60} color="#D9A097"
        ticks={[[10, '10 min'], [60, '1 h'], [360, '6 h'], [1440, '1 day'], [10080, '7 days']]}
        buckets={d.buckets}
        note={`From each task's createdAt to its primary award's settledAt in /api/tasks/{id}. The activity feed has no award event, so the award record is the decision time. Sample: completed tasks posted ${d.postedFrom ? fmtDate(d.postedFrom) : ''} to ${d.postedTo ? fmtDate(d.postedTo) : ''}. Recent tasks that are still undecided are not in it, so slow decisions are under-counted.`} />
    </div>
  );
}
