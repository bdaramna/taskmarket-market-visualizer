import { getSnapshot } from '../../../lib/snapshot';

export const revalidate = 300;

// The exact snapshot the page is built from, so every number can be traced.
export async function GET() {
  const s = await getSnapshot();
  return Response.json(s, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' } });
}
