import type { APIRoute } from 'astro';
import { isAuthorized } from '../../../lib/adminAuth';
import { updatePortfolioItem, type PortfolioTextFields } from '../../../lib/dataStore';
import { readPhotos } from '../../../lib/portfolioPhotos';

export const POST: APIRoute = async ({ request, cookies }) => {
  if (!isAuthorized(request, cookies)) {
    return json({ ok: false, error: 'Unauthorized.' }, 401);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return json({ ok: false, error: 'Invalid form data.' }, 400);
  }

  const id = String(formData.get('id') ?? '').trim();
  const descriptionAr = String(formData.get('descriptionAr') ?? '').trim();
  const descriptionEn = String(formData.get('descriptionEn') ?? '').trim();
  const date = String(formData.get('date') ?? '').trim();

  if (!id) return json({ ok: false, error: 'Missing id.' }, 400);
  if (!descriptionAr || !descriptionEn) {
    return json({ ok: false, error: 'Both Arabic and English descriptions are required.' }, 400);
  }
  if (!date) {
    return json({ ok: false, error: 'Date is required.' }, 400);
  }

  const photos = await readPhotos(formData);
  if (typeof photos === 'string') return json({ ok: false, error: photos }, 400);

  const fields: PortfolioTextFields = { descriptionAr, descriptionEn, date };
  const item = await updatePortfolioItem(id, fields, photos);
  if (!item) return json({ ok: false, error: 'Project or photos not found. Refresh and try again.' }, 404);

  return json({ ok: true, item });
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
