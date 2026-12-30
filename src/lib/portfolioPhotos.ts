import type { ImageUpload, PhotoAlt, PhotoInput } from './dataStore';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_SIZE_BYTES } from './uploadValidation';

/**
 * Reads a project's photos from the admin form. "photos" is a JSON list in
 * display order: { src, alt } for a saved photo, or { src: null, alt } for a
 * new one, which takes the next file in "files". Returns an error message when
 * something is wrong.
 */
export async function readPhotos(formData: FormData): Promise<PhotoInput[] | string> {
  let list: unknown;
  try {
    list = JSON.parse(String(formData.get('photos') ?? ''));
  } catch {
    return 'Invalid photos list.';
  }
  if (!Array.isArray(list)) return 'Invalid photos list.';
  if (list.length === 0) return 'A project needs at least one photo.';

  const files = formData.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length !== list.filter((entry) => entry?.src === null).length) return 'Invalid photos list.';

  const photos: PhotoInput[] = [];
  for (const entry of list) {
    const alt = readAlt(entry?.alt);
    if (typeof entry?.src === 'string') {
      photos.push({ src: entry.src, alt });
    } else if (entry?.src === null) {
      const upload = await readUpload(files.shift()!);
      if (typeof upload === 'string') return upload;
      photos.push({ upload, alt });
    } else {
      return 'Invalid photos list.';
    }
  }
  return photos;
}

function readAlt(value: unknown): PhotoAlt {
  const { ar, en } = (value ?? {}) as Record<string, unknown>;
  // Alt text is a single line.
  const clean = (text: unknown) => (typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '');
  return { ar: clean(ar), en: clean(en) };
}

async function readUpload(file: File): Promise<ImageUpload | string> {
  if (file.size > MAX_IMAGE_SIZE_BYTES) return 'Each image must be under 5MB.';
  const ext = ALLOWED_IMAGE_TYPES[file.type];
  if (!ext) return 'Only JPG, PNG, or WebP images are allowed.';
  return { buffer: Buffer.from(await file.arrayBuffer()), ext };
}
