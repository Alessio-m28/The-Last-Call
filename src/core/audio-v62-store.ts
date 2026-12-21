/**
 * v6.2 — stockage du confort audio (réglages séparés, sourdine, nappes
 * entendues, sons d'appel, sous-titres sonores). Fichier léger sans table de
 * données : il peut être importé par l'application sans alourdir le premier
 * écran. Clé dédiée par profil : `tlc.audio.v1`, jamais une sauvegarde.
 */
import { getActiveProfileId, profileGetFor, profileSetFor, type ProfileId } from './profile';

export const AUDIO_V62_STORAGE_KEY = 'tlc.audio.v1';
export const AUDIO_V62_ACHIEVEMENT_IDS = ['aud_mix', 'aud_mute', 'aud_nappes', 'aud_call_sfx', 'aud_subs'] as const;

export interface AudioV62Store {
  version: 1;
  tweaks: string[];
  mutedOnce: boolean;
  nights: number[];
  sfx: string[];
  captionsHeard: boolean;
  updatedAt: number;
}

export function emptyAudioV62Store(): AudioV62Store {
  return { version: 1, tweaks: [], mutedOnce: false, nights: [], sfx: [], captionsHeard: false, updatedAt: 0 };
}

export function normalizeAudioV62Store(raw: unknown): AudioV62Store {
  const out = emptyAudioV62Store();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<AudioV62Store>;
  const str = (v: unknown, allowed?: string[]): string[] =>
    Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && !!x && (!allowed || allowed.includes(x))))] : [];
  out.tweaks = str(r.tweaks, ['voice', 'ambience', 'sfx']);
  const nights = Array.isArray(r.nights) ? r.nights.filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 1 && n <= 11) : [];
  out.nights = [...new Set(nights.map((n) => Math.round(n)))];
  out.sfx = str(r.sfx).slice(0, 40);
  out.mutedOnce = r.mutedOnce === true;
  out.captionsHeard = r.captionsHeard === true;
  out.updatedAt = typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? Math.max(0, r.updatedAt) : 0;
  return out;
}

export function loadAudioV62Store(profileId: ProfileId = getActiveProfileId()): AudioV62Store {
  try {
    const raw = profileGetFor(profileId, AUDIO_V62_STORAGE_KEY);
    return normalizeAudioV62Store(raw ? JSON.parse(raw) : null);
  } catch {
    return emptyAudioV62Store();
  }
}

export function saveAudioV62Store(store: AudioV62Store, profileId: ProfileId = getActiveProfileId()): AudioV62Store {
  const next = normalizeAudioV62Store({ ...store, version: 1, updatedAt: Date.now() });
  try {
    profileSetFor(profileId, AUDIO_V62_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* stockage indisponible */
  }
  return next;
}

export type AudioTweakKey = 'voice' | 'ambience' | 'sfx';

export function markAudioTweak(key: AudioTweakKey, profileId: ProfileId = getActiveProfileId()): AudioV62Store {
  const store = loadAudioV62Store(profileId);
  if (!store.tweaks.includes(key)) store.tweaks.push(key);
  return saveAudioV62Store(store, profileId);
}

export function markAudioMuted(profileId: ProfileId = getActiveProfileId()): AudioV62Store {
  const store = loadAudioV62Store(profileId);
  store.mutedOnce = true;
  return saveAudioV62Store(store, profileId);
}

export function markAudioNight(night: number, profileId: ProfileId = getActiveProfileId()): AudioV62Store {
  const store = loadAudioV62Store(profileId);
  const n = Math.max(1, Math.min(11, Math.round(night)));
  if (!store.nights.includes(n)) store.nights.push(n);
  return saveAudioV62Store(store, profileId);
}

export function markAudioSfx(name: string, profileId: ProfileId = getActiveProfileId()): AudioV62Store {
  const store = loadAudioV62Store(profileId);
  if (name && !store.sfx.includes(name)) store.sfx.push(name);
  return saveAudioV62Store(store, profileId);
}

export function markAudioCaption(profileId: ProfileId = getActiveProfileId()): AudioV62Store {
  const store = loadAudioV62Store(profileId);
  store.captionsHeard = true;
  return saveAudioV62Store(store, profileId);
}

/** Succès v6.2 « confort et son » (5) : mixage, sourdine, nappes, sons d'appel, sous-titres. */
export function audioV62AchievementIds(store: AudioV62Store): string[] {
  const ids: string[] = [];
  if (['voice', 'ambience', 'sfx'].every((k) => store.tweaks.includes(k))) ids.push('aud_mix');
  if (store.mutedOnce) ids.push('aud_mute');
  if (new Set(store.nights).size >= 5) ids.push('aud_nappes');
  const callSfx = ['pickup_call', 'hangup_call', 'dialtone', 'crackle', 'breath_call', 'linehiss'];
  if (callSfx.every((s) => store.sfx.includes(s))) ids.push('aud_call_sfx');
  if (store.captionsHeard) ids.push('aud_subs');
  return ids;
}
