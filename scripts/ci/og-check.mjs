// CI only: every view's page names a share card, and every card is a 1200x630 PNG.
// Usage: node scripts/ci/og-check.mjs <base-url>
const base = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '');
const VIEWS = ['flow', 'swarm', 'speed', 'growth', 'numbers', 'trends', 'posters', 'modes', 'crowding', 'heatmap', 'feed'];
let bad = 0;
function png(buf) {
  const sig = buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
  return sig ? { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) } : null;
}
async function card(url, label) {
  const t = Date.now();
  const r = await fetch(url);
  const buf = Buffer.from(await r.arrayBuffer());
  const dim = png(buf);
  const ok = r.ok && r.headers.get('content-type') === 'image/png' && dim && dim.w === 1200 && dim.h === 630;
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'BAD '} ${label} ${r.status} ${r.headers.get('content-type')} ${dim ? `${dim.w}x${dim.h}` : 'not a PNG'} ${buf.length} bytes ${Date.now() - t} ms  ${url}`);
}
for (const v of VIEWS) {
  const html = await (await fetch(`${base}/view/${v}`)).text();
  const og = /<meta property="og:image" content="([^"]+)"/.exec(html)?.[1]?.replace(/&amp;/g, '&');
  const tw = /<meta name="twitter:image" content="([^"]+)"/.exec(html)?.[1];
  const desc = /<meta property="og:description" content="([^"]+)"/.exec(html)?.[1];
  if (!og || !tw) { bad++; console.log(`BAD  /view/${v}: og:image ${og} twitter:image ${tw}`); }
  console.log(`     /view/${v} og:image=${og}\n     description: ${desc}`);
  await card(`${base}/og/${v}`, `/og/${v}`);
}
await card(`${base}/og/flow`, 'home card');
if (bad) { console.log(`${bad} problems`); process.exit(1); }
console.log('All share cards are 1200x630 PNGs.');
