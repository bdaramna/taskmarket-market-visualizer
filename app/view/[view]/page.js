import { notFound } from 'next/navigation';
import Dashboard from '../../../components/Dashboard';
import { getSnapshot } from '../../../lib/snapshot';
import { VIEWS } from '../../../lib/format';

export const revalidate = 300;
export const dynamicParams = false;

export function generateStaticParams() {
  return VIEWS.map((v) => ({ view: v.id }));
}

export async function generateMetadata({ params }) {
  const { view } = await params;
  const v = VIEWS.find((x) => x.id === view);
  if (!v) return {};
  const title = `${v.title} · Taskmarket, live`;
  return {
    title,
    openGraph: { title, images: [{ url: `/og/${v.id}`, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title, images: [`/og/${v.id}`] },
    alternates: { canonical: `/view/${v.id}` },
  };
}

export default async function ViewPage({ params }) {
  const { view } = await params;
  if (!VIEWS.some((v) => v.id === view)) notFound();
  const s = await getSnapshot();
  return <Dashboard s={s} focus={view} />;
}
