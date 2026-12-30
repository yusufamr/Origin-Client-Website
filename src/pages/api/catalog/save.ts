import type { APIRoute } from 'astro';
import { isAuthorized } from '../../../lib/adminAuth';
import { saveSection, saveService, type CatalogTextFields } from '../../../lib/catalogStore';
import type { ImageUpload } from '../../../lib/dataStore';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_SIZE_BYTES } from '../../../lib/uploadValidation';

// Adds or updates a section (kind=section) or a service (kind=service).
// An empty id means "add".
export const POST: APIRoute = async ({ request, cookies }) => {
  if (!isAuthorized(request, cookies)) return fail('Unauthorized.', 401);

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return fail('Invalid form data.', 400);
  }

  const text = (key: string) => String(formData.get(key) ?? '').trim();
  const kind = text('kind');
  if (kind !== 'section' && kind !== 'service') return fail('Invalid kind.', 400);

  const fields: CatalogTextFields = {
    nameEn: text('nameEn'),
    nameAr: text('nameAr'),
    descriptionEn: text('descriptionEn'),
    descriptionAr: text('descriptionAr'),
  };
  if (Object.values(fields).some((value) => !value)) {
    return fail('Name and description are required in both languages.', 400);
  }

  let image: ImageUpload | null = null;
  const file = formData.get('image');
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_IMAGE_SIZE_BYTES) return fail('The photo must be under 5MB.', 400);
    const ext = ALLOWED_IMAGE_TYPES[file.type];
    if (!ext) return fail('Only JPG, PNG, or WebP images are allowed.', 400);
    image = { buffer: Buffer.from(await file.arrayBuffer()), ext };
  }

  const id = text('id');
  const item =
    kind === 'section'
      ? await saveSection(id, fields, image)
      : await saveService(text('sectionId'), id, fields, image);
  if (!item) return fail('Not found. Refresh and try again.', 404);

  return Response.json({ ok: true, item }, { status: id ? 200 : 201 });
};

function fail(error: string, status: number): Response {
  return Response.json({ ok: false, error }, { status });
}
