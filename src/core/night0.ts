/**
 * v5.6 — NUIT 0 « LE PREMIER APPEL ».
 *
 * Prologue jouable court, déverrouillé après la nuit 1 et lancé depuis le
 * menu des nuits. Sa progression vit dans une sauvegarde séparée
 * (`tlc.night0.v1`, par profil) : les sauvegardes des nuits 1 à 7 ne sont
 * jamais lues en écriture ni modifiées.
 */
import { completedNightsForProfile, getActiveProfileId, profileGetFor, profileSetFor, type ProfileId } from './profile';

export const NIGHT0_STORAGE_KEY = 'tlc.night0.v1';
/** Doit rester synchronisé avec src/data/night0.ts (testé par validate-v56). */
export const NIGHT0_CALLS_TOTAL = 6;
export const NIGHT0_SCRIPTED_TOTAL = 5;
export const NIGHT0_AMBIENT_TOTAL = 1;
export const NIGHT0_CLUES_TOTAL = 7;
export const NIGHT0_CINEMATICS_TOTAL = 2;

export type Night0Stage = 'intro' | 'briefing' | 'calls' | 'outro' | 'done';

export interface Night0State {
  version: 1;
  started: boolean;
  finished: boolean;
  stage: Night0Stage;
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

const STAGES: Night0Stage[] = ['intro', 'briefing', 'calls', 'outro', 'done'];

export function emptyNight0State(): Night0State {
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

export function normalizeNight0State(raw: unknown): Night0State {
  const out = emptyNight0State();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<Night0State>;
  out.started = r.started === true;
  out.finished = r.finished === true;
  out.stage = STAGES.includes(r.stage as Night0Stage) ? (r.stage as Night0Stage) : 'intro';
  out.callIndex = typeof r.callIndex === 'number' && Number.isFinite(r.callIndex) ? Math.max(0, Math.min(NIGHT0_CALLS_TOTAL, Math.floor(r.callIndex))) : 0;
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

export function loadNight0State(profileId: ProfileId = getActiveProfileId()): Night0State {
  try {
    const raw = profileGetFor(profileId, NIGHT0_STORAGE_KEY);
    return normalizeNight0State(raw ? JSON.parse(raw) : null);
  } catch {
    return emptyNight0State();
  }
}

export function saveNight0State(state: Night0State, profileId: ProfileId = getActiveProfileId()): Night0State {
  const next = normalizeNight0State({ ...state, version: 1, updatedAt: Date.now() });
  try {
    profileSetFor(profileId, NIGHT0_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* stockage indisponible */
  }
  return next;
}

export function resetNight0State(profileId: ProfileId = getActiveProfileId()): Night0State {
  const fresh = emptyNight0State();
  try {
    profileSetFor(profileId, NIGHT0_STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    /* ignore */
  }
  return fresh;
}

/** La nuit 0 se déverrouille après la nuit 1 (ou si elle a déjà été terminée). */
export function night0Unlocked(profileId: ProfileId = getActiveProfileId()): boolean {
  if (completedNightsForProfile(profileId).includes(1)) return true;
  return loadNight0State(profileId).finished;
}

export function night0InProgress(profileId: ProfileId = getActiveProfileId()): boolean {
  const st = loadNight0State(profileId);
  return st.started && !st.finished;
}

/** Condition de la 15e fin (utilisée par le lot 4) : nuit 0 finie, 7 indices, nom donné à la ligne 0. */
export function night0SecretReady(profileId: ProfileId = getActiveProfileId()): boolean {
  const st = loadNight0State(profileId);
  return st.finished && st.clues.length >= NIGHT0_CLUES_TOTAL && st.choices.n0_final === 'answer';
}
