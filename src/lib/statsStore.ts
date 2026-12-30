import path from 'node:path';
import { DATA_DIR, readJson, writeJson } from './dataStore';
import { DEFAULT_STATS, type Stats } from './stats';

const STATS_JSON_PATH = path.join(DATA_DIR, 'src/content/stats/stats.json');

export async function getStats(): Promise<Stats> {
  return { ...DEFAULT_STATS, ...(await readJson<Partial<Stats>>(STATS_JSON_PATH, {})) };
}

export async function saveStats(stats: Stats): Promise<void> {
  await writeJson(STATS_JSON_PATH, stats);
}
