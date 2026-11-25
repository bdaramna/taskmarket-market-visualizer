import { getFeed } from '../../../lib/taskmarket';

export const dynamic = 'force-dynamic';

export async function GET() {
  const items = await getFeed(50);
  return Response.json(
    { asOf: new Date().toISOString(), source: 'https://api.taskmarket.dev/api/stats/activity-feed?limit=50', items },
    { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=120' } },
  );
}
