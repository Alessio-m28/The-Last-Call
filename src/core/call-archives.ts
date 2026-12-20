/**
 * v5.7 — MODE ARCHIVES : stockage et détection des appels déjà entendus.
 *
 * Un appel est « entendu » s'il figure dans les drapeaux `call_done:<id>`
 * d'une sauvegarde du profil, dans les appels classés de la nuit 0 ou de la
 * nuit 8, ou dans les appels manqués écoutés. Le stockage `tlc.archives.v1`
 * (par profil) garde les appels réécoutés et leurs annotations ; il ne touche
 * jamais aux sauvegardes.
 */
import { getActiveProfileId, profileGetFor, profileSetFor, type ProfileId } from './profile';
import { loadMissedStore } from './missed';
import { loadNight0State } from './night0';
import { loadNight8State } from './night8';

export const ARCHIVES_STORAGE_KEY = 'tlc.archives.v1';
export const ARCHIVE_MIN_NOTES_FOR_ACHIEVEMENT = 3;

export interface ArchiveStore {
  version: 1;
  /** Appels réécoutés dans le mode Archives. */
  opened: string[];
  /** Annotation de l'indice associé, par identifiant d'appel. */
  notes: Record<string, string>;
  last: string | null;
  updatedAt: number;
}

export const ARCHIVES_ACHIEVEMENT_IDS = ['arc_first', 'arc_all'] as const;

export function emptyArchiveStore(): ArchiveStore {
  return { version: 1, opened: [], notes: {}, last: null, updatedAt: 0 };
}

export function normalizeArchiveStore(raw: unknown): ArchiveStore {
  const out = emptyArchiveStore();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<ArchiveStore>;
  const seen = new Set<string>();
  if (Array.isArray(r.opened)) {
    for (const id of r.opened) {
      if (typeof id !== 'string' || !id || seen.has(id)) continue;
      seen.add(id);
      out.opened.push(id);
    }
  }
  if (r.notes && typeof r.notes === 'object') {
    for (const [id, value] of Object.entries(r.notes)) {
      if (typeof id !== 'string' || !id || typeof value !== 'string') continue;
      const clean = value.replace(/\s+/g, ' ').trim().slice(0, 280);
      if (clean) out.notes[id] = clean;
    }
  }
  out.last = typeof r.last === 'string' && r.last ? r.last : null;
  out.updatedAt = typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? Math.max(0, r.updatedAt) : 0;
  return out;
}

export function loadArchiveStore(profileId: ProfileId = getActiveProfileId()): ArchiveStore {
  try {
    const raw = profileGetFor(profileId, ARCHIVES_STORAGE_KEY);
    return normalizeArchiveStore(raw ? JSON.parse(raw) : null);
  } catch {
    return emptyArchiveStore();
  }
}

export function saveArchiveStore(store: ArchiveStore, profileId: ProfileId = getActiveProfileId()): ArchiveStore {
  const next = normalizeArchiveStore({ ...store, version: 1, updatedAt: Date.now() });
  try {
    profileSetFor(profileId, ARCHIVES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* stockage indisponible */
  }
  return next;
}

/** Enregistre l'écoute d'un appel dans le mode Archives (idempotent). */
export function recordArchiveOpened(callId: string, profileId: ProfileId = getActiveProfileId()): ArchiveStore {
  const store = loadArchiveStore(profileId);
  if (callId && !store.opened.includes(callId)) store.opened.push(callId);
  store.last = callId || store.last;
  return saveArchiveStore(store, profileId);
}

/** Enregistre l'annotation de l'indice associé à un appel. */
export function saveArchiveNote(callId: string, note: string, profileId: ProfileId = getActiveProfileId()): ArchiveStore {
  const store = loadArchiveStore(profileId);
  const clean = note.replace(/\s+/g, ' ').trim().slice(0, 280);
  if (clean) store.notes[callId] = clean;
  else delete store.notes[callId];
  if (callId && !store.opened.includes(callId)) store.opened.push(callId);
  store.last = callId || store.last;
  return saveArchiveStore(store, profileId);
}

/** Identifiants d'appels déjà entendus dans ce profil (sauvegardes + nuit 0 + nuit 8 + manqués). */
export function heardCallIds(profileId: ProfileId = getActiveProfileId()): string[] {
  const heard = new Set<string>();
  try {
    const storage = typeof localStorage !== 'undefined' ? localStorage : null;
    if (storage) {
      const prefix = profileId === 1 ? 'tlc.save.' : `tlc.p${profileId}.save.`;
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (!key) continue;
        if (profileId === 1 ? !/^tlc\.save\.\d+$/.test(key) : !key.startsWith(prefix)) continue;
        const raw = storage.getItem(key);
        if (!raw) continue;
        try {
          const parsed = JSON.parse(raw) as { state?: { flags?: Record<string, unknown> }; flags?: Record<string, unknown> };
          const flags = parsed.state?.flags ?? parsed.flags ?? {};
          for (const [flag, value] of Object.entries(flags)) {
            if (value && flag.startsWith('call_done:')) heard.add(flag.slice('call_done:'.length));
          }
        } catch {
          /* sauvegarde illisible : ignorée */
        }
      }
    }
  } catch {
    /* stockage indisponible */
  }
  try {
    for (const id of loadNight0State(profileId).callsDone) heard.add(id);
    for (const id of loadNight8State(profileId).callsDone) heard.add(id);
    for (const id of loadMissedStore().played) heard.add(id);
  } catch {
    /* ignore */
  }
  return [...heard];
}

/** Deux succès v5.7 liés au mode Archives (réécoute + annotations). */
export function archivesAchievements(profileId: ProfileId = getActiveProfileId()): string[] {
  const store = loadArchiveStore(profileId);
  const noteCount = Object.values(store.notes).filter((v) => v.trim().length > 0).length;
  const checks: Array<[string, boolean]> = [
    ['arc_first', store.opened.length >= 1],
    ['arc_all', noteCount >= ARCHIVE_MIN_NOTES_FOR_ACHIEVEMENT],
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
