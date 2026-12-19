/**
 * v5.0 — progression des épilogues jouables, hors sauvegarde de partie.
 * Une fin vue débloque son épilogue ; l'avoir terminé est retenu dans ce navigateur.
 */
import { POSTLUDES } from '../data/live';
import type { GameState } from './types';
import { profileGet, profileSet } from './profile';

export const POSTLUDE_STORAGE_KEY = 'tlc.postludes.v1';

export interface PostludeProgress {
  /** Fins dont l'épilogue a été terminé au moins une fois. */
  completed: string[];
  /** Dernier choix effectué pour chaque fin. */
  choices: Record<string, string>;
}

export function normalizePostludeProgress(raw: unknown): PostludeProgress {
  const out: PostludeProgress = { completed: [], choices: {} };
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<PostludeProgress>;
  const seen = new Set<string>();
  if (Array.isArray(r.completed)) {
    for (const id of r.completed) {
      if (typeof id !== 'string' || !id || seen.has(id)) continue;
      if (!(id in POSTLUDES)) continue;
      seen.add(id);
      out.completed.push(id);
    }
  }
  if (r.choices && typeof r.choices === 'object') {
    for (const [ending, choice] of Object.entries(r.choices)) {
      if (!(ending in POSTLUDES) || typeof choice !== 'string' || !choice) continue;
      const def = POSTLUDES[ending];
      if (def.choices.some((c) => c.id === choice)) out.choices[ending] = choice;
    }
  }
  return out;
}

export function parsePostludeProgress(raw: string | null | undefined): PostludeProgress {
  if (!raw) return { completed: [], choices: {} };
  try {
    return normalizePostludeProgress(JSON.parse(raw));
  } catch {
    return { completed: [], choices: {} };
  }
}

export function loadPostludeProgress(): PostludeProgress {
  try {
    return parsePostludeProgress(profileGet(POSTLUDE_STORAGE_KEY));
  } catch {
    return { completed: [], choices: {} };
  }
}

export function savePostludeProgress(progress: PostludeProgress): void {
  try {
    profileSet(POSTLUDE_STORAGE_KEY, JSON.stringify(normalizePostludeProgress(progress)));
  } catch {
    /* ignore */
  }
}

export function completePostlude(ending: string, choiceId: string): PostludeProgress {
  const def = POSTLUDES[ending];
  if (!def || !def.choices.some((c) => c.id === choiceId)) return loadPostludeProgress();
  const progress = loadPostludeProgress();
  if (!progress.completed.includes(ending)) progress.completed.push(ending);
  progress.choices[ending] = choiceId;
  savePostludeProgress(progress);
  return progress;
}

/** Un épilogue se débloque quand sa fin canonique a été vue. */
export function isPostludeUnlocked(ending: string, seenEndings: string[]): boolean {
  return ending in POSTLUDES && seenEndings.includes(ending);
}

/** Un épilogue peut être rejoué depuis la galerie une fois la fin découverte. */
export function postludeEntryFor(ending: string): string | null {
  return ending in POSTLUDES ? ending : null;
}

/** Fins vues dans le stockage local (même source que la galerie). */
export function readSeenEndings(): string[] {
  try {
    const raw = profileGet('tlc.endings');
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Un état de partie terminé sur cette fin permet aussi de débloquer l'épilogue. */
export function stateUnlocksPostlude(state: GameState | null | undefined, ending: string): boolean {
  if (!state) return false;
  return state.endings.includes(ending) || state.flags.__ending === ending;
}
