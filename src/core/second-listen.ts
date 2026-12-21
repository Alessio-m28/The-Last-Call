/**
 * v6.3 — « LA DEUXIÈME ÉCOUTE » : stockage de la progression par profil.
 *
 * Chaque appel des 12 nuits possède une couche cachée qui n'apparaît qu'à
 * partir de la 2e écoute du même appel. Le stockage dédié `tlc.secondeecoute.v1`
 * est isolé par profil et ne touche jamais aux sauvegardes `tlc.save.*` ni aux
 * autres modes. Trois couches portent un indice caché utilisable au plateau.
 */
import { getActiveProfileId, profileGetFor, profileSetFor, type ProfileId } from './profile';
import { loadBoard } from './board';

export const SECOND_LISTEN_STORAGE_KEY = 'tlc.secondeecoute.v1';
export const SECOND_LISTEN_LAYERS_TOTAL = 105;
export const SECOND_LISTEN_CLUE_IDS = ['sl_souffle', 'sl_hesitation', 'sl_mot_inverse'] as const;
export const SECOND_LISTEN_HYPOTHESIS_IDS = ['sl_souffle_hesitation', 'sl_hesitation_mot', 'sl_mot_souffle'] as const;
/** Les huit couches classées au Dossier (une fiche chacune). */
export const SECOND_LISTEN_NOTABLE_CALLS = ['n0_c01', 'n1_c01', 'n3_line0', 'n4_c01', 'n7_c05', 'n9_c02', 'n10_c08', 'n11_c10'] as const;
export const SECOND_LISTEN_ENDING_IDS = ['seconde_ecoute', 'aube_double'] as const;
export const SECOND_LISTEN_ACHIEVEMENT_IDS = ['sl_first', 'sl_ten', 'sl_night', 'sl_all', 'sl_clues', 'sl_ending'] as const;

export interface SecondListenNight {
  revealed: number;
  total: number;
}

export interface SecondListenStore {
  version: 1;
  listens: Record<string, number>;
  revealed: string[];
  clues: string[];
  nights: Record<string, SecondListenNight>;
  last: string | null;
  updatedAt: number;
}

export interface SecondListenResult {
  store: SecondListenStore;
  listenCount: number;
  revealedNow: boolean;
  newClues: string[];
}

export function emptySecondListenStore(): SecondListenStore {
  return { version: 1, listens: {}, revealed: [], clues: [], nights: {}, last: null, updatedAt: 0 };
}

const ID_RE = /^[a-z0-9_]+$/;

export function normalizeSecondListenStore(raw: unknown): SecondListenStore {
  const out = emptySecondListenStore();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<SecondListenStore>;
  if (r.listens && typeof r.listens === 'object') {
    for (const [id, value] of Object.entries(r.listens)) {
      if (!ID_RE.test(id)) continue;
      const n = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : 0;
      if (n > 0) out.listens[id] = Math.min(99, n);
    }
  }
  const seenRevealed = new Set<string>();
  if (Array.isArray(r.revealed)) {
    for (const id of r.revealed) {
      if (typeof id !== 'string' || !ID_RE.test(id) || seenRevealed.has(id)) continue;
      seenRevealed.add(id);
      out.revealed.push(id);
    }
  }
  out.revealed = out.revealed.slice(0, 200);
  const seenClues = new Set<string>();
  if (Array.isArray(r.clues)) {
    for (const id of r.clues) {
      if (typeof id !== 'string' || seenClues.has(id) || !(SECOND_LISTEN_CLUE_IDS as readonly string[]).includes(id)) continue;
      seenClues.add(id);
      out.clues.push(id);
    }
  }
  if (r.nights && typeof r.nights === 'object') {
    for (const [key, value] of Object.entries(r.nights)) {
      if (!/^(?:[0-9]|1[01])$/.test(key) || !value || typeof value !== 'object') continue;
      const v = value as Partial<SecondListenNight>;
      const total = typeof v.total === 'number' && Number.isFinite(v.total) ? Math.max(0, Math.min(200, Math.floor(v.total))) : 0;
      const revealed = typeof v.revealed === 'number' && Number.isFinite(v.revealed) ? Math.max(0, Math.min(200, Math.floor(v.revealed))) : 0;
      out.nights[key] = { revealed, total };
    }
  }
  out.last = typeof r.last === 'string' && r.last && ID_RE.test(r.last) ? r.last : null;
  out.updatedAt = typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? Math.max(0, r.updatedAt) : 0;
  return out;
}

export function loadSecondListenStore(profileId: ProfileId = getActiveProfileId()): SecondListenStore {
  try {
    const raw = profileGetFor(profileId, SECOND_LISTEN_STORAGE_KEY);
    return normalizeSecondListenStore(raw ? JSON.parse(raw) : null);
  } catch {
    return emptySecondListenStore();
  }
}

export function saveSecondListenStore(store: SecondListenStore, profileId: ProfileId = getActiveProfileId()): SecondListenStore {
  const next = normalizeSecondListenStore({ ...store, version: 1, updatedAt: Date.now() });
  try {
    profileSetFor(profileId, SECOND_LISTEN_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* stockage indisponible : la progression reste en mémoire */
  }
  return next;
}

/** Enregistre une écoute ; à la 2e écoute, révèle la couche et l'indice éventuel. */
export function recordSecondListenListen(
  callId: string,
  night: number,
  nightTotal: number,
  clueId?: string,
  profileId: ProfileId = getActiveProfileId(),
): SecondListenResult {
  const store = loadSecondListenStore(profileId);
  if (!callId || !ID_RE.test(callId)) return { store, listenCount: 0, revealedNow: false, newClues: [] };
  const listenCount = Math.min(99, (store.listens[callId] ?? 0) + 1);
  store.listens[callId] = listenCount;
  store.last = callId;
  let revealedNow = false;
  const newClues: string[] = [];
  const key = String(Math.max(0, Math.min(11, Math.round(night))));
  const entry = store.nights[key] ?? { revealed: 0, total: 0 };
  entry.total = Math.max(entry.total, Math.max(0, Math.floor(nightTotal)));
  if (listenCount >= 2 && !store.revealed.includes(callId)) {
    store.revealed.push(callId);
    revealedNow = true;
    entry.revealed = Math.min(entry.total, entry.revealed + 1);
    if (clueId && (SECOND_LISTEN_CLUE_IDS as readonly string[]).includes(clueId) && !store.clues.includes(clueId)) {
      store.clues.push(clueId);
      newClues.push(clueId);
    }
  }
  store.nights[key] = entry;
  return { store: saveSecondListenStore(store, profileId), listenCount, revealedNow, newClues };
}

export function secondListenRevealed(store: SecondListenStore, callId: string): boolean {
  return store.revealed.includes(callId);
}

export function secondListenClueCount(store: SecondListenStore): number {
  return SECOND_LISTEN_CLUE_IDS.filter((id) => store.clues.includes(id)).length;
}

export function secondListenAllClues(profileId: ProfileId = getActiveProfileId()): boolean {
  const store = loadSecondListenStore(profileId);
  return SECOND_LISTEN_CLUE_IDS.every((id) => store.clues.includes(id));
}

/** Les trois hypothèses cachées du plateau sont validées (fin 22 exigeante). */
export function secondListenHiddenHypotheses(profileId: ProfileId = getActiveProfileId()): boolean {
  const validated = loadBoard().validated;
  return SECOND_LISTEN_HYPOTHESIS_IDS.every((id) => validated.includes(id));
}

/** Fin 21 : les trois indices cachés sont dans ce profil. */
export function secondListenEndingReady(profileId: ProfileId = getActiveProfileId()): boolean {
  return secondListenAllClues(profileId);
}

/** Base de la fin 22 : les trois indices cachés + leurs trois hypothèses au plateau. */
export function secondListenPerfectCoreReady(profileId: ProfileId = getActiveProfileId()): boolean {
  return secondListenAllClues(profileId) && secondListenHiddenHypotheses(profileId);
}

function endingInProfile(profileId: ProfileId, id: string): boolean {
  try {
    const raw = profileGetFor(profileId, 'tlc.endings');
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) && list.includes(id);
  } catch {
    return false;
  }
}

/** Succès v6.3 liés à la deuxième écoute (6) et aux deux nouveaux indices de fin. */
export function secondListenAchievementIds(store: SecondListenStore, profileId: ProfileId = getActiveProfileId()): string[] {
  const ids: string[] = [];
  const revealed = store.revealed.length;
  if (revealed >= 1) ids.push('sl_first');
  if (revealed >= 10) ids.push('sl_ten');
  if (Object.values(store.nights).some((n) => n.total > 0 && n.revealed >= n.total) || revealed >= 10) {
    // Une nuit complète : tous les appels révélés d'une même nuit.
    const perNight = new Map<string, number>();
    for (const callId of store.revealed) {
      // Le préfixe stable des appels porte la nuit (n0_, n1_, ..., n11_, mf_nX_).
      const m = callId.match(/^(?:mf_)?n(\d+)_/);
      if (!m) continue;
      const k = String(Number(m[1]));
      perNight.set(k, (perNight.get(k) ?? 0) + 1);
    }
    const complete = Object.entries(store.nights).some(([k, n]) => n.total > 0 && (perNight.get(k) ?? 0) >= n.total);
    if (complete) ids.push('sl_night');
  }
  if (revealed >= SECOND_LISTEN_LAYERS_TOTAL) ids.push('sl_all');
  if (SECOND_LISTEN_CLUE_IDS.every((id) => store.clues.includes(id))) ids.push('sl_clues');
  if (secondListenEndingIds().some((id) => endingInProfile(profileId, id))) ids.push('sl_ending');
  return ids;
}

function secondListenEndingIds(): readonly string[] {
  return SECOND_LISTEN_ENDING_IDS;
}
