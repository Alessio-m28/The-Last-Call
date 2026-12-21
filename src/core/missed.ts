/**
 * v5.4 — LES APPELS MANQUÉS : stockage par profil, déblocage par nuit et
 * attribution des succès liés. Module pur (localStorage seulement).
 */
import { profileGet, profileSet } from './profile';
import { boardAchievementFlags, loadBoardStore } from './board-store';

export const MISSED_STORE_KEY = 'tlc.missed.v1';
export const MISSED_CALL_IDS = ['mf_n1_ferrand', 'mf_n2_milo', 'mf_n3_delcourt', 'mf_n4_technicien', 'mf_n5_ilya', 'mf_n6_nora'] as const;
export type MissedCallId = (typeof MISSED_CALL_IDS)[number];

export const MISSED_CALL_CLUES: Record<MissedCallId, string> = {
  mf_n1_ferrand: 'mf_ferrand_appel',
  mf_n2_milo: 'mf_milo_coupe',
  mf_n3_delcourt: 'mf_delcourt_14',
  mf_n4_technicien: 'mf_technicien_04',
  mf_n5_ilya: 'mf_ilya_attente',
  mf_n6_nora: 'mf_nora_0214',
};

export const MISSED_CLUE_IDS = Object.values(MISSED_CALL_CLUES);

export interface MissedStore {
  version: 1;
  played: string[];
  clues: string[];
  /** Morceaux d'histoire déjà lus (id du call). */
  fragments: string[];
}

export function emptyMissedStore(): MissedStore {
  return { version: 1, played: [], clues: [], fragments: [] };
}

export function normalizeMissedStore(raw: unknown): MissedStore {
  const out = emptyMissedStore();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<MissedStore>;
  const clean = (value: unknown, allowed?: Set<string>): string[] => {
    const list = Array.isArray(value) ? value : [];
    const seen = new Set<string>();
    const res: string[] = [];
    for (const v of list) {
      if (typeof v !== 'string' || !v || seen.has(v)) continue;
      if (allowed && !allowed.has(v)) continue;
      seen.add(v);
      res.push(v);
    }
    return res;
  };
  const callSet = new Set<string>(MISSED_CALL_IDS);
  const clueSet = new Set<string>(MISSED_CLUE_IDS);
  out.played = clean(r.played, callSet);
  out.fragments = clean(r.fragments, callSet);
  out.clues = clean(r.clues, clueSet);
  return out;
}

export function loadMissedStore(): MissedStore {
  try {
    const raw = profileGet(MISSED_STORE_KEY);
    return normalizeMissedStore(raw ? JSON.parse(raw) : null);
  } catch {
    return emptyMissedStore();
  }
}

export function saveMissedStore(store: MissedStore): void {
  try {
    profileSet(MISSED_STORE_KEY, JSON.stringify(normalizeMissedStore(store)));
  } catch {
    /* ignore */
  }
}

export function missedClueId(callId: string): string | undefined {
  return MISSED_CALL_CLUES[callId as MissedCallId];
}

/** Enregistre l'écoute d'un appel manqué et son indice (idempotent). */
export function recordMissedPlayed(callId: string, now = Date.now()): { store: MissedStore; first: boolean; clueId: string | undefined } {
  const store = loadMissedStore();
  const first = !store.played.includes(callId);
  if (MISSED_CALL_IDS.includes(callId as MissedCallId)) {
    if (!store.played.includes(callId)) store.played.push(callId);
    if (!store.fragments.includes(callId)) store.fragments.push(callId);
    const clueId = missedClueId(callId);
    if (clueId && !store.clues.includes(clueId)) store.clues.push(clueId);
    saveMissedStore(store);
  }
  void now;
  return { store, first, clueId: missedClueId(callId) };
}

export function missedPlayedCount(): number {
  return loadMissedStore().played.length;
}

export function missedCluesForProfile(): string[] {
  return [...loadMissedStore().clues];
}

/** Un appel manqué de la nuit N se retrouve une fois la nuit N terminée. */
export function isMissedUnlocked(night: number, completedNights: number[]): boolean {
  return completedNights.includes(night);
}

export function missedUnlockedCount(completedNights: number[]): number {
  return MISSED_CALL_IDS.filter((_, i) => completedNights.includes(i + 1)).length;
}

/** Ajoute un succès au profil actif sans écraser les autres. */
export function grantProfileAchievement(id: string): boolean {
  try {
    const raw = profileGet('tlc.achievements');
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    if (list.includes(id)) return false;
    list.push(id);
    profileSet('tlc.achievements', JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** Succès liés aux appels manqués et au tableau d'enquête (v5.4). */
export const V54_ACHIEVEMENT_IDS = [
  'missed_first',
  'missed_three',
  'missed_all',
  'board_link',
  'board_hypothesis',
  'board_stars',
] as const;

/** Met à jour les succès v5.4 à partir de l'état courant (sans écraser). */
export function refreshV54Achievements(): string[] {
  const unlocked: string[] = [];
  const missed = missedPlayedCount();
  const checks: Array<[string, boolean]> = [
    ['missed_first', missed >= 1],
    ['missed_three', missed >= 3],
    ['missed_all', missed >= 6],
  ];
  try {
    const flags = boardAchievementFlags(loadBoardStore());
    checks.push(['board_link', flags.link], ['board_hypothesis', flags.hypothesis], ['board_stars', flags.stars]);
  } catch {
    /* ignore */
  }
  for (const [id, ok] of checks) {
    if (ok && grantProfileAchievement(id)) unlocked.push(id);
  }
  return unlocked;
}
