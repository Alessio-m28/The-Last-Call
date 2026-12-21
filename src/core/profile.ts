/**
 * v5.3 — LA MAISON ENTIÈRE : trois profils de sauvegarde séparés.
 *
 * Le profil 1 conserve exactement les clés historiques (`tlc.endings`,
 * `tlc.save.1`, …) : la sauvegarde existante y est donc migrée
 * automatiquement. Les profils 2 et 3 utilisent le préfixe `tlc.p2.` /
 * `tlc.p3.` et des emplacements IndexedDB décalés (10–13 / 20–23).
 *
 * Chaque profil garde ses fins, succès, codex, chronos, carrière, journal
 * d'anomalies et sauvegardes. Les réglages de l'appareil restent communs.
 */
export type ProfileId = 1 | 2 | 3;
export const PROFILE_IDS: ProfileId[] = [1, 2, 3];
export const PROFILES_KEY = 'tlc.profiles.v1';

export interface ProfileMeta {
  id: ProfileId;
  name: string;
  createdAt: number;
  updatedAt: number;
  /** Le profil a été choisi au moins une fois (succès Trois maisons). */
  used: boolean;
  /** v5.4 — langue mémorisée pour ce profil. */
  locale: 'fr' | 'en';
}

export interface ProfilesStore {
  version: 1;
  active: ProfileId;
  profiles: ProfileMeta[];
  /** Date de migration automatique des données historiques vers le profil 1. */
  migratedAt: number;
}

/** Clés globales à l'appareil, jamais copiées dans un export de profil. */
const DEVICE_KEYS = new Set([
  PROFILES_KEY,
  'tlc.settings.v1',
  'tlc.rotateHint',
  'tlc.rotateCallHint',
  'tlc.pwa.v1',
]);

let cache: ProfilesStore | null = null;

function ls(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function defaultName(id: ProfileId): string {
  return `Profil ${id}`;
}

function deviceLocale(): 'fr' | 'en' {
  try {
    const raw = ls()?.getItem('tlc.settings.v1');
    if (raw) {
      const parsed = JSON.parse(raw) as { locale?: unknown };
      if (parsed?.locale === 'en') return 'en';
    }
  } catch {
    /* ignore */
  }
  return 'fr';
}

export function sanitizeProfileName(name: unknown, fallback: string): string {
  const clean = typeof name === 'string' ? name.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24) : '';
  return clean || fallback;
}

function defaultStore(now = Date.now()): ProfilesStore {
  return {
    version: 1,
    active: 1,
    migratedAt: now,
    profiles: PROFILE_IDS.map((id) => ({ id, name: defaultName(id), createdAt: now, updatedAt: now, used: id === 1, locale: id === 1 ? deviceLocale() : 'fr' })),
  };
}

export function normalizeProfiles(raw: unknown): ProfilesStore {
  const now = Date.now();
  const base = defaultStore(now);
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<ProfilesStore>;
  const byId = new Map<ProfileId, ProfileMeta>();
  if (Array.isArray(r.profiles)) {
    for (const item of r.profiles) {
      if (!item || typeof item !== 'object') continue;
      const p = item as Partial<ProfileMeta>;
      if (p.id !== 1 && p.id !== 2 && p.id !== 3) continue;
      if (byId.has(p.id)) continue;
      byId.set(p.id, {
        id: p.id,
        name: sanitizeProfileName(p.name, defaultName(p.id)),
        createdAt: typeof p.createdAt === 'number' && Number.isFinite(p.createdAt) ? p.createdAt : now,
        updatedAt: typeof p.updatedAt === 'number' && Number.isFinite(p.updatedAt) ? p.updatedAt : now,
        used: p.used === true || p.id === 1,
        locale: p.locale === 'en' || p.locale === 'fr' ? p.locale : p.id === 1 ? deviceLocale() : 'fr',
      });
    }
  }
  const profiles = PROFILE_IDS.map((id) => byId.get(id) ?? { id, name: defaultName(id), createdAt: now, updatedAt: now, used: id === 1, locale: id === 1 ? deviceLocale() : 'fr' });
  const active: ProfileId = r.active === 2 || r.active === 3 ? r.active : 1;
  return { version: 1, active, profiles, migratedAt: typeof r.migratedAt === 'number' ? r.migratedAt : now };
}

export function loadProfilesStore(force = false): ProfilesStore {
  if (!cache || force) {
    const storage = ls();
    let raw: unknown = null;
    try {
      const text = storage?.getItem(PROFILES_KEY);
      raw = text ? JSON.parse(text) : null;
    } catch {
      raw = null;
    }
    cache = normalizeProfiles(raw);
    if (!raw) saveProfilesStore(cache);
  }
  return cache;
}

export function saveProfilesStore(store: ProfilesStore = loadProfilesStore()): void {
  cache = normalizeProfiles(store);
  try {
    ls()?.setItem(PROFILES_KEY, JSON.stringify(cache));
  } catch {
    /* ignore */
  }
}

export function getActiveProfileId(): ProfileId {
  return loadProfilesStore().active;
}

export function getProfiles(): ProfileMeta[] {
  return loadProfilesStore().profiles.map((p) => ({ ...p }));
}

export function getProfile(id: ProfileId = getActiveProfileId()): ProfileMeta {
  const found = loadProfilesStore().profiles.find((p) => p.id === id);
  return { ...(found ?? defaultStore().profiles[id - 1]) };
}

export function setActiveProfile(id: ProfileId): void {
  const store = loadProfilesStore();
  if (id !== 1 && id !== 2 && id !== 3) return;
  store.active = id;
  store.profiles = store.profiles.map((p) => (p.id === id ? { ...p, used: true, updatedAt: Date.now() } : p));
  saveProfilesStore(store);
}

/** Marque le profil comme utilisé sans changer le profil actif. */
export function markProfileUsed(id: ProfileId): void {
  const store = loadProfilesStore();
  store.profiles = store.profiles.map((p) => (p.id === id ? { ...p, used: true, updatedAt: Date.now() } : p));
  saveProfilesStore(store);
}

/** v5.4 — langue mémorisée par profil. */
export function getProfileLocale(id: ProfileId = getActiveProfileId()): 'fr' | 'en' {
  return getProfile(id).locale === 'en' ? 'en' : 'fr';
}

export function setProfileLocale(id: ProfileId, locale: 'fr' | 'en'): void {
  const store = loadProfilesStore();
  store.profiles = store.profiles.map((p) => (p.id === id ? { ...p, locale: locale === 'en' ? 'en' : 'fr', updatedAt: Date.now() } : p));
  saveProfilesStore(store);
}

export function renameProfile(id: ProfileId, name: string): boolean {
  const clean = sanitizeProfileName(name, '');
  if (!clean) return false;
  const store = loadProfilesStore();
  store.profiles = store.profiles.map((p) => (p.id === id ? { ...p, name: clean, updatedAt: Date.now() } : p));
  saveProfilesStore(store);
  return true;
}

/** Réinitialise le nom et l'horodatage d'un profil après suppression de ses données. */
export function resetProfileMeta(id: ProfileId): void {
  const store = loadProfilesStore();
  const now = Date.now();
  store.profiles = store.profiles.map((p) => (p.id === id ? { ...p, name: defaultName(id), createdAt: now, updatedAt: now, used: false, locale: 'fr' } : p));
  saveProfilesStore(store);
}

/** Clé de stockage logique → clé du profil (profil 1 = clés historiques inchangées). */
export function profileKey(base: string, id: ProfileId = getActiveProfileId()): string {
  if (id === 1) return base;
  if (base.startsWith('tlc.')) return `tlc.p${id}.${base.slice(4)}`;
  return `tlc.p${id}.${base}`;
}

/** Clé brute du profil → clé logique (sans préfixe de profil). */
export function canonicalProfileKey(rawKey: string, id: ProfileId): string {
  const prefix = `tlc.p${id}.`;
  if (id !== 1 && rawKey.startsWith(prefix)) return `tlc.${rawKey.slice(prefix.length)}`;
  return rawKey;
}

export function profileGetFor(id: ProfileId, key: string): string | null {
  try {
    return ls()?.getItem(profileKey(key, id)) ?? null;
  } catch {
    return null;
  }
}

export function profileSetFor(id: ProfileId, key: string, value: string): void {
  try {
    ls()?.setItem(profileKey(key, id), value);
  } catch {
    /* quota */
  }
}

export function profileRemoveFor(id: ProfileId, key: string): void {
  try {
    ls()?.removeItem(profileKey(key, id));
  } catch {
    /* ignore */
  }
}

export function profileGet(key: string): string | null {
  return profileGetFor(getActiveProfileId(), key);
}

export function profileSet(key: string, value: string): void {
  profileSetFor(getActiveProfileId(), key, value);
}

export function profileRemove(key: string): void {
  profileRemoveFor(getActiveProfileId(), key);
}

export function profileJson<T>(id: ProfileId, key: string, fallback: T): T {
  try {
    const raw = profileGetFor(id, key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Toutes les clés localStorage appartenant à un profil (hors réglages de l'appareil). */
export function profileKeys(id: ProfileId): string[] {
  const out: string[] = [];
  const storage = ls();
  if (!storage) return out;
  try {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key || DEVICE_KEYS.has(key)) continue;
      if (id === 1) {
        if (key.startsWith('tlc.p2.') || key.startsWith('tlc.p3.') || key.startsWith('tlc.p1.')) continue;
        if (key.startsWith('tlc.')) out.push(key);
      } else if (key.startsWith(`tlc.p${id}.`)) {
        out.push(key);
      }
    }
  } catch {
    /* ignore */
  }
  return out;
}

/** Supprime les clés non-sauvegarde d'un profil (les sauvegardes passent par SaveSystem). */
export function clearProfileStorage(id: ProfileId): void {
  const storage = ls();
  if (!storage) return;
  for (const raw of profileKeys(id)) {
    const logical = canonicalProfileKey(raw, id);
    if (logical.startsWith('tlc.save.')) continue;
    try {
      storage.removeItem(raw);
    } catch {
      /* ignore */
    }
  }
}

/** Données logiques d'un profil pour l'export (hors sauvegardes, exportées par SaveSystem). */
export function exportProfileData(id: ProfileId): Record<string, string> {
  const data: Record<string, string> = {};
  const storage = ls();
  if (!storage) return data;
  for (const raw of profileKeys(id)) {
    const logical = canonicalProfileKey(raw, id);
    if (logical.startsWith('tlc.save.')) continue;
    const value = storage.getItem(raw);
    if (value !== null) data[logical] = value;
  }
  return data;
}

/** Écrit des données logiques importées dans un profil cible. */
export function importProfileData(id: ProfileId, data: Record<string, unknown>): number {
  let written = 0;
  for (const [logical, value] of Object.entries(data ?? {})) {
    if (!logical.startsWith('tlc.') || logical.startsWith('tlc.save.') || DEVICE_KEYS.has(logical)) continue;
    if (typeof value !== 'string') continue;
    profileSetFor(id, logical, value);
    written += 1;
  }
  return written;
}

export interface ProfileSummary {
  endings: number;
  achievements: number;
  runs: number;
  totalPlayMs: number;
  anomalies: number;
  hasSave: boolean;
  completion: number;
}

/** Résumé lisible d'un profil pour l'écran de sélection (lecture pure). */
export function profileSummary(id: ProfileId): ProfileSummary {
  const arr = (value: unknown): string[] => (Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string') : []);
  const endings = arr(profileJson<unknown>(id, 'tlc.endings', [])).length;
  const achievements = arr(profileJson<unknown>(id, 'tlc.achievements', [])).length;
  const career = profileJson<{ runsCompleted?: number; uniqueClues?: unknown }>(id, 'tlc.career.v1', {});
  const timing = profileJson<{ totalPlayMs?: number }>(id, 'tlc.timing.v1', {});
  const anomaliesRaw = profileJson<unknown>(id, 'tlc.anomalies.v1', []);
  const anomalies = Array.isArray(anomaliesRaw) ? anomaliesRaw.length : 0;
  const codex = profileJson<{ clues?: unknown; docs?: unknown }>(id, 'tlc.codex.v1', {});
  const missed = profileJson<{ clues?: unknown }>(id, 'tlc.missed.v1', {});
  const second = profileJson<{ clues?: unknown }>(id, 'tlc.secondeecoute.v1', {});
  const clues = new Set([...arr(career.uniqueClues), ...arr(codex.clues), ...arr(missed.clues), ...arr(second.clues)]).size;
  const docs = new Set(arr(codex.docs)).size;
  const completion = Math.round((Math.min(endings, 22) / 22 + Math.min(clues, 77) / 77 + Math.min(docs, 20) / 20 + Math.min(anomalies, 21) / 21 + Math.min(achievements, 112) / 112) / 5 * 100);
  let hasSave = false;
  const storage = ls();
  if (storage) {
    for (const raw of profileKeys(id)) {
      const logical = canonicalProfileKey(raw, id);
      if (logical.startsWith('tlc.save.') && storage.getItem(raw)) hasSave = true;
    }
  }
  return {
    endings,
    achievements,
    runs: typeof career.runsCompleted === 'number' ? Math.max(0, Math.floor(career.runsCompleted)) : 0,
    totalPlayMs: typeof timing.totalPlayMs === 'number' ? Math.max(0, Math.floor(timing.totalPlayMs)) : 0,
    anomalies,
    hasSave,
    completion,
  };
}

/** Nuits déjà bouclées dans un profil : carrière + indices des sauvegardes. */
export function completedNightsForProfile(id: ProfileId = getActiveProfileId()): number[] {
  const done = new Set<number>();
  const career = profileJson<{ nightsCompleted?: unknown }>(id, 'tlc.career.v1', {});
  if (Array.isArray(career.nightsCompleted)) {
    for (const n of career.nightsCompleted) if (typeof n === 'number' && n >= 1 && n <= 7) done.add(Math.floor(n));
  }
  const storage = ls();
  if (storage) {
    for (const raw of profileKeys(id)) {
      const logical = canonicalProfileKey(raw, id);
      if (!logical.startsWith('tlc.save.')) continue;
      try {
        const rec = JSON.parse(storage.getItem(raw) ?? 'null') as { state?: { night?: number; flags?: Record<string, unknown>; endings?: string[] } };
        const st = rec?.state;
        if (!st) continue;
        const night = typeof st.night === 'number' ? st.night : 1;
        const flags = st.flags ?? {};
        for (let n = 1; n <= 6; n++) {
          if (night > n || flags[`after_night_${n}`] || flags[`night_cleared_${n}`] || flags[`timer_recorded_${n}`]) done.add(n);
        }
        if (flags.n7_done || (Array.isArray(st.endings) && st.endings.includes('rekindle'))) done.add(7);
      } catch {
        /* ignore une sauvegarde illisible */
      }
    }
  }
  return [...done].sort((a, b) => a - b);
}

/** Trois profils configurés (chacun choisi au moins une fois) : succès Trois maisons. */
export function allProfilesUsed(): boolean {
  const profiles = loadProfilesStore().profiles;
  return PROFILE_IDS.every((id) => profiles.find((p) => p.id === id)?.used === true);
}
