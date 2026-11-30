import { getSnapshot } from '../../../lib/snapshot';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// The exact snapshot the pages are built from, so every number can be traced.
export async function GET() {
  const s = await getSnapshot();
  return Response.json(s, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=60' } });
}
