/**
 * v6.0 — NOUVELLE PARTIE + : état, maîtrise par nuit, top 10 local et succès.
 * Sauvegarde séparée `tlc.ngplus.v1` (hors sauvegardes 0–11, hors Nuit blanche).
 */
import { getActiveProfileId, profileGet, profileGetFor, profileSetFor } from './profile';
import { loadNight0State } from './night0';
import { loadNight8State } from './night8';
import { loadNight9State } from './night9';
import { loadNight10State } from './night10';
import { loadNight11State } from './night11';
import {
  NGPLUS_NIGHTS_COUNT,
  NGPLUS_NIGHT_BONUS,
  NGPLUS_POINTS_PER_CORRECT,
  NGPLUS_QUESTIONS_PER_NIGHT,
  NGPLUS_STORAGE_KEY,
  NGPLUS_TOP_MAX,
} from '../data/ngplus';

export { NGPLUS_STORAGE_KEY };

export interface NgPlusRunState {
  nightIndex: number;
  questionIndex: number;
  score: number;
  correct: number;
  total: number;
  nightsCleared: number;
  answered: boolean;
  questionIds: string[];
  startedAt: number;
}

export interface NgPlusScoreEntry {
  score: number;
  mastery: number;
  nightsCleared: number;
  correct: number;
  total: number;
  at: number;
}

export interface NgPlusStore {
  version: 1;
  runs: number;
  bestScore: number;
  bestMastery: number;
  masteryByNight: Record<string, number>;
  scores: NgPlusScoreEntry[];
  run: NgPlusRunState | null;
}

export const NGPLUS_ACHIEVEMENT_IDS = ['ngplus_first', 'ngplus_all', 'ngplus_mastery', 'ngplus_ten'] as const;

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function emptyNgPlusStore(): NgPlusStore {
  return { version: 1, runs: 0, bestScore: 0, bestMastery: 0, masteryByNight: {}, scores: [], run: null };
}

function normalizeRun(raw: unknown): NgPlusRunState | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<NgPlusRunState>;
  const num = (v: unknown, min: number, max: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, Math.floor(v))) : min);
  const ids = Array.isArray(r.questionIds) ? r.questionIds.filter((x): x is string => typeof x === 'string') : [];
  return {
    nightIndex: num(r.nightIndex, 0, NGPLUS_NIGHTS_COUNT - 1),
    questionIndex: num(r.questionIndex, 0, NGPLUS_QUESTIONS_PER_NIGHT - 1),
    score: num(r.score, 0, 100000),
    correct: num(r.correct, 0, 100),
    total: num(r.total, 0, 100),
    nightsCleared: num(r.nightsCleared, 0, NGPLUS_NIGHTS_COUNT),
    answered: r.answered === true,
    questionIds: ids,
    startedAt: typeof r.startedAt === 'number' && Number.isFinite(r.startedAt) ? r.startedAt : Date.now(),
  };
}

function normalizeEntry(raw: unknown): NgPlusScoreEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<NgPlusScoreEntry>;
  const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : null);
  const score = num(r.score);
  const mastery = num(r.mastery);
  const nightsCleared = num(r.nightsCleared);
  const correct = num(r.correct);
  const total = num(r.total);
  if (score === null || mastery === null || nightsCleared === null || correct === null || total === null) return null;
  return {
    score,
    mastery: Math.min(100, mastery),
    nightsCleared: Math.min(NGPLUS_NIGHTS_COUNT, nightsCleared),
    correct,
    total,
    at: typeof r.at === 'number' && Number.isFinite(r.at) ? r.at : 0,
  };
}

export function normalizeNgPlusStore(raw: unknown): NgPlusStore {
  const out = emptyNgPlusStore();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<NgPlusStore>;
  out.runs = typeof r.runs === 'number' && Number.isFinite(r.runs) && r.runs >= 0 ? Math.floor(r.runs) : 0;
  if (Array.isArray(r.scores)) {
    for (const item of r.scores) {
      const e = normalizeEntry(item);
      if (e) out.scores.push(e);
    }
  }
  out.scores.sort((a, b) => b.score - a.score || a.at - b.at);
  out.scores = out.scores.slice(0, NGPLUS_TOP_MAX);
  out.bestScore = Math.max(typeof r.bestScore === 'number' && Number.isFinite(r.bestScore) ? Math.floor(r.bestScore) : 0, out.scores[0]?.score ?? 0);
  out.bestMastery = Math.max(
    typeof r.bestMastery === 'number' && Number.isFinite(r.bestMastery) ? Math.min(100, Math.floor(r.bestMastery)) : 0,
    ...out.scores.map((e) => e.mastery),
    0,
  );
  if (r.masteryByNight && typeof r.masteryByNight === 'object') {
    for (const [k, v] of Object.entries(r.masteryByNight)) {
      if (/^\d+$/.test(k) && typeof v === 'number' && Number.isFinite(v)) out.masteryByNight[k] = Math.max(0, Math.min(100, Math.floor(v)));
    }
  }
  out.run = normalizeRun(r.run);
  return out;
}

export function loadNgPlusStore(): NgPlusStore {
  try {
    const raw = storage()?.getItem(NGPLUS_STORAGE_KEY);
    return raw ? normalizeNgPlusStore(JSON.parse(raw)) : emptyNgPlusStore();
  } catch {
    return emptyNgPlusStore();
  }
}

export function saveNgPlusStore(store: NgPlusStore): void {
  try {
    storage()?.setItem(NGPLUS_STORAGE_KEY, JSON.stringify(normalizeNgPlusStore(store)));
  } catch {
    /* stockage indisponible */
  }
}

export function newNgPlusRun(now: number = Date.now()): NgPlusRunState {
  return {
    nightIndex: 0,
    questionIndex: 0,
    score: 0,
    correct: 0,
    total: 0,
    nightsCleared: 0,
    answered: false,
    questionIds: [],
    startedAt: now,
  };
}

/** Accorde le bonus de nuit après la troisième question si les trois réponses sont justes. */
export function completeNgPlusNight(run: NgPlusRunState): { run: NgPlusRunState; nightCleared: boolean; bonus: number } {
  if (nightCorrectCount(run) >= NGPLUS_QUESTIONS_PER_NIGHT) {
    return { run: { ...run, score: run.score + NGPLUS_NIGHT_BONUS, nightsCleared: run.nightsCleared + 1 }, nightCleared: true, bonus: NGPLUS_NIGHT_BONUS };
  }
  return { run, nightCleared: false, bonus: 0 };
}

/** Nombre de bonnes réponses de la nuit en cours (stocké dans questionIds sous forme « ok:... »). */
export function nightCorrectCount(run: NgPlusRunState): number {
  return run.questionIds.filter((id) => id.startsWith(`ok:${run.nightIndex}:`)).length;
}

export function recordNgPlusAnswer(run: NgPlusRunState, questionId: string, correct: boolean): NgPlusRunState {
  const next = { ...run, total: run.total + 1, answered: true };
  if (correct) {
    next.correct += 1;
    next.score += NGPLUS_POINTS_PER_CORRECT;
    next.questionIds = [...run.questionIds, `ok:${run.nightIndex}:${questionId}`];
  } else {
    next.questionIds = [...run.questionIds, `ko:${run.nightIndex}:${questionId}`];
  }
  return next;
}

export function finishNgPlusRun(run: NgPlusRunState, store: NgPlusStore, now: number = Date.now()): { store: NgPlusStore; entry: NgPlusScoreEntry; rank: number } {
  const mastery = run.total > 0 ? Math.round((run.correct / (NGPLUS_NIGHTS_COUNT * NGPLUS_QUESTIONS_PER_NIGHT)) * 100) : 0;
  const entry: NgPlusScoreEntry = {
    score: Math.max(0, Math.floor(run.score)),
    mastery: Math.max(0, Math.min(100, mastery)),
    nightsCleared: Math.max(0, Math.min(NGPLUS_NIGHTS_COUNT, run.nightsCleared)),
    correct: run.correct,
    total: run.total,
    at: now,
  };
  const next: NgPlusStore = {
    ...store,
    runs: store.runs + 1,
    bestScore: Math.max(store.bestScore, entry.score),
    bestMastery: Math.max(store.bestMastery, entry.mastery),
    masteryByNight: { ...store.masteryByNight },
    scores: [...store.scores, entry].sort((a, b) => b.score - a.score || a.at - b.at).slice(0, NGPLUS_TOP_MAX),
    run: null,
  };
  // Maîtrise par nuit : meilleure proportion de bonnes réponses de chaque nuit sur cette course.
  for (let n = 0; n < NGPLUS_NIGHTS_COUNT; n++) {
    const ok = run.questionIds.filter((id) => id.startsWith(`ok:${n}:`)).length;
    const total = run.questionIds.filter((id) => /^(ok|ko):\d+:/.test(id) && id.split(':')[1] === String(n)).length;
    if (total > 0) {
      const pct = Math.round((ok / NGPLUS_QUESTIONS_PER_NIGHT) * 100);
      next.masteryByNight[String(n + 1)] = Math.max(next.masteryByNight[String(n + 1)] ?? 0, pct);
    }
  }
  saveNgPlusStore(next);
  const rank = next.scores.findIndex((e) => e.at === entry.at && e.score === entry.score);
  return { store: next, entry, rank };
}

export function ngPlusAchievementIds(store: NgPlusStore): string[] {
  const ids: string[] = [];
  if (store.runs >= 1 && store.scores.some((e) => e.nightsCleared >= 1)) ids.push('ngplus_first');
  if (store.scores.some((e) => e.nightsCleared >= NGPLUS_NIGHTS_COUNT)) ids.push('ngplus_all');
  if (store.bestMastery >= 100) ids.push('ngplus_mastery');
  if (store.bestScore >= 4000) ids.push('ngplus_ten');
  return ids;
}

/** Ajoute les succès Nouvelle partie + au profil et retourne ceux nouvellement débloqués. */
export function refreshNgPlusAchievements(store: NgPlusStore, profileId = getActiveProfileId()): string[] {
  const earned = ngPlusAchievementIds(store);
  let current: string[] = [];
  try {
    const raw = profileGetFor(profileId, 'tlc.achievements');
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    current = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    current = [];
  }
  const unlocked = earned.filter((id) => !current.includes(id));
  if (unlocked.length) {
    try {
      profileSetFor(profileId, 'tlc.achievements', JSON.stringify([...current, ...unlocked]));
    } catch {
      /* stockage indisponible */
    }
  }
  return unlocked;
}

/** Appels déjà entendus : découverts dans le Dossier ou terminés dans les nuits dédiées. */
export function heardCallIds(): Set<string> {
  const out = new Set<string>();
  try {
    const raw = profileGet('tlc.codex.v1');
    const parsed = raw ? (JSON.parse(raw) as { calls?: unknown }) : null;
    if (parsed && Array.isArray(parsed.calls)) {
      for (const id of parsed.calls) if (typeof id === 'string') out.add(id);
    }
  } catch {
    /* ignore */
  }
  for (const list of [
    loadNight0State().callsDone,
    loadNight8State().callsDone,
    loadNight9State().callsDone,
    loadNight10State().callsDone,
    loadNight11State().callsDone,
  ]) {
    for (const id of list) out.add(id);
  }
  return out;
}

export function ngPlusBestMastery(store: NgPlusStore): number {
  const vals = Object.values(store.masteryByNight);
  return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / NGPLUS_NIGHTS_COUNT) : 0;
}
