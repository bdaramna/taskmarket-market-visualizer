import { notFound } from 'next/navigation';
import Dashboard from '../../../components/Dashboard';
import { getSnapshot } from '../../../lib/snapshot';
import { VIEWS } from '../../../lib/format';
import { cardText } from '../../../lib/cards';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function generateMetadata({ params }) {
  const { view } = await params;
  const v = VIEWS.find((x) => x.id === view);
  if (!v) return {};
  const title = `${v.title} · Taskmarket, live`;
  let description = v.title;
  try { description = cardText(view, await getSnapshot()).description; } catch { /* keep the plain title */ }
  // A changing query string makes X and LinkedIn fetch a fresh card instead of an old cached one.
  const img = { url: `/og/${v.id}?v=${Math.floor(Date.now() / 600000)}`, width: 1200, height: 630, alt: v.title };
  return {
    title,
    description,
    openGraph: { title, description, url: `/view/${v.id}`, images: [img], type: 'website' },
    twitter: { card: 'summary_large_image', title, description, images: [img.url] },
    alternates: { canonical: `/view/${v.id}` },
  };
}

export default async function ViewPage({ params }) {
  const { view } = await params;
  if (!VIEWS.some((v) => v.id === view)) notFound();
  const s = await getSnapshot();
  return <Dashboard s={s} focus={view} />;
}
