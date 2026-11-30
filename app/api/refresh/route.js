import { revalidateTag } from 'next/cache';
import { getSnapshot, ageMs } from '../../../lib/snapshot';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Called by the scheduled job (.github/workflows/keep-fresh.yml) and safe for anyone to call:
// it only rebuilds when the snapshot is more than 60 seconds old, so the API is asked at
// most about once a minute however often this is hit. It reads public data and changes nothing else.
const MIN_AGE_MS = 60 * 1000;

export async function GET() {
  const before = await getSnapshot();
  const age = ageMs(before);
  if (age < MIN_AGE_MS) {
    return Response.json({ rebuilt: false, asOf: before.asOf, ageSeconds: Math.round(age / 1000) }, { headers: { 'Cache-Control': 'no-store' } });
  }
  // Mark the cached snapshot out of date, then read it again, which rebuilds it.
  revalidateTag('snapshot');
  const after = await getSnapshot();
  return Response.json({
    rebuilt: after.asOf !== before.asOf, asOf: after.asOf, buildMs: after.buildMs, previousAsOf: before.asOf,
  }, { headers: { 'Cache-Control': 'no-store' } });
}
