/**
 * v6.2 — MODE « ÉCOUTE LIBRE » : stockage de la progression par profil.
 *
 * Le mode permet de réécouter n'importe quel appel des 12 nuits depuis le
 * Dossier, avec transcription, son et progression par nuit. Le stockage dédié
 * `tlc.freelisten.v1` est isolé par profil et ne touche jamais aux sauvegardes
 * `tlc.save.*` ni aux autres modes.
 */
import { getActiveProfileId, profileGetFor, profileSetFor, type ProfileId } from './profile';

export const FREE_LISTEN_STORAGE_KEY = 'tlc.freelisten.v1';
export const FREE_LISTEN_ACHIEVEMENT_IDS = ['fl_first', 'fl_night', 'fl_all'] as const;

export interface FreeListenNight {
  done: string[];
  total: number;
}

export interface FreeListenStore {
  version: 1;
  played: string[];
  nights: Record<string, FreeListenNight>;
  total: number;
  last: string | null;
  updatedAt: number;
}

export function emptyFreeListenStore(): FreeListenStore {
  return { version: 1, played: [], nights: {}, total: 0, last: null, updatedAt: 0 };
}

export function normalizeFreeListenStore(raw: unknown): FreeListenStore {
  const out = emptyFreeListenStore();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<FreeListenStore>;
  const seen = new Set<string>();
  if (Array.isArray(r.played)) {
    for (const id of r.played) {
      if (typeof id !== 'string' || !id || seen.has(id)) continue;
      seen.add(id);
      out.played.push(id);
    }
  }
  if (r.nights && typeof r.nights === 'object') {
    for (const [key, value] of Object.entries(r.nights)) {
      if (!/^\d+$/.test(key) || !value || typeof value !== 'object') continue;
      const v = value as Partial<FreeListenNight>;
      const done = Array.isArray(v.done) ? [...new Set(v.done.filter((x): x is string => typeof x === 'string' && !!x))] : [];
      const total = typeof v.total === 'number' && Number.isFinite(v.total) ? Math.max(0, Math.floor(v.total)) : 0;
      out.nights[key] = { done: done.slice(0, 200), total: Math.min(200, total) };
    }
  }
  out.total = typeof r.total === 'number' && Number.isFinite(r.total) ? Math.max(0, Math.min(200, Math.floor(r.total))) : 0;
  out.last = typeof r.last === 'string' && r.last ? r.last : null;
  out.updatedAt = typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? Math.max(0, r.updatedAt) : 0;
  return out;
}

export function loadFreeListenStore(profileId: ProfileId = getActiveProfileId()): FreeListenStore {
  try {
    const raw = profileGetFor(profileId, FREE_LISTEN_STORAGE_KEY);
    return normalizeFreeListenStore(raw ? JSON.parse(raw) : null);
  } catch {
    return emptyFreeListenStore();
  }
}

export function saveFreeListenStore(store: FreeListenStore, profileId: ProfileId = getActiveProfileId()): FreeListenStore {
  const next = normalizeFreeListenStore({ ...store, version: 1, updatedAt: Date.now() });
  try {
    profileSetFor(profileId, FREE_LISTEN_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* stockage indisponible : la progression reste en mémoire */
  }
  return next;
}

/** Enregistre un appel écouté et met à jour la progression de sa nuit. */
export function recordFreeListenCall(
  callId: string,
  night: number,
  nightTotal: number,
  overallTotal: number,
  profileId: ProfileId = getActiveProfileId(),
): FreeListenStore {
  const store = loadFreeListenStore(profileId);
  if (callId && !store.played.includes(callId)) store.played.push(callId);
  const key = String(Math.max(0, Math.min(11, Math.round(night))));
  const entry = store.nights[key] ?? { done: [], total: 0 };
  if (callId && !entry.done.includes(callId)) entry.done.push(callId);
  entry.total = Math.max(entry.total, Math.max(0, Math.floor(nightTotal)), entry.done.length);
  store.nights[key] = entry;
  store.total = Math.max(store.total, Math.max(0, Math.floor(overallTotal)));
  store.last = callId || store.last;
  return saveFreeListenStore(store, profileId);
}

export function freeListenNightDone(store: FreeListenStore, night: number): number {
  return store.nights[String(night)]?.done.length ?? 0;
}

/** Succès v6.2 liés à l'écoute libre (3) : premier appel, une nuit complète, les 12 nuits. */
export function freeListenAchievementIds(store: FreeListenStore): string[] {
  const ids: string[] = [];
  if (store.played.length >= 1) ids.push('fl_first');
  const nightComplete = Object.values(store.nights).some((n) => n.total > 0 && n.done.length >= n.total);
  if (nightComplete) ids.push('fl_night');
  if (store.total > 0 && store.played.length >= store.total) ids.push('fl_all');
  return ids;
}
