/**
 * v5.6 — SALLE DE PROJECTION.
 *
 * Cinémathèque du profil : suivi des cinématiques vues, reprise de lecture
 * et durée estimée. Le stockage est dédié au profil (`tlc.projection.v1`) et
 * ne touche jamais aux sauvegardes des nuits 1 à 7 (`tlc.save.*`).
 */
import type { CinematicDef } from './types';
import { canonicalProfileKey, getActiveProfileId, profileGet, profileKeys, profileSet, type ProfileId } from './profile';

export const PROJECTION_STORAGE_KEY = 'tlc.projection.v1';

export interface ProjectionStore {
  version: 1;
  seen: string[];
  positions: Record<string, number>;
  last: string | null;
  updatedAt: number;
}

export function emptyProjectionStore(): ProjectionStore {
  return { version: 1, seen: [], positions: {}, last: null, updatedAt: 0 };
}

export function normalizeProjectionStore(raw: unknown): ProjectionStore {
  const out = emptyProjectionStore();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<ProjectionStore>;
  if (Array.isArray(r.seen)) {
    out.seen = [...new Set(r.seen.filter((id): id is string => typeof id === 'string' && id.length > 0))];
  }
  if (r.positions && typeof r.positions === 'object') {
    for (const [id, value] of Object.entries(r.positions)) {
      if (!id || typeof value !== 'number' || !Number.isFinite(value) || value < 0) continue;
      out.positions[id] = Math.floor(value);
    }
  }
  if (typeof r.last === 'string' && r.last.length > 0) out.last = r.last;
  if (typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) && r.updatedAt >= 0) out.updatedAt = r.updatedAt;
  return out;
}

export function loadProjectionStore(): ProjectionStore {
  try {
    const raw = profileGet(PROJECTION_STORAGE_KEY);
    return normalizeProjectionStore(raw ? JSON.parse(raw) : null);
  } catch {
    return emptyProjectionStore();
  }
}

export function saveProjectionStore(store: ProjectionStore): ProjectionStore {
  const next = normalizeProjectionStore({ ...store, version: 1, updatedAt: Date.now() });
  profileSet(PROJECTION_STORAGE_KEY, JSON.stringify(next));
  return next;
}

/** Cinématiques marquées vues dans les sauvegardes locales du profil (lecture seule). */
export function seenFlagsFromSaves(profileId: ProfileId = getActiveProfileId()): string[] {
  const out: string[] = [];
  try {
    const storage = typeof localStorage !== 'undefined' ? localStorage : null;
    if (!storage) return out;
    for (const key of profileKeys(profileId)) {
      if (!canonicalProfileKey(key, profileId).startsWith('tlc.save.')) continue;
      const raw = storage.getItem(key);
      if (!raw) continue;
      try {
        const rec = JSON.parse(raw) as { state?: { flags?: Record<string, unknown> } };
        const flags = rec?.state?.flags;
        if (!flags || typeof flags !== 'object') continue;
        for (const [flag, value] of Object.entries(flags)) {
          if (value && flag.startsWith('seen:')) out.push(flag.slice(5));
        }
      } catch {
        /* sauvegarde illisible ignorée */
      }
    }
  } catch {
    /* stockage indisponible */
  }
  return out;
}

/** Union des cinématiques vues : sauvegardes du profil + salle de projection. */
export function seenCinematics(profileId: ProfileId = getActiveProfileId()): Set<string> {
  const set = new Set(loadProjectionStore().seen);
  for (const id of seenFlagsFromSaves(profileId)) set.add(id);
  return set;
}

export function isCinematicSeen(id: string, seen: Set<string> = seenCinematics()): boolean {
  return seen.has(id);
}

/** Position de reprise (index de chapitre, 0 = début). */
export function projectionPosition(id: string): number {
  return loadProjectionStore().positions[id] ?? 0;
}

/** Enregistre la progression de lecture sans marquer la cinématique comme vue. */
export function setProjectionPosition(id: string, index: number): ProjectionStore {
  const store = loadProjectionStore();
  if (!id) return store;
  if (!Number.isFinite(index) || index <= 0) delete store.positions[id];
  else store.positions[id] = Math.floor(index);
  store.last = id;
  return saveProjectionStore(store);
}

export function clearProjectionPosition(id: string): ProjectionStore {
  const store = loadProjectionStore();
  delete store.positions[id];
  if (store.last === id) store.last = null;
  return saveProjectionStore(store);
}

/** Lecture terminée : la cinématique rejoint la collection vue et la reprise s'efface. */
export function recordProjectionSeen(id: string): ProjectionStore {
  const store = loadProjectionStore();
  if (!store.seen.includes(id)) store.seen.push(id);
  delete store.positions[id];
  store.last = id;
  return saveProjectionStore(store);
}

/** Durée estimée d'une cinématique (secondes), stable et pure. */
export function estimatedCinematicSeconds(def: CinematicDef): number {
  const scenes = Array.isArray(def.scenes) ? def.scenes : [];
  return scenes.reduce((total, scene) => total + 7 + Math.min(14, Math.ceil((scene.text?.length ?? 0) / 60)), 0);
}

/** Format court m:ss (ex. 1:24). */
export function formatProjectionDuration(seconds: number): string {
  const total = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Toutes les cinématiques, triées par nuit puis par ordre de déclaration. */
export function orderedCinematics(all: Record<string, CinematicDef>): CinematicDef[] {
  return Object.values(all).sort((a, b) => a.night - b.night);
}
