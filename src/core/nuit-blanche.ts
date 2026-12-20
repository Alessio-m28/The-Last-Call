/**
 * v5.9 — MODE NUIT BLANCHE : classement local top 10 et seuils de succès.
 * Stockage séparé : tlc.nuitblanche.v1 (hors sauvegardes 1–7 et profils de jeu).
 */
import {
  NUIT_BLANCHE_NIGHTS_COUNT,
  NUIT_BLANCHE_STORAGE_KEY,
  NUIT_BLANCHE_TOP_MAX,
} from '../data/nuit-blanche';

export { NUIT_BLANCHE_STORAGE_KEY };

export interface NuitBlaqueScoreEntry {
  score: number;
  nights: number;
  correct: number;
  total: number;
  endedAtNight: number;
  victory: boolean;
  at: number;
}

export interface NuitBlaqueStore {
  version: 1;
  runs: number;
  bestScore: number;
  bestNights: number;
  scores: NuitBlaqueScoreEntry[];
}

export interface NuitBlaqueRunSummary {
  score: number;
  nights: number;
  correct: number;
  total: number;
  endedAtNight: number;
  victory: boolean;
}

export interface NuitBlaqueCompletion extends NuitBlaqueRunSummary {
  rank: number;
  store: NuitBlaqueStore;
  achievementIds: string[];
}

export const NUIT_BLANCHE_ACHIEVEMENT_IDS = ['nb_first', 'nb_five', 'nb_ten', 'nb_3000'] as const;

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function normalizeEntry(raw: unknown): NuitBlaqueScoreEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const int = (v: unknown, min: number, max: number): number | null =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.floor(v))) : null;
  const score = int(o.score, 0, 100000);
  const nights = int(o.nights, 0, NUIT_BLANCHE_NIGHTS_COUNT);
  const correct = int(o.correct, 0, 100);
  const total = int(o.total, 0, 100);
  const endedAtNight = int(o.endedAtNight, 1, NUIT_BLANCHE_NIGHTS_COUNT);
  if (score === null || nights === null || correct === null || total === null || endedAtNight === null) return null;
  return {
    score,
    nights,
    correct,
    total,
    endedAtNight,
    victory: o.victory === true || nights >= NUIT_BLANCHE_NIGHTS_COUNT,
    at: typeof o.at === 'number' && Number.isFinite(o.at) ? o.at : 0,
  };
}

export function emptyNuitBlaqueStore(): NuitBlaqueStore {
  return { version: 1, runs: 0, bestScore: 0, bestNights: 0, scores: [] };
}

export function normalizeNuitBlaqueStore(raw: unknown): NuitBlaqueStore {
  const out = emptyNuitBlaqueStore();
  if (!raw || typeof raw !== 'object') return out;
  const o = raw as Record<string, unknown>;
  if (Array.isArray(o.scores)) {
    for (const item of o.scores) {
      const entry = normalizeEntry(item);
      if (entry) out.scores.push(entry);
    }
  }
  out.scores.sort((a, b) => b.score - a.score || a.at - b.at);
  out.scores = out.scores.slice(0, NUIT_BLANCHE_TOP_MAX);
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
  out.bestNights = Math.max(0, Math.min(NUIT_BLANCHE_NIGHTS_COUNT, out.bestNights));
  return out;
}

export function loadNuitBlaqueStore(): NuitBlaqueStore {
  try {
    const raw = storage()?.getItem(NUIT_BLANCHE_STORAGE_KEY);
    return raw ? normalizeNuitBlaqueStore(JSON.parse(raw)) : emptyNuitBlaqueStore();
  } catch {
    return emptyNuitBlaqueStore();
  }
}

export function saveNuitBlaqueStore(store: NuitBlaqueStore): void {
  try {
    storage()?.setItem(NUIT_BLANCHE_STORAGE_KEY, JSON.stringify(normalizeNuitBlaqueStore(store)));
  } catch {
    /* stockage indisponible */
  }
}

export function nuitBlaqueAchievementIds(store: NuitBlaqueStore): string[] {
  const ids: string[] = [];
  if (store.bestNights >= 1) ids.push('nb_first');
  if (store.bestNights >= 5) ids.push('nb_five');
  if (store.bestNights >= NUIT_BLANCHE_NIGHTS_COUNT) ids.push('nb_ten');
  if (store.bestScore >= 3000) ids.push('nb_3000');
  return ids;
}

/** Enregistre une fin de Nuit blanche (victoire ou fiche barrée) dans le top 10 local. */
export function completeNuitBlaqueRun(summary: NuitBlaqueRunSummary, now: number = Date.now()): NuitBlaqueCompletion {
  const store = loadNuitBlaqueStore();
  const entry: NuitBlaqueScoreEntry = {
    score: Math.max(0, Math.floor(summary.score)),
    nights: Math.max(0, Math.min(NUIT_BLANCHE_NIGHTS_COUNT, Math.floor(summary.nights))),
    correct: Math.max(0, Math.floor(summary.correct)),
    total: Math.max(0, Math.floor(summary.total)),
    endedAtNight: Math.max(1, Math.min(NUIT_BLANCHE_NIGHTS_COUNT, Math.floor(summary.endedAtNight))),
    victory: summary.victory === true || summary.nights >= NUIT_BLANCHE_NIGHTS_COUNT,
    at: now,
  };
  store.runs += 1;
  store.bestScore = Math.max(store.bestScore, entry.score);
  store.bestNights = Math.max(store.bestNights, entry.nights);
  store.scores.push(entry);
  store.scores.sort((a, b) => b.score - a.score || a.at - b.at);
  store.scores = store.scores.slice(0, NUIT_BLANCHE_TOP_MAX);
  const idx = store.scores.findIndex((e) => e.at === entry.at && e.score === entry.score && e.nights === entry.nights);
  saveNuitBlaqueStore(store);
  return {
    ...entry,
    rank: idx,
    store: loadNuitBlaqueStore(),
    achievementIds: nuitBlaqueAchievementIds(store),
  };
}
