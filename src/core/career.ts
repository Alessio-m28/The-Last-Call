/**
 * v4.5 — REJOUER : méta-progression locale.
 *
 * La carrière et le registre des fins restent dans localStorage, hors des
 * sauvegardes. Une sauvegarde v4.4 sans carrière se charge normalement ; les
 * fins déjà connues (tlc.endings) sont migrées avec la partie 1 comme origine.
 */
import type { GameState } from './types';
import { profileGet, profileSet } from './profile';

export const CAREER_KEY = 'tlc.career.v1';

export interface EndingRecord {
  id: string;
  /** Run number in which the ending was first obtained (1-based). */
  run: number;
  at: number;
  /** True for endings imported from a pre-v4.5 tlc.endings list. */
  legacy?: boolean;
}

export interface CareerStats {
  runsStarted: number;
  runsCompleted: number;
  callsHandled: number;
  cluesFound: number;
  uniqueClues: string[];
  playSeconds: number;
  replaysStarted: number;
  endingRecords: EndingRecord[];
  /** v5.3 — nuits 1 à 7 déjà bouclées (pour le mode Anomalies en rejeu). */
  nightsCompleted: number[];
}

export function defaultCareer(): CareerStats {
  return {
    runsStarted: 0,
    runsCompleted: 0,
    callsHandled: 0,
    cluesFound: 0,
    uniqueClues: [],
    playSeconds: 0,
    replaysStarted: 0,
    endingRecords: [],
    nightsCompleted: [],
  };
}

function int(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
}

export function normalizeCareer(raw: unknown): CareerStats {
  const base = defaultCareer();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<CareerStats>;
  const records: EndingRecord[] = [];
  const seen = new Set<string>();
  if (Array.isArray(r.endingRecords)) {
    for (const item of r.endingRecords) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Partial<EndingRecord>;
      if (typeof rec.id !== 'string' || !rec.id || seen.has(rec.id)) continue;
      seen.add(rec.id);
      records.push({
        id: rec.id,
        run: Math.max(1, int(rec.run) || 1),
        at: int(rec.at),
        legacy: rec.legacy === true ? true : undefined,
      });
    }
  }
  return {
    runsStarted: int(r.runsStarted),
    runsCompleted: int(r.runsCompleted),
    callsHandled: int(r.callsHandled),
    cluesFound: int(r.cluesFound),
    uniqueClues: Array.isArray(r.uniqueClues) ? [...new Set(r.uniqueClues.filter((x): x is string => typeof x === 'string' && !!x))] : [],
    playSeconds: int(r.playSeconds),
    replaysStarted: int(r.replaysStarted),
    endingRecords: records,
    nightsCompleted: Array.isArray(r.nightsCompleted)
      ? [...new Set(r.nightsCompleted.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 7))].sort((a, b) => a - b)
      : [],
  };
}

/** Importe les fins d'une liste v4.4 (tlc.endings) sans écraser une origine connue. */
export function migrateCareer(career: CareerStats, legacyEndings: string[]): CareerStats {
  for (const id of legacyEndings) {
    if (typeof id !== 'string' || !id) continue;
    if (career.endingRecords.some((r) => r.id === id)) continue;
    career.endingRecords.push({ id, run: 1, at: 0, legacy: true });
  }
  return career;
}

export function loadCareer(legacyEndings: string[] = []): CareerStats {
  let raw: unknown = null;
  try {
    const stored = typeof localStorage !== 'undefined' ? profileGet(CAREER_KEY) : null;
    raw = stored ? JSON.parse(stored) : null;
  } catch {
    raw = null;
  }
  return migrateCareer(normalizeCareer(raw), legacyEndings);
}

export function saveCareer(career: CareerStats): void {
  try {
    if (typeof localStorage !== 'undefined') profileSet(CAREER_KEY, JSON.stringify(career));
  } catch {
    /* ignore */
  }
}

export function countDoneCalls(state: GameState): number {
  return Object.keys(state.flags).filter((key) => key.startsWith('call_done:') && state.flags[key]).length;
}

/** Reserve the next run number when a new game or a new game + starts. */
export function beginRun(career: CareerStats, replay: boolean): number {
  career.runsStarted += 1;
  if (replay) career.replaysStarted += 1;
  return career.runsStarted;
}

/**
 * Record the first ending reached in the current run. A run counts once in
 * career stats even when the player returns to the last choice and sees
 * several endings. Each ending keeps the run number of its first discovery.
 */
export function completeRun(
  career: CareerStats,
  state: GameState,
  endingId: string,
  now = Date.now(),
): { run: number; firstForRun: boolean; newEnding: boolean } {
  let run = typeof state.flags.run_id === 'number' && state.flags.run_id >= 1 ? Math.floor(state.flags.run_id) : 0;
  if (!run) {
    run = career.runsStarted + 1;
    career.runsStarted = run;
    state.flags.run_id = run;
  }
  let firstForRun = false;
  if (!state.flags.career_counted) {
    state.flags.career_counted = true;
    firstForRun = true;
    career.runsCompleted += 1;
    career.callsHandled += countDoneCalls(state);
    career.cluesFound += state.clues.length;
    career.playSeconds += Math.max(0, Math.round(state.playSeconds));
    const merged = new Set(career.uniqueClues);
    for (const id of state.clues) merged.add(id);
    career.uniqueClues = [...merged];
  }
  const existing = career.endingRecords.find((r) => r.id === endingId);
  const newEnding = !existing;
  if (!existing) career.endingRecords.push({ id: endingId, run, at: now });
  return { run, firstForRun, newEnding };
}

export function markNightCompleted(career: CareerStats, night: number): void {
  if (!Number.isInteger(night) || night < 1 || night > 7) return;
  if (!career.nightsCompleted.includes(night)) {
    career.nightsCompleted.push(night);
    career.nightsCompleted.sort((a, b) => a - b);
  }
}

export function endingRecord(career: CareerStats, endingId: string): EndingRecord | undefined {
  return career.endingRecords.find((r) => r.id === endingId);
}
