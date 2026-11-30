'use client';
import { useEffect, useRef, useState } from 'react';
import { useUrlParam, Seg } from './useUrlParam';
import { shortAddr, fmtMoney, cleanTitle } from '../lib/format';

const TYPE = {
  task_created: 'posted', task_submitted: 'entry on', task_claimed: 'claimed',
  task_pitched: 'pitched on', bid_placed: 'bid on', task_rated: 'rated',
};
const CHAIN = { 4217: 'Tempo', 8453: 'Base' };

function ago(iso, now) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export default function Feed({ initial, initialAsOf }) {
  const [items, setItems] = useState(initial);
  const [asOf, setAsOf] = useState(initialAsOf);
  const [fresh, setFresh] = useState(new Set());
  const [now, setNow] = useState(() => new Date(initialAsOf).getTime());
  const [chain, setChain] = useUrlParam('feed', 'all', ['all', 'tempo', 'base']);
  const seen = useRef(new Set(initial.map((i) => i.timestamp + i.taskId + i.actor)));

  useEffect(() => {
    setNow(Date.now());
    let stop = false;
    async function pull() {
      try {
        const r = await fetch('/api/feed', { cache: 'no-store' });
        if (!r.ok) return;
        const d = await r.json();
        if (stop) return;
        const added = new Set();
        for (const i of d.items) { const k = i.timestamp + i.taskId + i.actor; if (!seen.current.has(k)) { seen.current.add(k); added.add(k); } }
        setItems(d.items); setAsOf(d.asOf); setFresh(added); setNow(Date.now());
      } catch { /* keep the last good list */ }
    }
    const t = setInterval(pull, 60000);
    const tick = setInterval(() => setNow(Date.now()), 15000);
    pull();
    return () => { stop = true; clearInterval(t); clearInterval(tick); };
  }, []);

  const shown = items.filter((i) => chain === 'all' || (chain === 'tempo' ? i.chainId === 4217 : i.chainId === 8453));

  return (
    <>
      <div className="controls">
        <Seg label="Feed chain" value={chain} onChange={setChain}
          options={[{ value: 'all', label: 'Both chains' }, { value: 'tempo', label: 'Tempo' }, { value: 'base', label: 'Base' }]} />
        <span className="muted" style={{ fontSize: 13 }}>
          <span className="dot" style={{ display: 'inline-block', marginRight: 6 }} />
          Latest 50 events, re-read every 60 seconds. Feed as of {new Date(asOf).toISOString().slice(11, 19)} UTC.
        </span>
      </div>
      <ul className="feed">
        {shown.length === 0 && <li><span /><span className="muted">No events for this chain in the latest 50.</span></li>}
        {shown.map((i) => {
          const k = i.timestamp + i.taskId + i.actor;
          return (
            <li key={k} className={fresh.has(k) ? 'new' : ''}>
              <span className="when mono">{ago(i.timestamp, now)}</span>
              <span className="what">
                <span className="mono muted">{shortAddr(i.actor)}</span> {TYPE[i.type] || i.type}{' '}
                <a href={`https://taskmarket.dev/tasks/${i.taskId}`} target="_blank" rel="noopener noreferrer">{cleanTitle(i.taskTitle) || i.taskId}</a>
                {i.amount ? <span className="mono"> · {fmtMoney(Number(i.amount) / 1e6)}</span> : null}
              </span>
              <span className="chain">{CHAIN[i.chainId] || i.chainId}</span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
