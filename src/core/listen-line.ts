/**
 * v5.8 — LIGNE D'ÉCOUTE : score local top 10, règles de score et succès.
 * Stockage : tlc.listenline.v1 (classement local des 10 meilleures nuits).
 */
import {
  LISTEN_BASE_POINTS,
  LISTEN_NORMAL_SECONDS,
  LISTEN_REDUCED_SECONDS,
  LISTEN_TOP_MAX,
  LISTEN_TIME_POINTS_PER_SECOND,
  listenHandicap,
  type ListenHandicapId,
} from '../data/listen-line';

export const LISTEN_LINE_STORAGE_KEY = 'tlc.listenline.v1';

export interface ListenScoreEntry {
  score: number;
  night: number;
  handicap: ListenHandicapId;
  correct: number;
  total: number;
  at: number;
}

export interface ListenStore {
  version: 1;
  scores: ListenScoreEntry[];
  completed: ListenHandicapId[];
}

export interface ListenRunSummary {
  night: number;
  handicap: ListenHandicapId;
  correct: number;
  total: number;
  score: number;
  timeBonus: number;
  handicapBonus: number;
}

export interface ListenCompletion extends ListenRunSummary {
  rank: number;
  scores: ListenScoreEntry[];
  achievementId: string;
}

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function normalizeEntry(raw: unknown): ListenScoreEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.score !== 'number' || !Number.isFinite(o.score) || o.score < 0) return null;
  if (typeof o.night !== 'number' || o.night < 1 || o.night > 9) return null;
  if (o.handicap !== 'sans_journal' && o.handicap !== 'sans_sous_titres' && o.handicap !== 'horloge_reduite' && o.handicap !== 'une_seule_chance') return null;
  return {
    score: Math.round(o.score),
    night: o.night,
    handicap: o.handicap,
    correct: typeof o.correct === 'number' && o.correct >= 0 ? Math.floor(o.correct) : 0,
    total: typeof o.total === 'number' && o.total >= 0 ? Math.floor(o.total) : 0,
    at: typeof o.at === 'number' && Number.isFinite(o.at) ? o.at : 0,
  };
}

export function loadListenStore(): ListenStore {
  try {
    const raw = storage()?.getItem(LISTEN_LINE_STORAGE_KEY);
    if (!raw) return { version: 1, scores: [], completed: [] };
    const parsed = JSON.parse(raw) as { scores?: unknown; completed?: unknown };
    const scores = Array.isArray(parsed.scores)
      ? parsed.scores.map(normalizeEntry).filter((e): e is ListenScoreEntry => e !== null)
      : [];
    scores.sort((a, b) => b.score - a.score || b.at - a.at);
    const valid: ListenHandicapId[] = ['sans_journal', 'sans_sous_titres', 'horloge_reduite', 'une_seule_chance'];
    const completed = Array.isArray(parsed.completed)
      ? [...new Set(parsed.completed.filter((x): x is ListenHandicapId => typeof x === 'string' && (valid as string[]).includes(x)))]
      : [];
    return { version: 1, scores: scores.slice(0, LISTEN_TOP_MAX), completed };
  } catch {
    return { version: 1, scores: [], completed: [] };
  }
}

export function saveListenStore(store: ListenStore): void {
  try {
    storage()?.setItem(LISTEN_LINE_STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* stockage indisponible */
  }
}

export function listenSeconds(handicap: ListenHandicapId): number {
  return handicap === 'horloge_reduite' ? LISTEN_REDUCED_SECONDS : LISTEN_NORMAL_SECONDS;
}

/** Points d'une bonne réponse : base + temps restant (en secondes pleines). */
export function listenAnswerPoints(remainingMs: number): number {
  const secs = Math.max(0, Math.floor(remainingMs / 1000));
  return LISTEN_BASE_POINTS + secs * LISTEN_TIME_POINTS_PER_SECOND;
}

export function listenMaxScore(_total: number, handicap: ListenHandicapId): number {
  const def = listenHandicap(handicap);
  return _total * (LISTEN_BASE_POINTS + def.seconds * LISTEN_TIME_POINTS_PER_SECOND) + def.bonus;
}

/**
 * Enregistre une nuit terminée (toutes les écoutes répondues, sans échec fatal).
 * Retourne le rang dans le top 10 (0 = premier, -1 = hors classement) et l'identifiant du succès.
 */
export function completeListenRun(input: { night: number; handicap: ListenHandicapId; correct: number; total: number; timeBonus: number }, now: number = Date.now()): ListenCompletion {
  const def = listenHandicap(input.handicap);
  const score = input.correct * LISTEN_BASE_POINTS + Math.max(0, Math.round(input.timeBonus)) + def.bonus;
  const entry: ListenScoreEntry = {
    score,
    night: input.night,
    handicap: input.handicap,
    correct: input.correct,
    total: input.total,
    at: now,
  };
  const store = loadListenStore();
  const ranked = [...store.scores, entry].sort((a, b) => b.score - a.score || b.at - a.at).slice(0, LISTEN_TOP_MAX);
  const rank = ranked.indexOf(entry);
  const completed = store.completed.includes(input.handicap) ? store.completed : [...store.completed, input.handicap];
  saveListenStore({ version: 1, scores: ranked, completed });
  return {
    night: input.night,
    handicap: input.handicap,
    correct: input.correct,
    total: input.total,
    score,
    timeBonus: Math.max(0, Math.round(input.timeBonus)),
    handicapBonus: def.bonus,
    rank,
    scores: ranked,
    achievementId: def.achievementId,
  };
}

/** Vrai si le handicap a déjà été réussi au moins une fois (nuit terminée sans échec fatal). */
export function listenHandicapCompleted(handicap: ListenHandicapId): boolean {
  return loadListenStore().completed.includes(handicap);
}

export function listenRankLabel(rank: number): string {
  return rank >= 0 ? `#${rank + 1}` : '—';
}
