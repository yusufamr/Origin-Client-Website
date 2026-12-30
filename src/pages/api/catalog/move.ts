import type { APIRoute } from 'astro';
import { isAuthorized } from '../../../lib/adminAuth';
import { moveCatalogEntry } from '../../../lib/catalogStore';

// Without a serviceId, applies to the section itself.
export const POST: APIRoute = async ({ request, cookies }) => {
  if (!isAuthorized(request, cookies)) return fail('Unauthorized.', 401);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return fail('Invalid request body.', 400);
  }

  const sectionId = typeof body.sectionId === 'string' ? body.sectionId : '';
  const serviceId = typeof body.serviceId === 'string' ? body.serviceId : '';
  if (!sectionId) return fail('Missing sectionId.', 400);
  const direction = body.direction;
  if (direction !== 'up' && direction !== 'down') return fail('Invalid direction.', 400);

  if (!(await moveCatalogEntry(sectionId, serviceId, direction))) return fail('Not found. Refresh and try again.', 404);
  return Response.json({ ok: true });
};

function fail(error: string, status: number): Response {
  return Response.json({ ok: false, error }, { status });
}
