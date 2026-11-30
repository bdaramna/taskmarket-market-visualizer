import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { getSnapshot } from '../../../lib/snapshot';
import { cardText } from '../../../lib/cards';
import { VIEWS } from '../../../lib/format';

// One share card per view, drawn from the same snapshot as the page, with live numbers.
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const asset = (f) => readFile(join(process.cwd(), 'assets', f));

export async function GET(_req, { params }) {
  const { view: raw } = await params;
  const view = VIEWS.some((v) => v.id === raw) ? raw : 'flow';
  const [serif, serifItalic, mono, lockup] = await Promise.all([
    asset('InstrumentSerif-Regular.ttf'), asset('InstrumentSerif-Italic.ttf'), asset('DepartureMono-Regular.otf'), asset('taskmarket-lockup.png'),
  ]);
  const lockupSrc = `data:image/png;base64,${Buffer.from(lockup).toString('base64')}`;

  let card, asOf;
  try {
    const s = await getSnapshot();
    card = cardText(view, s);
    asOf = `${s.asOf.slice(0, 16).replace('T', ' ')} UTC`;
  } catch {
    card = { pre: 'The market,', word: 'live.', post: '', line: 'Taskmarket public data', stats: [] };
    asOf = null;
  }
  const bars = (card.bars || []).slice(-28);
  const bmax = Math.max(1, ...bars);

  const img = (
    <div style={{
      width: 1200, height: 630, display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
      padding: '52px 64px', color: '#EFE9E2', fontFamily: 'Mono',
      background: 'radial-gradient(ellipse 900px 500px at 100% 0%, #3A1420 0%, #12100E 70%)', backgroundColor: '#12100E',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={lockupSrc} width={330} height={60} />
        <div style={{ display: 'flex', fontSize: 22, color: '#B0A79D' }}>taskmarket.dev</div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 760 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', fontFamily: 'Serif', fontSize: 92, lineHeight: 1.02 }}>
            <span style={{ marginRight: 22 }}>{card.pre}</span>
            <span style={{ fontFamily: 'SerifItalic', color: '#E74079', marginRight: card.post ? 22 : 0 }}>{card.word}</span>
            {card.post ? <span>{card.post}</span> : null}
          </div>
          <div style={{ display: 'flex', fontSize: 24, color: '#B0A79D', marginTop: 16 }}>{card.line}</div>
        </div>
        {bars.length > 1 ? (
          <div style={{ display: 'flex', alignItems: 'flex-end', height: 150, width: 300, gap: 3 }}>
            {bars.map((v, i) => (
              <div key={i} style={{ display: 'flex', flex: 1, height: Math.max(3, (v / bmax) * 150), background: i === bars.length - 1 ? '#E74079' : '#EFE9E2', opacity: i === bars.length - 1 ? 1 : 0.75, borderRadius: 2 }} />
            ))}
          </div>
        ) : null}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', gap: 16 }}>
          {card.stats.map(([v, k]) => (
            <div key={k} style={{ display: 'flex', flexDirection: 'column', background: '#221E1A', border: '1px solid #453E37', borderRadius: 14, padding: '14px 20px', flex: 1 }}>
              <div style={{ display: 'flex', fontSize: 34, color: '#FFF6E8' }}>{v}</div>
              <div style={{ display: 'flex', fontSize: 16, color: '#B0A79D', marginTop: 4 }}>{k}</div>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', fontSize: 14, color: '#B0A79D', marginTop: 16 }}>
          {`${asOf ? `Public API data as of ${asOf}. ` : ''}Made for a paid Taskmarket bounty; not an official Taskmarket product.`}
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
    headers: { 'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=300' },
  });
}
