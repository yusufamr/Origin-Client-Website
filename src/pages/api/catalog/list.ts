import type { APIRoute } from 'astro';
import { isAuthorized } from '../../../lib/adminAuth';
import { getCatalog } from '../../../lib/catalogStore';

export const GET: APIRoute = async ({ request, cookies }) => {
  if (!isAuthorized(request, cookies)) {
    return Response.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  }
  return Response.json({ ok: true, sections: await getCatalog() });
};
