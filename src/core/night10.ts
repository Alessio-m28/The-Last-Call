/**
 * v5.9 — NUIT 10 « L'ÉMETTEUR ».
 *
 * Dernier appel de l'arc, déverrouillé après la nuit 9 et lancé depuis le menu
 * des nuits. Sa progression vit dans `tlc.night10.v1` (par profil). La 18e fin
 * cachée `l_emetteur` exige en plus les sept hypothèses justes du Fil rouge.
 */
import { completedNightsForProfile, getActiveProfileId, profileGetFor, profileSetFor, type ProfileId } from './profile';
import { loadNight9State } from './night9';
import { loadRedThread, RED_THREAD_TRUE_IDS } from './red-thread';
import { NIGHT10_ENDING_ID } from './ending-rules';

export const NIGHT10_STORAGE_KEY = 'tlc.night10.v1';
/** Doit rester synchronisé avec src/data/night10.ts (testé par validate-v59). */
export const NIGHT10_CALLS_TOTAL = 9;
export const NIGHT10_CLUES_TOTAL = 8;
export const NIGHT10_CINEMATICS_TOTAL = 2;

export type Night10Stage = 'intro' | 'briefing' | 'calls' | 'outro' | 'done';

export interface Night10State {
  version: 1;
  started: boolean;
  finished: boolean;
  stage: Night10Stage;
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

const STAGES: Night10Stage[] = ['intro', 'briefing', 'calls', 'outro', 'done'];

export function emptyNight10State(): Night10State {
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

export function normalizeNight10State(raw: unknown): Night10State {
  const out = emptyNight10State();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<Night10State>;
  out.started = r.started === true;
  out.finished = r.finished === true;
  out.stage = STAGES.includes(r.stage as Night10Stage) ? (r.stage as Night10Stage) : 'intro';
  out.callIndex = typeof r.callIndex === 'number' && Number.isFinite(r.callIndex) ? Math.max(0, Math.min(NIGHT10_CALLS_TOTAL, Math.floor(r.callIndex))) : 0;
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

export function loadNight10State(profileId: ProfileId = getActiveProfileId()): Night10State {
  try {
    const raw = profileGetFor(profileId, NIGHT10_STORAGE_KEY);
    return normalizeNight10State(raw ? JSON.parse(raw) : null);
  } catch {
    return emptyNight10State();
  }
}

export function saveNight10State(state: Night10State, profileId: ProfileId = getActiveProfileId()): Night10State {
  const next = normalizeNight10State({ ...state, version: 1, updatedAt: Date.now() });
  try {
    profileSetFor(profileId, NIGHT10_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* stockage indisponible */
  }
  return next;
}

export function resetNight10State(profileId: ProfileId = getActiveProfileId()): Night10State {
  const fresh = emptyNight10State();
  try {
    profileSetFor(profileId, NIGHT10_STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    /* ignore */
  }
  return fresh;
}

/** La nuit 10 se déverrouille après la nuit 9 terminée (ou si elle est déjà finie). */
export function night10Unlocked(profileId: ProfileId = getActiveProfileId()): boolean {
  if (loadNight9State(profileId).finished) return true;
  return loadNight10State(profileId).finished;
}

export function night10InProgress(profileId: ProfileId = getActiveProfileId()): boolean {
  const st = loadNight10State(profileId);
  return st.started && !st.finished;
}

/** Les sept hypothèses justes du Fil rouge ont-elles toutes été reliées ? */
export function redThreadComplete(): boolean {
  const solved = loadRedThread().solved;
  return RED_THREAD_TRUE_IDS.every((id) => solved.includes(id));
}

/** Condition de la 18e fin cachée : nuit 10 finie, 8 indices, choix « émettre », 7 hypothèses justes. */
export function night10SecretReady(profileId: ProfileId = getActiveProfileId()): boolean {
  const st = loadNight10State(profileId);
  return (
    st.finished &&
    st.clues.length >= NIGHT10_CLUES_TOTAL &&
    st.choices.n10_final === 'emettre' &&
    redThreadComplete()
  );
}

/** Les quatre succès propres à la nuit 10 (complétés par les 4 succès Nuit blanche). */
export const NIGHT10_ACHIEVEMENT_IDS = ['n10_emetteur', 'n10_notebook', 'n10_reels', 'n10_secret'] as const;

/** Ajoute la 18e fin au profil sans écraser les autres (jamais utilisée par la finale). */
export function unlockNight10Ending(profileId: ProfileId = getActiveProfileId()): boolean {
  try {
    const raw = profileGetFor(profileId, 'tlc.endings');
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    if (list.includes(NIGHT10_ENDING_ID)) return false;
    list.push(NIGHT10_ENDING_ID);
    profileSetFor(profileId, 'tlc.endings', JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** Met à jour les quatre succès propres à la nuit 10 à partir de sa sauvegarde séparée. */
export function refreshNight10Achievements(profileId: ProfileId = getActiveProfileId()): string[] {
  const st = loadNight10State(profileId);
  let endings: string[] = [];
  try {
    const raw = profileGetFor(profileId, 'tlc.endings');
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    endings = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    endings = [];
  }
  const checks: Array<[string, boolean]> = [
    ['n10_emetteur', st.finished],
    ['n10_notebook', st.clues.length >= NIGHT10_CLUES_TOTAL],
    ['n10_reels', st.cinematics.length >= NIGHT10_CINEMATICS_TOTAL],
    ['n10_secret', endings.includes(NIGHT10_ENDING_ID)],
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

void completedNightsForProfile;

export interface Night10CompletionResult {
  ready: boolean;
  isNew: boolean;
  unlocked: string[];
  finalChoice: string | undefined;
  missingThread: number;
  missingClues: number;
}

/** v5.9 — boucle complète de fin de nuit 10 pour l'interface : 18e fin, succès et manques. */
export function completeNight10ForUi(profileId: ProfileId = getActiveProfileId()): Night10CompletionResult {
  const st = loadNight10State(profileId);
  const ready = night10SecretReady(profileId);
  const isNew = ready ? unlockNight10Ending(profileId) : false;
  const unlocked = refreshNight10Achievements(profileId);
  const solved = loadRedThread().solved;
  const missingThread = RED_THREAD_TRUE_IDS.filter((id) => !solved.includes(id)).length;
  const missingClues = Math.max(0, NIGHT10_CLUES_TOTAL - st.clues.length);
  return { ready, isNew, unlocked, finalChoice: st.choices.n10_final, missingThread, missingClues };
}
