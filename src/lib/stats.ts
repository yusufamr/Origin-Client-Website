// Company numbers shown on the home page, About page and in structured data.
// Safe to import in the browser; reading and saving is in statsStore.ts.
export const STAT_KEYS = [
  'sites',
  'governorates',
  'reviews',
  'videos',
  'videoViews',
  'foundedYear',
  'facebook',
  'tiktok',
  'instagram',
  'youtube',
] as const;

export type StatKey = (typeof STAT_KEYS)[number];
export type Stats = Record<StatKey, number>;

/** Used for any number not yet saved from the admin. */
export const DEFAULT_STATS: Stats = {
  sites: 1800,
  governorates: 16,
  reviews: 200,
  videos: 600,
  videoViews: 100_000_000,
  foundedYear: 2020,
  facebook: 265_000,
  tiktok: 70_000,
  instagram: 45_000,
  youtube: 25_000,
};

const SHORTENED: StatKey[] = ['videoViews', 'facebook', 'tiktok', 'instagram', 'youtube'];

/** Number without a plus sign: 1,800 / 265K / 265 ألف. Shortened numbers round down, so they never overstate. */
function formatNumber(key: StatKey, value: number, lang: 'ar' | 'en'): string {
  if (key === 'foundedYear') return String(value);
  const locale = lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en';
  if (!SHORTENED.includes(key)) return value.toLocaleString('en');
  const options = {
    notation: 'compact',
    compactDisplay: lang === 'ar' || key === 'videoViews' ? 'long' : 'short',
    roundingMode: 'floor',
  };
  return new Intl.NumberFormat(locale, options as Intl.NumberFormatOptions).format(value);
}

/** Number as shown in the stats section: +1,800 in Arabic, 1,800+ in English. */
export function formatStat(key: StatKey, value: number, lang: 'ar' | 'en'): string {
  const number = formatNumber(key, value, lang);
  if (key === 'foundedYear') return number;
  return lang === 'ar' ? `+${number}` : `${number}+`;
}

/** Replaces placeholders such as {sites} in a dictionary text. */
export function fillStats(text: string, stats: Stats, lang: 'ar' | 'en'): string {
  return text.replace(/\{(\w+)\}/g, (match, key) =>
    key in stats ? formatNumber(key as StatKey, stats[key as StatKey], lang) : match
  );
}

/** Returns the numbers when all are valid, otherwise null. */
export function parseStats(input: unknown): Stats | null {
  if (typeof input !== 'object' || input === null) return null;
  const values = input as Record<string, unknown>;
  const stats = {} as Stats;
  for (const key of STAT_KEYS) {
    const value = values[key];
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) return null;
    stats[key] = value;
  }
  if (stats.foundedYear < 1900 || stats.foundedYear > new Date().getFullYear()) return null;
  return stats;
}
