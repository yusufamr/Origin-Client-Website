import type { PortfolioItem } from './dataStore';

/** Project descriptions are plain text: the first line is the title, the rest is the details. */
export function splitDescription(text: string): { title: string; details: string } {
  const [title, ...rest] = text.trim().split(/\r?\n/);
  return { title, details: rest.join('\n').trim() };
}

/** Alt text written for a photo in the admin, or the project title when there is none. */
export function photoAlt(item: PortfolioItem, src: string, lang: 'ar' | 'en'): string {
  return item.imageAlts?.[src]?.[lang] || splitDescription(lang === 'ar' ? item.descriptionAr : item.descriptionEn).title;
}
