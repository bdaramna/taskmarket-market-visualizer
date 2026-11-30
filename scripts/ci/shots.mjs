// CI only: screenshots of every view at 390, 800 and 1440 px with headless Chromium, the
// 1200x630 hero image, and a check that no money-flow label is cut off.
// Usage: node scripts/ci/shots.mjs <base-url> <out-dir>
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';

const base = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '');
const out = process.argv[3] || 'shots';
const VIEWS = ['flow', 'swarm', 'speed', 'growth', 'numbers', 'trends', 'posters', 'modes', 'crowding', 'heatmap', 'feed'];
const WIDTHS = [390, 800, 1440];
await mkdir(out, { recursive: true });

const browser = await chromium.launch();
const report = { clipped: [], overflow: [], errors: [] };

async function page(width, height = 900) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: width < 500 ? 2 : 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => report.errors.push(`${width}px: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') report.errors.push(`${width}px console: ${m.text()}`); });
  return { ctx, p };
}

for (const w of WIDTHS) {
  const { ctx, p } = await page(w);
  await p.goto(`${base}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${out}/home-top-${w}.png` });
  report[`lcp-${w}`] = await p.evaluate(() => new Promise((res) => {
    new PerformanceObserver((l) => {
      const e = l.getEntries().at(-1);
      res({ ms: Math.round(e.startTime), size: e.size, el: e.element ? `${e.element.tagName}.${e.element.className} "${(e.element.textContent || '').slice(0, 40)}"` : e.url });
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    setTimeout(() => res(null), 2000);
  }));
  await p.screenshot({ path: `${out}/home-full-${w}.png`, fullPage: true });
  const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (ov > 0) report.overflow.push(`${w}px: page is ${ov}px wider than the screen`);
  for (const chain of ['tempo', 'base']) {
    await p.goto(`${base}/view/flow?chain=${chain}`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(600);
    const clipped = await p.evaluate(() => {
      const svg = document.querySelector('#flow svg.flow-svg');
      if (!svg) return ['no flow svg'];
      const box = svg.getBoundingClientRect();
      const card = svg.closest('section').getBoundingClientRect();
      return [...svg.querySelectorAll('text')].filter((t) => {
        const r = t.getBoundingClientRect();
        return r.left < Math.max(box.left, card.left) - 1 || r.right > Math.min(box.right, card.right) + 1;
      }).map((t) => t.textContent);
    });
    if (clipped.length) report.clipped.push(`${w}px ${chain}: ${clipped.join(' | ')}`);
    if (chain === 'base') await p.locator('#flow').screenshot({ path: `${out}/flow-base-${w}.png` });
  }
  for (const v of VIEWS) {
    await p.goto(`${base}/view/${v}`, { waitUntil: 'networkidle' });
    await p.waitForTimeout(500);
    await p.locator(`#${v}`).screenshot({ path: `${out}/${v}-${w}.png` });
  }
  await ctx.close();
}

// Hero image: the top of the home page at 1200x630, as a share-size picture.
{
  // 1500x788 CSS px at 0.8 scale = a 1200x630 PNG with the whole flow card in it.
  const big = await browser.newContext({ viewport: { width: 1500, height: 788 }, deviceScaleFactor: 0.8, reducedMotion: 'reduce' });
  const hp = await big.newPage();
  await hp.goto(`${base}/view/flow`, { waitUntil: 'networkidle' });
  await hp.addStyleTag({ content: '#flow .share{display:none} #flow > p.sub{display:none}' });
  await hp.waitForTimeout(800);
  await hp.evaluate(() => { const el = document.querySelector('#flow'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 14); });
  await hp.waitForTimeout(300);
  await hp.screenshot({ path: `${out}/hero.png` });
  await big.close();
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  await p.goto(`${base}/`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${out}/hero-home.png` });
  await ctx.close();
}

await browser.close();
await writeFile(`${out}/report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (report.clipped.length || report.overflow.length) process.exitCode = 1;
