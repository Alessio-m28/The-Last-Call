/**
 * v5.7 — NUIT 8 « LE DERNIER OPÉRATEUR ».
 *
 * Dernière garde du centre 911 de Bellgrave, déverrouillée après la nuit 7 et
 * lancée depuis le menu des nuits. Sa progression vit dans une sauvegarde
 * séparée (`tlc.night9.v1`, par profil) : les sauvegardes 1 à 7, la nuit 0 et
 * les autres profils ne sont jamais modifiés.
 */
import { completedNightsForProfile, getActiveProfileId, profileGetFor, profileSetFor, type ProfileId } from './profile';
import { loadNight8State } from './night8';
import { NIGHT9_ENDING_ID } from './ending-rules';

export const NIGHT9_STORAGE_KEY = 'tlc.night9.v1';
/** Doit rester synchronisé avec src/data/night9.ts (testé par validate-v57). */
export const NIGHT9_CALLS_TOTAL = 8;
export const NIGHT9_CLUES_TOTAL = 6;
export const NIGHT9_CINEMATICS_TOTAL = 2;

export type Night9Stage = 'intro' | 'briefing' | 'calls' | 'outro' | 'done';

export interface Night9State {
  version: 1;
  started: boolean;
  finished: boolean;
  stage: Night9Stage;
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

const STAGES: Night9Stage[] = ['intro', 'briefing', 'calls', 'outro', 'done'];

export function emptyNight9State(): Night9State {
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

export function normalizeNight9State(raw: unknown): Night9State {
  const out = emptyNight9State();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<Night9State>;
  out.started = r.started === true;
  out.finished = r.finished === true;
  out.stage = STAGES.includes(r.stage as Night9Stage) ? (r.stage as Night9Stage) : 'intro';
  out.callIndex = typeof r.callIndex === 'number' && Number.isFinite(r.callIndex) ? Math.max(0, Math.min(NIGHT9_CALLS_TOTAL, Math.floor(r.callIndex))) : 0;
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

export function loadNight9State(profileId: ProfileId = getActiveProfileId()): Night9State {
  try {
    const raw = profileGetFor(profileId, NIGHT9_STORAGE_KEY);
    return normalizeNight9State(raw ? JSON.parse(raw) : null);
  } catch {
    return emptyNight9State();
  }
}

export function saveNight9State(state: Night9State, profileId: ProfileId = getActiveProfileId()): Night9State {
  const next = normalizeNight9State({ ...state, version: 1, updatedAt: Date.now() });
  try {
    profileSetFor(profileId, NIGHT9_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* stockage indisponible */
  }
  return next;
}

export function resetNight9State(profileId: ProfileId = getActiveProfileId()): Night9State {
  const fresh = emptyNight9State();
  try {
    profileSetFor(profileId, NIGHT9_STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    /* ignore */
  }
  return fresh;
}

/** La nuit 9 se déverrouille après la nuit 8 terminée (ou si elle est déjà finie). */
export function night9Unlocked(profileId: ProfileId = getActiveProfileId()): boolean {
  if (loadNight8State(profileId).finished) return true;
  return loadNight9State(profileId).finished;
}

export function night9InProgress(profileId: ProfileId = getActiveProfileId()): boolean {
  const st = loadNight9State(profileId);
  return st.started && !st.finished;
}

/** Condition de la 17e fin : nuit 8 finie, 6 indices, choix final « rester ». */
export function night9SecretReady(profileId: ProfileId = getActiveProfileId()): boolean {
  const st = loadNight9State(profileId);
  return st.finished && st.clues.length >= NIGHT9_CLUES_TOTAL && st.choices.n9_final === 'relier';
}

/** Les quatre succès propres à la nuit 8 (complétés par les 4 succès sortants/archives). */
export const NIGHT9_ACHIEVEMENT_IDS = ['n9_operateur', 'n9_notebook', 'n9_reels', 'n9_secret'] as const;

/** Ajoute la 17e fin au profil sans écraser les autres (jamais utilisée par la finale). */
export function unlockNight9Ending(profileId: ProfileId = getActiveProfileId()): boolean {
  try {
    const raw = profileGetFor(profileId, 'tlc.endings');
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    if (list.includes(NIGHT9_ENDING_ID)) return false;
    list.push(NIGHT9_ENDING_ID);
    profileSetFor(profileId, 'tlc.endings', JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** Met à jour les quatre succès propres à la nuit 8 à partir de sa sauvegarde séparée. */
export function refreshNight9Achievements(profileId: ProfileId = getActiveProfileId()): string[] {
  const st = loadNight9State(profileId);
  let endings: string[] = [];
  try {
    const raw = profileGetFor(profileId, 'tlc.endings');
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    endings = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    endings = [];
  }
  const checks: Array<[string, boolean]> = [
    ['n9_operateur', st.finished],
    ['n9_notebook', st.clues.length >= NIGHT9_CLUES_TOTAL],
    ['n9_reels', st.cinematics.length >= NIGHT9_CINEMATICS_TOTAL],
    ['n9_secret', endings.includes(NIGHT9_ENDING_ID)],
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
