import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DATA_DIR, readJson, uniqueSlug, unlinkPublicFile, writeJson, type ImageUpload } from './dataStore';

const CATALOG_JSON_PATH = path.join(DATA_DIR, 'src/content/catalog/catalog.json');
const CATALOG_IMAGES_DIR = path.join(DATA_DIR, 'public/catalog');

export interface CatalogTextFields {
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
}

export interface CatalogService extends CatalogTextFields {
  id: string;
  /** Public path of the photo, or '' when none was uploaded. */
  image: string;
}

// Array order in the JSON file is the display order, for sections and services.
export interface CatalogSection extends CatalogService {
  slug: string;
  services: CatalogService[];
}

export async function getCatalog(): Promise<CatalogSection[]> {
  return readJson<CatalogSection[]>(CATALOG_JSON_PATH, []);
}

export async function getSectionBySlug(slug: string): Promise<CatalogSection | undefined> {
  return (await getCatalog()).find((s) => s.slug === slug);
}

async function saveImage(id: string, image: ImageUpload | null): Promise<string> {
  if (!image) return '';
  await mkdir(CATALOG_IMAGES_DIR, { recursive: true });
  const filename = `${id}-${Date.now()}${image.ext}`;
  await writeFile(path.join(CATALOG_IMAGES_DIR, filename), image.buffer);
  return `/catalog/${filename}`;
}

/** Adds an entry when id is empty, otherwise updates it. Returns null if the id is unknown. */
export async function saveSection(
  id: string,
  fields: CatalogTextFields,
  image: ImageUpload | null
): Promise<CatalogSection | null> {
  const sections = await getCatalog();

  if (!id) {
    const newId = Date.now().toString();
    const section: CatalogSection = {
      id: newId,
      slug: uniqueSlug(fields.nameEn, sections),
      ...fields,
      image: await saveImage(newId, image),
      services: [],
    };
    sections.push(section);
    await writeJson(CATALOG_JSON_PATH, sections);
    return section;
  }

  const section = sections.find((s) => s.id === id);
  if (!section) return null;
  await updateEntry(section, fields, image, sections);
  return section;
}

export async function saveService(
  sectionId: string,
  id: string,
  fields: CatalogTextFields,
  image: ImageUpload | null
): Promise<CatalogService | null> {
  const sections = await getCatalog();
  const section = sections.find((s) => s.id === sectionId);
  if (!section) return null;

  if (!id) {
    const newId = Date.now().toString();
    const service: CatalogService = { id: newId, ...fields, image: await saveImage(newId, image) };
    section.services.push(service);
    await writeJson(CATALOG_JSON_PATH, sections);
    return service;
  }

  const service = section.services.find((s) => s.id === id);
  if (!service) return null;
  await updateEntry(service, fields, image, sections);
  return service;
}

async function updateEntry(
  entry: CatalogService,
  fields: CatalogTextFields,
  image: ImageUpload | null,
  sections: CatalogSection[]
): Promise<void> {
  const oldImage = entry.image;
  Object.assign(entry, fields);
  if (image) entry.image = await saveImage(entry.id, image);
  await writeJson(CATALOG_JSON_PATH, sections);
  if (image && oldImage) await unlinkPublicFile(oldImage);
}

/** Deletes a service, or the whole section with its services when serviceId is empty. */
export async function deleteCatalogEntry(sectionId: string, serviceId: string): Promise<boolean> {
  const sections = await getCatalog();
  const section = sections.find((s) => s.id === sectionId);
  if (!section) return false;

  const list: CatalogService[] = serviceId ? section.services : sections;
  const index = list.findIndex((e) => e.id === (serviceId || sectionId));
  if (index === -1) return false;

  const [removed] = list.splice(index, 1);
  await writeJson(CATALOG_JSON_PATH, sections);

  const images = [removed.image, ...(serviceId ? [] : section.services.map((s) => s.image))];
  for (const image of images) {
    if (image) await unlinkPublicFile(image);
  }
  return true;
}

export async function moveCatalogEntry(
  sectionId: string,
  serviceId: string,
  direction: 'up' | 'down'
): Promise<boolean> {
  const sections = await getCatalog();
  const section = sections.find((s) => s.id === sectionId);
  if (!section) return false;

  const list: CatalogService[] = serviceId ? section.services : sections;
  const index = list.findIndex((e) => e.id === (serviceId || sectionId));
  const target = direction === 'up' ? index - 1 : index + 1;
  if (index === -1 || target < 0 || target >= list.length) return false;

  [list[index], list[target]] = [list[target], list[index]];
  await writeJson(CATALOG_JSON_PATH, sections);
  return true;
}
