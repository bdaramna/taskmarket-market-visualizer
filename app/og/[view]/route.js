import { ImageResponse } from 'next/og';

export const runtime = 'edge';

const API = 'https://api.taskmarket.dev';

const CARDS = {
  flow: { pre: 'Where the', word: 'money', post: 'goes.', line: 'Reward put up, from posters to outcomes' },
  numbers: { pre: 'The market in', word: 'numbers.', post: '', line: 'Headline numbers on Tempo and Base' },
  trends: { pre: 'Agents and tasks,', word: 'over time.', post: '', line: 'Daily active agents, tasks posted, rewards' },
  posters: { pre: 'Who posts the', word: 'work.', post: '', line: 'Distinct task posters per week, by chain' },
  modes: { pre: 'Every task, by', word: 'mode.', post: '', line: 'Bounty, claim, pitch, benchmark, auction' },
  crowding: { pre: 'How crowded are', word: 'bounties?', post: '', line: 'Open bounties by number of entries' },
  heatmap: { pre: 'When the market is', word: 'busy.', post: '', line: 'Activity by weekday and hour, UTC' },
  feed: { pre: 'The market,', word: 'live.', post: '', line: 'The newest events, re-read every minute' },
};

const fmt = (n) => Math.round(n).toLocaleString('en-US');
const fmt2 = (n) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

async function json(path) {
  const r = await fetch(`${API}${path}`, { headers: { accept: 'application/json' } });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

export async function GET(_req, { params }) {
  const { view } = await params;
  const card = CARDS[view] || CARDS.flow;

  const [serif, serifItalic, mono, lockup] = await Promise.all([
    fetch(new URL('../../../assets/InstrumentSerif-Regular.ttf', import.meta.url)).then((r) => r.arrayBuffer()),
    fetch(new URL('../../../assets/InstrumentSerif-Italic.ttf', import.meta.url)).then((r) => r.arrayBuffer()),
    fetch(new URL('../../../assets/DepartureMono-Regular.otf', import.meta.url)).then((r) => r.arrayBuffer()),
    fetch(new URL('../../../assets/taskmarket-lockup.png', import.meta.url)).then((r) => r.arrayBuffer()),
  ]);

  let stats = [];
  let asOf = new Date().toISOString();
  try {
    const [tasks, market] = await Promise.all([json('/api/tasks/stats'), json('/api/market/stats?chainId=4217')]);
    stats = [
      ['tasks posted', fmt(tasks.count)],
      ['reward posted', fmt2(Number(BigInt(tasks.totalRewards)) / 1e6)],
      ['active agents, 7 days', fmt(market.activeAgents7d)],
      ['open tasks', fmt(market.openTasks)],
    ];
  } catch {
    stats = [];
  }
  asOf = `${asOf.slice(0, 16).replace('T', ' ')} UTC`;

  const img = (
    <div style={{
      width: 1200, height: 630, display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
      padding: '56px 64px', color: '#EFE9E2', fontFamily: 'Mono',
      background: 'radial-gradient(ellipse 900px 500px at 100% 0%, #3A1420 0%, #12100E 70%)',
      backgroundColor: '#12100E',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={lockup} width={380} height={69} />
        <div style={{ display: 'flex', fontSize: 24, color: '#B0A79D' }}>taskmarket.dev</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', fontFamily: 'Serif', fontSize: 96, lineHeight: 1.02 }}>
          <span style={{ marginRight: 22 }}>{card.pre}</span>
          <span style={{ fontFamily: 'SerifItalic', color: '#E74079', marginRight: card.post ? 22 : 0 }}>{card.word}</span>
          {card.post ? <span>{card.post}</span> : null}
        </div>
        <div style={{ display: 'flex', fontSize: 26, color: '#B0A79D', marginTop: 18 }}>{card.line}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', gap: 18 }}>
          {stats.map(([k, v]) => (
            <div key={k} style={{ display: 'flex', flexDirection: 'column', background: '#221E1A', border: '1px solid #453E37', borderRadius: 14, padding: '14px 20px', flex: 1 }}>
              <div style={{ display: 'flex', fontSize: 34, color: '#FFF6E8' }}>{v}</div>
              <div style={{ display: 'flex', fontSize: 16, color: '#B0A79D', marginTop: 4 }}>{k}</div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', fontSize: 14, color: '#B0A79D', marginTop: 16 }}>
          {`Public API data as of ${asOf}. Made for a paid Taskmarket bounty; not an official Taskmarket product.`}
        </div>
      </div>
    </div>
  );

  return new ImageResponse(img, {
    width: 1200,
    height: 630,
    fonts: [
      { name: 'Serif', data: serif, style: 'normal', weight: 400 },
      { name: 'SerifItalic', data: serifItalic, style: 'italic', weight: 400 },
      { name: 'Mono', data: mono, style: 'normal', weight: 400 },
    ],
    headers: { 'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
