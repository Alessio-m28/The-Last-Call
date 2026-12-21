/**
 * v6.3 — accessibilité : suivi des réglages essayés pour les succès.
 *
 * Le stockage dédié `tlc.a11y.v1` est isolé par profil. Il mémorise les tailles
 * de texte essayées et les combinaisons de confort atteintes, sans modifier
 * `tlc.settings.v1`.
 */
import { getActiveProfileId, profileGetFor, profileSetFor, type ProfileId } from './profile';
import type { Settings, TextSize } from './types';

export const A11Y_V63_STORAGE_KEY = 'tlc.a11y.v1';
export const A11Y_V63_ACHIEVEMENT_IDS = ['a11y_text4', 'a11y_comfort'] as const;
export const A11Y_TEXT_SIZES: TextSize[] = ['xs', 'm', 'l', 'xl'];

export interface A11yV63Store {
  version: 1;
  sizes: TextSize[];
  contrastDyslexia: boolean;
  calmMotion: boolean;
  updatedAt: number;
}

export function emptyA11yV63Store(): A11yV63Store {
  return { version: 1, sizes: [], contrastDyslexia: false, calmMotion: false, updatedAt: 0 };
}

export function normalizeA11yV63Store(raw: unknown): A11yV63Store {
  const out = emptyA11yV63Store();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<A11yV63Store>;
  if (Array.isArray(r.sizes)) {
    for (const s of r.sizes) {
      if ((A11Y_TEXT_SIZES as string[]).includes(s as string) && !out.sizes.includes(s as TextSize)) out.sizes.push(s as TextSize);
    }
  }
  out.contrastDyslexia = r.contrastDyslexia === true;
  out.calmMotion = r.calmMotion === true;
  out.updatedAt = typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? Math.max(0, r.updatedAt) : 0;
  return out;
}

export function loadA11yV63Store(profileId: ProfileId = getActiveProfileId()): A11yV63Store {
  try {
    const raw = profileGetFor(profileId, A11Y_V63_STORAGE_KEY);
    return normalizeA11yV63Store(raw ? JSON.parse(raw) : null);
  } catch {
    return emptyA11yV63Store();
  }
}

export function saveA11yV63Store(store: A11yV63Store, profileId: ProfileId = getActiveProfileId()): A11yV63Store {
  const next = normalizeA11yV63Store({ ...store, version: 1, updatedAt: Date.now() });
  try {
    profileSetFor(profileId, A11Y_V63_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* stockage indisponible */
  }
  return next;
}

/** Mémorise la taille de texte active et les combinaisons de confort visuel. */
export function recordA11ySettings(settings: Settings, profileId: ProfileId = getActiveProfileId()): A11yV63Store {
  const store = loadA11yV63Store(profileId);
  if ((A11Y_TEXT_SIZES as string[]).includes(settings.textSize) && !store.sizes.includes(settings.textSize)) {
    store.sizes.push(settings.textSize);
  }
  if (settings.highContrast && settings.dyslexiaFont) store.contrastDyslexia = true;
  if (settings.reduceMotion && settings.reduceShake) store.calmMotion = true;
  return saveA11yV63Store(store, profileId);
}

export function a11yV63AchievementIds(store: A11yV63Store): string[] {
  const ids: string[] = [];
  if (A11Y_TEXT_SIZES.every((s) => store.sizes.includes(s))) ids.push('a11y_text4');
  if (store.contrastDyslexia && store.calmMotion) ids.push('a11y_comfort');
  return ids;
}
