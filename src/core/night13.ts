/**
 * v6.4 — NUIT 13 « LA RELÈVE ».
 *
 * Six appels, six indices, deux fins. Le doute est central : la rumeur du
 * relais est un indice faux ; suivre cette piste perd le fil et change le
 * dialogue de la garde, mais le joueur peut revenir sur sa déduction
 * (`doubtCorrected`). La 23e fin « La relève » récompense la garde terminée ;
 * la 24e fin « Le fil réparé » exige en plus que le doute ait été corrigé
 * pendant la nuit. Sauvegarde séparée `tlc.night13.v1`, par profil.
 */
import { getActiveProfileId, profileGetFor, profileSetFor, type ProfileId } from './profile';
import { loadNight11State } from './night11';
import { NIGHT13_FINAL_ENDING_ID, NIGHT13_REPAIRED_ENDING_ID } from './ending-rules';
import { t } from './i18n';
import { NIGHT13_CALLS, NIGHT13_CLUES, NIGHT13_CLUE_COUNT } from '../data/night13';

export const NIGHT13_STORAGE_KEY = 'tlc.night13.v1';
export const NIGHT13_CALLS_TOTAL = 6;
export const NIGHT13_CLUES_TOTAL = 6;

export type Night13Stage = 'briefing' | 'calls' | 'done';
export type Night13Final = 'relais' | 'corrige';

export interface Night13State {
  version: 1;
  started: boolean;
  finished: boolean;
  stage: Night13Stage;
  callIndex: number;
  nodeId: string | null;
  lineIndex: number;
  clues: string[];
  choices: Record<string, string>;
  notes: string[];
  callsDone: string[];
  errors: number;
  /** Piste du relais suivie puis perdue (dialogue différent). */
  doubtRoute: boolean;
  /** Le joueur est revenu sur sa déduction après avoir suivi l'indice faux. */
  doubtCorrected: boolean;
  /** Le joueur a continué malgré la piste perdue. */
  doubtLost: boolean;
  /** La piste cachée de la Deuxième écoute a été écoutée (appel 2). */
  hiddenRoute: boolean;
  startedAt: number;
  updatedAt: number;
  finishedAt: number | null;
}

const STAGES: Night13Stage[] = ['briefing', 'calls', 'done'];
export const NIGHT13_ACHIEVEMENT_IDS = ['n13_relais', 'n13_six', 'n13_indices', 'n13_fin'] as const;

export function emptyNight13State(): Night13State {
  return {
    version: 1,
    started: false,
    finished: false,
    stage: 'briefing',
    callIndex: 0,
    nodeId: null,
    lineIndex: 0,
    clues: [],
    choices: {},
    notes: [],
    callsDone: [],
    errors: 0,
    doubtRoute: false,
    doubtCorrected: false,
    doubtLost: false,
    hiddenRoute: false,
    startedAt: 0,
    updatedAt: 0,
    finishedAt: null,
  };
}

export function normalizeNight13State(raw: unknown): Night13State {
  const out = emptyNight13State();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<Night13State>;
  out.started = r.started === true;
  out.finished = r.finished === true;
  out.stage = STAGES.includes(r.stage as Night13Stage) ? (r.stage as Night13Stage) : 'briefing';
  out.callIndex = typeof r.callIndex === 'number' && Number.isFinite(r.callIndex) ? Math.max(0, Math.min(NIGHT13_CALLS_TOTAL, Math.floor(r.callIndex))) : 0;
  out.nodeId = typeof r.nodeId === 'string' && r.nodeId ? r.nodeId : null;
  out.lineIndex = typeof r.lineIndex === 'number' && Number.isFinite(r.lineIndex) ? Math.max(0, Math.floor(r.lineIndex)) : 0;
  const list = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0))] : []);
  out.clues = list(r.clues).filter((id) => id in NIGHT13_CLUES);
  out.notes = list(r.notes);
  out.callsDone = list(r.callsDone);
  if (r.choices && typeof r.choices === 'object') {
    for (const [k, v] of Object.entries(r.choices)) {
      if (typeof k === 'string' && k && typeof v === 'string') out.choices[k] = v;
    }
  }
  out.errors = typeof r.errors === 'number' && Number.isFinite(r.errors) ? Math.max(0, Math.floor(r.errors)) : 0;
  out.doubtRoute = r.doubtRoute === true;
  out.doubtCorrected = r.doubtCorrected === true;
  out.doubtLost = r.doubtLost === true;
  out.hiddenRoute = r.hiddenRoute === true;
  out.startedAt = typeof r.startedAt === 'number' && Number.isFinite(r.startedAt) ? r.startedAt : 0;
  out.updatedAt = typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? r.updatedAt : 0;
  out.finishedAt = typeof r.finishedAt === 'number' && Number.isFinite(r.finishedAt) ? r.finishedAt : null;
  if (out.finished && out.stage !== 'done') out.stage = 'done';
  return out;
}

export function loadNight13State(profileId: ProfileId = getActiveProfileId()): Night13State {
  try {
    const raw = profileGetFor(profileId, NIGHT13_STORAGE_KEY);
    return normalizeNight13State(raw ? JSON.parse(raw) : null);
  } catch {
    return emptyNight13State();
  }
}

export function saveNight13State(state: Night13State, profileId: ProfileId = getActiveProfileId()): Night13State {
  const next = normalizeNight13State({ ...state, version: 1, updatedAt: Date.now() });
  try {
    profileSetFor(profileId, NIGHT13_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* stockage indisponible */
  }
  return next;
}

/** La nuit 13 se déverrouille après la nuit 11 terminée (ou si elle est déjà finie). */
export function night13Unlocked(profileId: ProfileId = getActiveProfileId()): boolean {
  if (loadNight11State(profileId).finished) return true;
  return loadNight13State(profileId).finished;
}

export function night13InProgress(profileId: ProfileId = getActiveProfileId()): boolean {
  const st = loadNight13State(profileId);
  return st.started && !st.finished;
}

function endingList(profileId: ProfileId): string[] {
  try {
    const raw = profileGetFor(profileId, 'tlc.endings');
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function addEnding(id: string, profileId: ProfileId): boolean {
  try {
    const list = endingList(profileId);
    if (list.includes(id)) return false;
    list.push(id);
    profileSetFor(profileId, 'tlc.endings', JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** 23e fin « La relève » : garde terminée, six appels, six indices, choix final. */
export function night13SecretReady(profileId: ProfileId = getActiveProfileId()): boolean {
  const st = loadNight13State(profileId);
  return (
    st.finished &&
    st.callsDone.length >= NIGHT13_CALLS_TOTAL &&
    st.clues.length >= NIGHT13_CLUES_TOTAL &&
    (st.choices.n13_final === 'relais' || st.choices.n13_final === 'corrige')
  );
}

/**
 * 24e fin « Le fil réparé » : uniquement si une déduction fausse a été
 * corrigée en cours de nuit (`doubtCorrected`), avec le choix final « corrige ».
 */
export function night13RepairedReady(profileId: ProfileId = getActiveProfileId()): boolean {
  const st = loadNight13State(profileId);
  return (
    st.finished &&
    st.callsDone.length >= NIGHT13_CALLS_TOTAL &&
    st.clues.length >= NIGHT13_CLUES_TOTAL &&
    st.doubtCorrected === true &&
    st.choices.n13_final === 'corrige'
  );
}

export function unlockNight13Ending(profileId: ProfileId = getActiveProfileId()): boolean {
  return addEnding(NIGHT13_FINAL_ENDING_ID, profileId);
}

export function unlockNight13RepairedEnding(profileId: ProfileId = getActiveProfileId()): boolean {
  return addEnding(NIGHT13_REPAIRED_ENDING_ID, profileId);
}

export function night13AchievementIds(st: Night13State, endings: string[] = []): string[] {
  const ids: string[] = [];
  if (st.finished) ids.push('n13_relais');
  if (st.callsDone.length >= NIGHT13_CALLS_TOTAL) ids.push('n13_six');
  if (st.clues.length >= NIGHT13_CLUES_TOTAL) ids.push('n13_indices');
  if (endings.includes(NIGHT13_FINAL_ENDING_ID) || endings.includes(NIGHT13_REPAIRED_ENDING_ID)) ids.push('n13_fin');
  if (st.doubtCorrected) ids.push('doute_corrige');
  return ids;
}

export function refreshNight13Achievements(profileId: ProfileId = getActiveProfileId()): string[] {
  const st = loadNight13State(profileId);
  const endings = endingList(profileId);
  const wanted = night13AchievementIds(st, endings);
  let current: string[] = [];
  try {
    const raw = profileGetFor(profileId, 'tlc.achievements');
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    current = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    current = [];
  }
  const unlocked: string[] = [];
  for (const id of wanted) {
    if (current.includes(id)) continue;
    current.push(id);
    unlocked.push(id);
  }
  if (unlocked.length) {
    try {
      profileSetFor(profileId, 'tlc.achievements', JSON.stringify(current));
    } catch {
      /* stockage indisponible */
    }
  }
  return unlocked;
}

export interface Night13CompletionResult {
  ready: boolean;
  repairedReady: boolean;
  isNew: boolean;
  repairedNew: boolean;
  unlocked: string[];
  finalChoice: string | undefined;
  doubtCorrected: boolean;
  missingClues: number;
  callsDone: number;
  message: string;
  toastTitle?: string;
  toastBody?: string;
  chime: boolean;
}

/** Boucle de fin de nuit 13 pour l'interface : 23e et 24e fins, succès et manques. */
export function completeNight13ForUi(profileId: ProfileId = getActiveProfileId()): Night13CompletionResult {
  const st = loadNight13State(profileId);
  const ready = night13SecretReady(profileId);
  const isNew = ready ? unlockNight13Ending(profileId) : false;
  const repairedReady = ready && night13RepairedReady(profileId);
  const repairedNew = repairedReady ? unlockNight13RepairedEnding(profileId) : false;
  const unlocked = refreshNight13Achievements(profileId);
  const missingClues = Math.max(0, NIGHT13_CLUES_TOTAL - st.clues.length);
  let message: string;
  let toastTitle: string | undefined;
  let toastBody: string | undefined;
  let chime = false;
  if (repairedReady) {
    toastTitle = t('Fin réparée débloquée : Le fil réparé (24 / 24)', 'Repaired ending unlocked: The Repaired Thread (24 / 24)');
    toastBody = t('La galerie est complète : 24 fins sur 24, 100 %.', 'The gallery is complete: 24 endings out of 24, 100%.');
    chime = repairedNew || isNew;
    message = repairedNew || isNew
      ? t('Fin réparée débloquée : Le fil réparé (24 / 24). Galerie complète, 24 / 24 (100 %).', 'Repaired ending unlocked: The Repaired Thread (24 / 24). Gallery complete, 24 / 24 (100%).')
      : t('Fin réparée « Le fil réparé » — déjà dans la galerie (24 / 24).', 'Repaired ending “The Repaired Thread” — already in the gallery (24 / 24).');
  } else if (ready) {
    toastTitle = t('Fin débloquée : La relève (23 / 24)', 'Ending unlocked: The Relief (23 / 24)');
    toastBody = t('La galerie passe à 23 fins sur 24. Le fil réparé reste à découvrir.', 'The gallery reaches 23 endings out of 24. The Repaired Thread remains to be found.');
    chime = isNew;
    message = isNew
      ? t('Fin débloquée : La relève (23 / 24).', 'Ending unlocked: The Relief (23 / 24).')
      : t('Fin « La relève » — déjà dans la galerie (23 / 24).', 'Ending “The Relief” — already in the gallery (23 / 24).');
  } else if (st.choices.n13_final === 'corrige') {
    message = t(
      'Fin « Le fil réparé » non débloquée : il fallait corriger une déduction fausse en cours de nuit (revenir sur la piste du relais) et réunir les six indices.',
      'Repaired Thread ending not unlocked: you had to correct a false deduction during the night (step back from the repeater lead) and gather all six clues.',
    );
  } else {
    message = t(
      `Fin non débloquée : ${missingClues} indice(s) manquent et la garde doit être terminée par un choix final à 05 h 58.`,
      `Ending not unlocked: ${missingClues} clue(s) are missing and the shift must end with a final choice at 05:58.`,
    );
  }
  return {
    ready,
    repairedReady,
    isNew,
    repairedNew,
    unlocked,
    finalChoice: st.choices.n13_final,
    doubtCorrected: st.doubtCorrected,
    missingClues,
    callsDone: st.callsDone.length,
    message,
    toastTitle,
    toastBody,
    chime,
  };
}
