import Dashboard from '../components/Dashboard';
import { getSnapshot } from '../lib/snapshot';
import { cardText } from '../lib/cards';

// Rendered on each request from the server-side snapshot (see lib/snapshot.js for the
// freshness rules), so no visitor is ever served a page older than the snapshot allows.
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function generateMetadata() {
  let description;
  try { description = cardText('flow', await getSnapshot()).description; } catch { return {}; }
  const img = { url: `/og/flow?v=${Math.floor(Date.now() / 600000)}`, width: 1200, height: 630, alt: 'Where the money goes' };
  return { description, openGraph: { description, images: [img] }, twitter: { description, images: [img.url] } };
}

export default async function Page() {
  const s = await getSnapshot();
  return <Dashboard s={s} />;
}
