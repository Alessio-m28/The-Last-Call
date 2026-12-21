/**
 * v6.1 — MODE CAUCHEMAR : état, top 10 local hors ligne et succès dédiés.
 * Stockage séparé `tlc.cauchemar.v1` (hors sauvegardes 0–11, Nuit blanche, NG+).
 */
import {
  CAUCHEMAR_NIGHTS_COUNT,
  CAUCHEMAR_STORAGE_KEY,
  CAUCHEMAR_TOP_MAX,
  type CauchemarHandicapId,
} from '../data/cauchemar';

export { CAUCHEMAR_STORAGE_KEY };

export interface CauchemarScoreEntry {
  score: number;
  nights: number;
  correct: number;
  total: number;
  endedAtNight: number;
  victory: boolean;
  at: number;
}

export interface CauchemarStore {
  version: 1;
  runs: number;
  bestScore: number;
  bestNights: number;
  scores: CauchemarScoreEntry[];
}

export interface CauchemarRunSummary {
  score: number;
  nights: number;
  correct: number;
  total: number;
  endedAtNight: number;
  victory: boolean;
}

export interface CauchemarCompletion extends CauchemarRunSummary {
  rank: number;
  store: CauchemarStore;
  achievementIds: string[];
  handicaps: CauchemarHandicapId[];
}

export const CAUCHEMAR_ACHIEVEMENT_IDS = ['cg_first', 'cg_five', 'cg_eleven', 'cg_3000'] as const;

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function normalizeEntry(raw: unknown): CauchemarScoreEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const int = (v: unknown, min: number, max: number): number | null =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.floor(v))) : null;
  const score = int(o.score, 0, 100000);
  const nights = int(o.nights, 0, CAUCHEMAR_NIGHTS_COUNT);
  const correct = int(o.correct, 0, 100);
  const total = int(o.total, 0, 100);
  const endedAtNight = int(o.endedAtNight, 1, CAUCHEMAR_NIGHTS_COUNT);
  if (score === null || nights === null || correct === null || total === null || endedAtNight === null) return null;
  return {
    score,
    nights,
    correct,
    total,
    endedAtNight,
    victory: o.victory === true || nights >= CAUCHEMAR_NIGHTS_COUNT,
    at: typeof o.at === 'number' && Number.isFinite(o.at) ? o.at : 0,
  };
}

export function emptyCauchemarStore(): CauchemarStore {
  return { version: 1, runs: 0, bestScore: 0, bestNights: 0, scores: [] };
}

export function normalizeCauchemarStore(raw: unknown): CauchemarStore {
  const out = emptyCauchemarStore();
  if (!raw || typeof raw !== 'object') return out;
  const o = raw as Record<string, unknown>;
  if (Array.isArray(o.scores)) {
    for (const item of o.scores) {
      const entry = normalizeEntry(item);
      if (entry) out.scores.push(entry);
    }
  }
  out.scores.sort((a, b) => b.score - a.score || a.at - b.at);
  out.scores = out.scores.slice(0, CAUCHEMAR_TOP_MAX);
  out.runs = typeof o.runs === 'number' && Number.isFinite(o.runs) && o.runs >= 0 ? Math.floor(o.runs) : out.scores.length;
  out.bestScore = Math.max(
    typeof o.bestScore === 'number' && Number.isFinite(o.bestScore) ? Math.floor(o.bestScore) : 0,
    out.scores[0]?.score ?? 0,
  );
  out.bestNights = Math.max(
    typeof o.bestNights === 'number' && Number.isFinite(o.bestNights) ? Math.floor(o.bestNights) : 0,
    ...out.scores.map((e) => e.nights),
    0,
  );
  out.bestNights = Math.max(0, Math.min(CAUCHEMAR_NIGHTS_COUNT, out.bestNights));
  return out;
}

export function loadCauchemarStore(): CauchemarStore {
  try {
    const raw = storage()?.getItem(CAUCHEMAR_STORAGE_KEY);
    return raw ? normalizeCauchemarStore(JSON.parse(raw)) : emptyCauchemarStore();
  } catch {
    return emptyCauchemarStore();
  }
}

export function saveCauchemarStore(store: CauchemarStore): void {
  try {
    storage()?.setItem(CAUCHEMAR_STORAGE_KEY, JSON.stringify(normalizeCauchemarStore(store)));
  } catch {
    /* stockage indisponible */
  }
}

export function cauchemarAchievementIds(store: CauchemarStore): string[] {
  const ids: string[] = [];
  if (store.bestNights >= 1) ids.push('cg_first');
  if (store.bestNights >= 5) ids.push('cg_five');
  if (store.bestNights >= CAUCHEMAR_NIGHTS_COUNT) ids.push('cg_eleven');
  if (store.bestScore >= 3000) ids.push('cg_3000');
  return ids;
}

/** Enregistre une fin de Cauchemar (victoire ou vie perdue) dans le top 10 local hors ligne. */
export function completeCauchemarRun(summary: CauchemarRunSummary, handicaps: CauchemarHandicapId[] = [], now: number = Date.now()): CauchemarCompletion {
  const store = loadCauchemarStore();
  const entry: CauchemarScoreEntry = {
    score: Math.max(0, Math.floor(summary.score)),
    nights: Math.max(0, Math.min(CAUCHEMAR_NIGHTS_COUNT, Math.floor(summary.nights))),
    correct: Math.max(0, Math.floor(summary.correct)),
    total: Math.max(0, Math.floor(summary.total)),
    endedAtNight: Math.max(1, Math.min(CAUCHEMAR_NIGHTS_COUNT, Math.floor(summary.endedAtNight))),
    victory: summary.victory === true || summary.nights >= CAUCHEMAR_NIGHTS_COUNT,
    at: now,
  };
  store.runs += 1;
  store.bestScore = Math.max(store.bestScore, entry.score);
  store.bestNights = Math.max(store.bestNights, entry.nights);
  store.scores.push(entry);
  store.scores.sort((a, b) => b.score - a.score || a.at - b.at);
  store.scores = store.scores.slice(0, CAUCHEMAR_TOP_MAX);
  const idx = store.scores.findIndex((e) => e.at === entry.at && e.score === entry.score && e.nights === entry.nights);
  saveCauchemarStore(store);
  return {
    ...entry,
    rank: idx,
    store: loadCauchemarStore(),
    achievementIds: cauchemarAchievementIds(store),
    handicaps: [...handicaps],
  };
}
