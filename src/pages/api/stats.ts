import type { APIRoute } from 'astro';
import { isAuthorized } from '../../lib/adminAuth';
import { parseStats } from '../../lib/stats';
import { getStats, saveStats } from '../../lib/statsStore';

export const GET: APIRoute = async ({ request, cookies }) => {
  if (!isAuthorized(request, cookies)) return fail('Unauthorized.', 401);
  return Response.json({ ok: true, stats: await getStats() });
};

export const POST: APIRoute = async ({ request, cookies }) => {
  if (!isAuthorized(request, cookies)) return fail('Unauthorized.', 401);

  const stats = parseStats(await request.json().catch(() => null));
  if (!stats) return fail('Every number must be a whole number above 0, and the year must not be in the future.', 400);

  await saveStats(stats);
  return Response.json({ ok: true, stats });
};

function fail(error: string, status: number): Response {
  return Response.json({ ok: false, error }, { status });
}
