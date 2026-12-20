/**
 * v5.7 — NUIT 8 « LE DERNIER OPÉRATEUR ».
 *
 * Dernière garde du centre 911 de Bellgrave, déverrouillée après la nuit 7 et
 * lancée depuis le menu des nuits. Sa progression vit dans une sauvegarde
 * séparée (`tlc.night8.v1`, par profil) : les sauvegardes 1 à 7, la nuit 0 et
 * les autres profils ne sont jamais modifiés.
 */
import { completedNightsForProfile, getActiveProfileId, profileGetFor, profileSetFor, type ProfileId } from './profile';
import { NIGHT8_ENDING_ID } from './ending-rules';

export const NIGHT8_STORAGE_KEY = 'tlc.night8.v1';
/** Doit rester synchronisé avec src/data/night8.ts (testé par validate-v57). */
export const NIGHT8_CALLS_TOTAL = 8;
export const NIGHT8_CLUES_TOTAL = 6;
export const NIGHT8_CINEMATICS_TOTAL = 2;

export type Night8Stage = 'intro' | 'briefing' | 'calls' | 'outro' | 'done';

export interface Night8State {
  version: 1;
  started: boolean;
  finished: boolean;
  stage: Night8Stage;
  callIndex: number;
  nodeId: string | null;
  lineIndex: number;
  clues: string[];
  choices: Record<string, string>;
  notes: string[];
  callsDone: string[];
  cinematics: string[];
  startedAt: number;
  updatedAt: number;
  finishedAt: number | null;
}

const STAGES: Night8Stage[] = ['intro', 'briefing', 'calls', 'outro', 'done'];

export function emptyNight8State(): Night8State {
  return {
    version: 1,
    started: false,
    finished: false,
    stage: 'intro',
    callIndex: 0,
    nodeId: null,
    lineIndex: 0,
    clues: [],
    choices: {},
    notes: [],
    callsDone: [],
    cinematics: [],
    startedAt: 0,
    updatedAt: 0,
    finishedAt: null,
  };
}

export function normalizeNight8State(raw: unknown): Night8State {
  const out = emptyNight8State();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<Night8State>;
  out.started = r.started === true;
  out.finished = r.finished === true;
  out.stage = STAGES.includes(r.stage as Night8Stage) ? (r.stage as Night8Stage) : 'intro';
  out.callIndex = typeof r.callIndex === 'number' && Number.isFinite(r.callIndex) ? Math.max(0, Math.min(NIGHT8_CALLS_TOTAL, Math.floor(r.callIndex))) : 0;
  out.nodeId = typeof r.nodeId === 'string' && r.nodeId ? r.nodeId : null;
  out.lineIndex = typeof r.lineIndex === 'number' && Number.isFinite(r.lineIndex) ? Math.max(0, Math.floor(r.lineIndex)) : 0;
  const list = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0))] : []);
  out.clues = list(r.clues);
  out.notes = list(r.notes);
  out.callsDone = list(r.callsDone);
  out.cinematics = list(r.cinematics);
  if (r.choices && typeof r.choices === 'object') {
    for (const [k, v] of Object.entries(r.choices)) {
      if (typeof k === 'string' && k && typeof v === 'string') out.choices[k] = v;
    }
  }
  out.startedAt = typeof r.startedAt === 'number' && Number.isFinite(r.startedAt) ? r.startedAt : 0;
  out.updatedAt = typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? r.updatedAt : 0;
  out.finishedAt = typeof r.finishedAt === 'number' && Number.isFinite(r.finishedAt) ? r.finishedAt : null;
  if (out.finished && out.stage !== 'done') out.stage = 'done';
  return out;
}

export function loadNight8State(profileId: ProfileId = getActiveProfileId()): Night8State {
  try {
    const raw = profileGetFor(profileId, NIGHT8_STORAGE_KEY);
    return normalizeNight8State(raw ? JSON.parse(raw) : null);
  } catch {
    return emptyNight8State();
  }
}

export function saveNight8State(state: Night8State, profileId: ProfileId = getActiveProfileId()): Night8State {
  const next = normalizeNight8State({ ...state, version: 1, updatedAt: Date.now() });
  try {
    profileSetFor(profileId, NIGHT8_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* stockage indisponible */
  }
  return next;
}

export function resetNight8State(profileId: ProfileId = getActiveProfileId()): Night8State {
  const fresh = emptyNight8State();
  try {
    profileSetFor(profileId, NIGHT8_STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    /* ignore */
  }
  return fresh;
}

/** La nuit 8 se déverrouille après la nuit 7 terminée (ou si elle est déjà finie). */
export function night8Unlocked(profileId: ProfileId = getActiveProfileId()): boolean {
  if (completedNightsForProfile(profileId).includes(7)) return true;
  return loadNight8State(profileId).finished;
}

export function night8InProgress(profileId: ProfileId = getActiveProfileId()): boolean {
  const st = loadNight8State(profileId);
  return st.started && !st.finished;
}

/** Condition de la 16e fin : nuit 8 finie, 6 indices, choix final « rester ». */
export function night8SecretReady(profileId: ProfileId = getActiveProfileId()): boolean {
  const st = loadNight8State(profileId);
  return st.finished && st.clues.length >= NIGHT8_CLUES_TOTAL && st.choices.n8_final === 'rester';
}

/** Les quatre succès propres à la nuit 8 (complétés par les 4 succès sortants/archives). */
export const NIGHT8_ACHIEVEMENT_IDS = ['n8_operateur', 'n8_notebook', 'n8_reels', 'n8_secret'] as const;

/** Ajoute la 16e fin au profil sans écraser les autres (jamais utilisée par la finale). */
export function unlockNight8Ending(profileId: ProfileId = getActiveProfileId()): boolean {
  try {
    const raw = profileGetFor(profileId, 'tlc.endings');
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    if (list.includes(NIGHT8_ENDING_ID)) return false;
    list.push(NIGHT8_ENDING_ID);
    profileSetFor(profileId, 'tlc.endings', JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** Met à jour les quatre succès propres à la nuit 8 à partir de sa sauvegarde séparée. */
export function refreshNight8Achievements(profileId: ProfileId = getActiveProfileId()): string[] {
  const st = loadNight8State(profileId);
  let endings: string[] = [];
  try {
    const raw = profileGetFor(profileId, 'tlc.endings');
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    endings = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    endings = [];
  }
  const checks: Array<[string, boolean]> = [
    ['n8_operateur', st.finished],
    ['n8_notebook', st.clues.length >= NIGHT8_CLUES_TOTAL],
    ['n8_reels', st.cinematics.length >= NIGHT8_CINEMATICS_TOTAL],
    ['n8_secret', endings.includes(NIGHT8_ENDING_ID)],
  ];
  const unlocked: string[] = [];
  for (const [id, ok] of checks) {
    if (!ok) continue;
    try {
      const raw = profileGetFor(profileId, 'tlc.achievements');
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      const list = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
      if (list.includes(id)) continue;
      list.push(id);
      profileSetFor(profileId, 'tlc.achievements', JSON.stringify(list));
      unlocked.push(id);
    } catch {
      /* stockage indisponible */
    }
  }
  return unlocked;
}
