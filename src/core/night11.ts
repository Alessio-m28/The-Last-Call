/**
 * v6.0 — NUIT 11 « LA DERNIÈRE NUIT ».
 *
 * Conclusion de la saison 1 : dix appels, huit indices, trois cinématiques,
 * trois choix décisifs (émetteur, fil, passé) et un choix final. Progression
 * dans `tlc.night11.v1` (par profil). Deux fins secrètes :
 *  - `la_derniere_nuit` (19e) : nuit 11 terminée avec ses 8 indices ;
 *  - `aube_claire` (20e, parfaite) : nuit 10 et nuit 11 réussies sans erreur,
 *    Fil rouge complet, choix décisifs justes et choix final « aube ».
 */
import { getActiveProfileId, profileGetFor, profileSetFor, type ProfileId } from './profile';
import { loadNight10State } from './night10';
import { loadRedThread, RED_THREAD_TRUE_IDS } from './red-thread';
import { NIGHT10_ENDING_ID, NIGHT11_DOUBLE_ENDING_ID, NIGHT11_ENDING_ID, NIGHT11_PERFECT_ENDING_ID, NIGHT11_SECOND_ENDING_ID } from './ending-rules';
import { secondListenEndingReady, secondListenPerfectCoreReady } from './second-listen';
import { t } from './i18n';

export const NIGHT11_STORAGE_KEY = 'tlc.night11.v1';
/** Doit rester synchronisé avec src/data/night11.ts (testé par validate-v60). */
export const NIGHT11_CALLS_TOTAL = 10;
export const NIGHT11_CLUES_TOTAL = 8;
export const NIGHT11_CINEMATICS_TOTAL = 3;

export type Night11Stage = 'intro' | 'briefing' | 'calls' | 'mid' | 'outro' | 'done';
export type Night11Final = 'page' | 'aube' | 'ecoute' | 'double';
export type Night11Decisive = 'emetteur' | 'fil' | 'passe';

export interface Night11State {
  version: 1;
  started: boolean;
  finished: boolean;
  stage: Night11Stage;
  callIndex: number;
  nodeId: string | null;
  lineIndex: number;
  clues: string[];
  choices: Record<string, string>;
  notes: string[];
  callsDone: string[];
  cinematics: string[];
  /** Nombre de choix erronés (options `wrong`) : la fin parfaite exige 0. */
  errors: number;
  startedAt: number;
  updatedAt: number;
  finishedAt: number | null;
}

const STAGES: Night11Stage[] = ['intro', 'briefing', 'calls', 'mid', 'outro', 'done'];

export function emptyNight11State(): Night11State {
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
    errors: 0,
    startedAt: 0,
    updatedAt: 0,
    finishedAt: null,
  };
}

export function normalizeNight11State(raw: unknown): Night11State {
  const out = emptyNight11State();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<Night11State>;
  out.started = r.started === true;
  out.finished = r.finished === true;
  out.stage = STAGES.includes(r.stage as Night11Stage) ? (r.stage as Night11Stage) : 'intro';
  out.callIndex = typeof r.callIndex === 'number' && Number.isFinite(r.callIndex) ? Math.max(0, Math.min(NIGHT11_CALLS_TOTAL, Math.floor(r.callIndex))) : 0;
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
  out.errors = typeof r.errors === 'number' && Number.isFinite(r.errors) ? Math.max(0, Math.floor(r.errors)) : 0;
  out.startedAt = typeof r.startedAt === 'number' && Number.isFinite(r.startedAt) ? r.startedAt : 0;
  out.updatedAt = typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? r.updatedAt : 0;
  out.finishedAt = typeof r.finishedAt === 'number' && Number.isFinite(r.finishedAt) ? r.finishedAt : null;
  if (out.finished && out.stage !== 'done') out.stage = 'done';
  return out;
}

export function loadNight11State(profileId: ProfileId = getActiveProfileId()): Night11State {
  try {
    const raw = profileGetFor(profileId, NIGHT11_STORAGE_KEY);
    return normalizeNight11State(raw ? JSON.parse(raw) : null);
  } catch {
    return emptyNight11State();
  }
}

export function saveNight11State(state: Night11State, profileId: ProfileId = getActiveProfileId()): Night11State {
  const next = normalizeNight11State({ ...state, version: 1, updatedAt: Date.now() });
  try {
    profileSetFor(profileId, NIGHT11_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* stockage indisponible */
  }
  return next;
}

/** La nuit 11 se déverrouille après la nuit 10 terminée (ou si elle est déjà finie). */
export function night11Unlocked(profileId: ProfileId = getActiveProfileId()): boolean {
  if (loadNight10State(profileId).finished) return true;
  return loadNight11State(profileId).finished;
}

export function night11InProgress(profileId: ProfileId = getActiveProfileId()): boolean {
  const st = loadNight11State(profileId);
  return st.started && !st.finished;
}

export function redThreadComplete11(): boolean {
  const solved = loadRedThread().solved;
  return RED_THREAD_TRUE_IDS.every((id) => solved.includes(id));
}

/** Nuit 10 réussie sans erreur : terminée, 8 indices, 2 cinématiques, « emettre », Fil rouge complet. */
export function night10Flawless(profileId: ProfileId = getActiveProfileId()): boolean {
  const st = loadNight10State(profileId);
  const extra = st as unknown as { errors?: number };
  return (
    st.finished &&
    st.clues.length >= 8 &&
    st.cinematics.length >= 2 &&
    st.choices.n10_final === 'emettre' &&
    (typeof extra.errors !== 'number' || extra.errors === 0) &&
    redThreadComplete11()
  );
}

/** Choix décisifs justes : émetteur = verite, fil = relier, passe = nom. */
export function night11DecisiveOk(st: Night11State): boolean {
  return st.choices.n11_emetteur === 'verite' && st.choices.n11_fil === 'relier' && st.choices.n11_passe === 'nom';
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

/** 19e fin : nuit 11 terminée avec les huit indices et les trois cinématiques. */
export function night11SecretReady(profileId: ProfileId = getActiveProfileId()): boolean {
  const st = loadNight11State(profileId);
  return (
    st.finished &&
    st.clues.length >= NIGHT11_CLUES_TOTAL &&
    st.cinematics.length >= NIGHT11_CINEMATICS_TOTAL &&
    (st.choices.n11_final === 'page' || st.choices.n11_final === 'aube')
  );
}

/** 20e fin « parfaite » : nuit 10 et nuit 11 sans erreur, choix justes, Fil rouge et l_emetteur acquis. */
export function night11PerfectReady(profileId: ProfileId = getActiveProfileId()): boolean {
  const st = loadNight11State(profileId);
  return (
    night11SecretReady(profileId) &&
    st.finished &&
    st.errors === 0 &&
    st.choices.n11_final === 'aube' &&
    night11DecisiveOk(st) &&
    night10Flawless(profileId) &&
    redThreadComplete11() &&
    endingList(profileId).includes('l_emetteur') &&
    endingList(profileId).includes(NIGHT11_ENDING_ID)
  );
}

export const NIGHT11_ACHIEVEMENT_IDS = ['n11_derniere_nuit', 'n11_notebook', 'n11_trois_bobines', 'n11_aube'] as const;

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

export function unlockNight11Ending(profileId: ProfileId = getActiveProfileId()): boolean {
  return addEnding(NIGHT11_ENDING_ID, profileId);
}

export function unlockNight11PerfectEnding(profileId: ProfileId = getActiveProfileId()): boolean {
  return addEnding(NIGHT11_PERFECT_ENDING_ID, profileId);
}

/** v6.3 — 21e fin : nuit 11 terminée avec le choix « écoute » et les 3 indices cachés. */
export function night11SecondListenReady(profileId: ProfileId = getActiveProfileId()): boolean {
  const st = loadNight11State(profileId);
  return (
    st.finished &&
    st.clues.length >= NIGHT11_CLUES_TOTAL &&
    st.cinematics.length >= NIGHT11_CINEMATICS_TOTAL &&
    st.choices.n11_final === 'ecoute' &&
    secondListenEndingReady(profileId)
  );
}

/** v6.3 — 22e fin parfaite exigeante : indices + hypothèses cachés, nuits 10 et 11 parfaites. */
export function night11DoubleAubeReady(profileId: ProfileId = getActiveProfileId()): boolean {
  const st = loadNight11State(profileId);
  return (
    st.finished &&
    st.clues.length >= NIGHT11_CLUES_TOTAL &&
    st.cinematics.length >= NIGHT11_CINEMATICS_TOTAL &&
    st.errors === 0 &&
    st.choices.n11_final === 'double' &&
    night11DecisiveOk(st) &&
    night10Flawless(profileId) &&
    redThreadComplete11() &&
    endingList(profileId).includes(NIGHT10_ENDING_ID) &&
    secondListenPerfectCoreReady(profileId)
  );
}

export function unlockNight11SecondListenEnding(profileId: ProfileId = getActiveProfileId()): boolean {
  return addEnding(NIGHT11_SECOND_ENDING_ID, profileId);
}

export function unlockNight11DoubleAubeEnding(profileId: ProfileId = getActiveProfileId()): boolean {
  return addEnding(NIGHT11_DOUBLE_ENDING_ID, profileId);
}

export function refreshNight11Achievements(profileId: ProfileId = getActiveProfileId()): string[] {
  const st = loadNight11State(profileId);
  const endings = endingList(profileId);
  const checks: Array<[string, boolean]> = [
    ['n11_derniere_nuit', st.finished],
    ['n11_notebook', st.clues.length >= NIGHT11_CLUES_TOTAL],
    ['n11_trois_bobines', st.cinematics.length >= NIGHT11_CINEMATICS_TOTAL],
    ['n11_aube', endings.includes(NIGHT11_PERFECT_ENDING_ID)],
    ['sl_ending', endings.includes(NIGHT11_SECOND_ENDING_ID) || endings.includes(NIGHT11_DOUBLE_ENDING_ID)],
  ];
  const unlocked: string[] = [];
  let current: string[] = [];
  try {
    const raw = profileGetFor(profileId, 'tlc.achievements');
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    current = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    current = [];
  }
  for (const [id, ok] of checks) {
    if (!ok || current.includes(id)) continue;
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

export interface Night11CompletionResult {
  ready: boolean;
  perfectReady: boolean;
  secondReady: boolean;
  doubleReady: boolean;
  isNew: boolean;
  perfectNew: boolean;
  secondNew: boolean;
  doubleNew: boolean;
  unlocked: string[];
  finalChoice: string | undefined;
  errors: number;
  missingThread: number;
  missingClues: number;
  n10Flawless: boolean;
  /** Message prêt à afficher, calculé dans ce module différé. */
  message: string;
  toastTitle?: string;
  toastBody?: string;
  chime: boolean;
}

/** Boucle de fin de nuit 11 pour l'interface : 19e à 22e fins, succès et manques. */
export function completeNight11ForUi(profileId: ProfileId = getActiveProfileId()): Night11CompletionResult {
  const st = loadNight11State(profileId);
  const ready = night11SecretReady(profileId);
  const isNew = ready ? unlockNight11Ending(profileId) : false;
  const perfectReady = ready && night11PerfectReady(profileId);
  const perfectNew = perfectReady ? unlockNight11PerfectEnding(profileId) : false;
  const secondReady = night11SecondListenReady(profileId);
  const secondNew = secondReady ? unlockNight11SecondListenEnding(profileId) : false;
  const doubleReady = night11DoubleAubeReady(profileId);
  const doubleNew = doubleReady ? unlockNight11DoubleAubeEnding(profileId) : false;
  const unlocked = refreshNight11Achievements(profileId);
  const solved = loadRedThread().solved;
  const missingThread = RED_THREAD_TRUE_IDS.filter((id) => !solved.includes(id)).length;
  const missingClues = Math.max(0, NIGHT11_CLUES_TOTAL - st.clues.length);
  let message: string;
  let toastTitle: string | undefined;
  let toastBody: string | undefined;
  let chime = false;
  if (doubleReady) {
    toastTitle = t('Fin parfaite débloquée : Double aube (22 / 22)', 'Perfect ending unlocked: Double Dawn (22 / 22)');
    toastBody = t('La galerie est complète : 22 fins sur 22, 100 %.', 'The gallery is complete: 22 endings out of 22, 100%.');
    chime = doubleNew;
    message = doubleNew
      ? t('Fin parfaite débloquée : Double aube (22 / 22). Galerie complète, 22 / 22 (100 %).', 'Perfect ending unlocked: Double Dawn (22 / 22). Gallery complete, 22 / 22 (100%).')
      : t('Fin parfaite « Double aube » — déjà dans la galerie (22 / 22).', 'Perfect ending “Double Dawn” — already in the gallery (22 / 22).');
  } else if (secondReady) {
    toastTitle = t('Fin secrète débloquée : La deuxième écoute (21 / 22)', 'Secret ending unlocked: The Second Listen (21 / 22)');
    toastBody = t('La galerie passe à 21 fins sur 22.', 'The gallery reaches 21 endings out of 22.');
    chime = secondNew;
    message = secondNew
      ? t('Fin secrète débloquée : La deuxième écoute (21 / 22).', 'Secret ending unlocked: The Second Listen (21 / 22).')
      : t('Fin secrète « La deuxième écoute » — déjà dans la galerie (21 / 22).', 'Secret ending “The Second Listen” — already in the gallery (21 / 22).');
  } else if (perfectReady) {
    toastTitle = t('Fin parfaite débloquée : Aube claire (20 / 22)', 'Perfect ending unlocked: Clear Dawn (20 / 22)');
    toastBody = t('La galerie passe à 20 fins sur 22.', 'The gallery reaches 20 endings out of 22.');
    chime = perfectNew;
    message = perfectNew
      ? t('Fin parfaite débloquée : Aube claire (20 / 22).', 'Perfect ending unlocked: Clear Dawn (20 / 22).')
      : t('Fin parfaite « Aube claire » — déjà dans la galerie (20 / 22).', 'Perfect ending “Clear Dawn” — already in the gallery (20 / 22).');
  } else if (ready) {
    toastTitle = t('Fin secrète débloquée : La dernière nuit (19 / 22)', 'Secret ending unlocked: The Last Night (19 / 22)');
    toastBody = t('La galerie passe à 19 fins sur 22.', 'The gallery reaches 19 endings out of 22.');
    chime = isNew;
    message = isNew
      ? t('Fin secrète débloquée : La dernière nuit (19 / 22).', 'Secret ending unlocked: The Last Night (19 / 22).')
      : t('Fin secrète « La dernière nuit » — déjà dans la galerie (19 / 22).', 'Secret ending “The Last Night” — already in the gallery (19 / 22).');
  } else if (st.choices.n11_final === 'double') {
    const missingHidden = secondListenEndingReady(profileId) ? 0 : 3 - loadSecondListenClueCount(profileId);
    const boardMissing = secondListenPerfectCoreReady(profileId) ? 0 : 1;
    message = t(
      `Fin parfaite exigeante non débloquée : ${missingHidden} indice(s) caché(s) et ${boardMissing} série d’hypothèses cachées manquent, ou une condition de perfection des nuits 10 et 11 n’est pas remplie.`,
      `Demanding perfect ending not unlocked: ${missingHidden} hidden clue(s) and ${boardMissing} hidden hypothesis set are missing, or a Night 10/11 perfection condition is unmet.`,
    );
  } else if (st.choices.n11_final === 'ecoute') {
    message = t(
      `Fin secrète non débloquée : ${3 - loadSecondListenClueCount(profileId)} indice(s) caché(s) de la Deuxième écoute manquent dans le Dossier.`,
      `Secret ending not unlocked: ${3 - loadSecondListenClueCount(profileId)} Second Listen hidden clue(s) are missing from the Dossier.`,
    );
  } else if (st.choices.n11_final === 'aube') {
    message = t(
      `Fin parfaite non débloquée : ${st.errors} erreur(s) en nuit 11 ; il faut aussi la nuit 10 sans erreur, les 7 hypothèses justes et les trois choix décisifs justes.`,
      `Perfect ending not unlocked: ${st.errors} mistake(s) in Night 11; Night 10 also had to be flawless, with all 7 true hypotheses and the three right decisive choices.`,
    );
  } else {
    message = t(
      `Fin secrète non débloquée : ${missingClues} indice(s) et ${missingThread} hypothèse(s) juste(s) du Fil rouge manquent dans le Dossier.`,
      `Secret ending not unlocked: ${missingClues} clue(s) and ${missingThread} true Red Thread hypothesis(es) are missing from the Dossier.`,
    );
  }
  return {
    ready,
    perfectReady,
    secondReady,
    doubleReady,
    isNew,
    perfectNew,
    secondNew,
    doubleNew,
    unlocked,
    finalChoice: st.choices.n11_final,
    errors: st.errors,
    missingThread,
    missingClues,
    n10Flawless: night10Flawless(profileId),
    message,
    toastTitle,
    toastBody,
    chime,
  };
}

function loadSecondListenClueCount(profileId: ProfileId): number {
  try {
    const raw = profileGetFor(profileId, 'tlc.secondeecoute.v1');
    const parsed = raw ? (JSON.parse(raw) as { clues?: unknown }) : null;
    const list = Array.isArray(parsed?.clues) ? parsed.clues : [];
    return list.filter((x): x is string => x === 'sl_souffle' || x === 'sl_hesitation' || x === 'sl_mot_inverse').length;
  } catch {
    return 0;
  }
}
