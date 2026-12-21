/**
 * v6.4 — stockage léger du plateau d'enquête (sans les hypothèses ni le
 * contenu des recoupements). Permet aux modules du premier écran (succès,
 * appels manqués) de lire `tlc.board.v1` sans embarquer tout le plateau.
 */
import { profileGet, profileSet } from './profile';

export const BOARD_STORE_KEY = 'tlc.board.v1';

export interface BoardState {
  version: 1;
  /** Paires reliées par un fil, encodées `a|b` (ordre alphabétique). */
  links: string[];
  /** Hypothèses validées (étoiles acquises). */
  validated: string[];
  /** Hypothèses tentées sans fil (ratées). */
  failed: string[];
  /** Indices brûlés par une faute : retirés du tableau. */
  spent: string[];
  /** Étoiles sauvegardées pour ce profil. */
  stars: number;
  mistakes: number;
  /** v6.4 — hypothèses appuyées sur un indice faux, en attente de correction. */
  doubted: string[];
  /** v6.4 — hypothèses fragiles corrigées après un doute. */
  corrected: string[];
}

export function emptyBoard(): BoardState {
  return { version: 1, links: [], validated: [], failed: [], spent: [], stars: 0, mistakes: 0, doubted: [], corrected: [] };
}

export function pairKey(a: string, b: string): string {
  return [a, b].sort().join('|');
}

export function normalizeBoard(raw: unknown, hypIds?: Set<string>): BoardState {
  const out = emptyBoard();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<BoardState>;
  const uniq = (v: unknown): string[] => [...new Set((Array.isArray(v) ? v : []).filter((x): x is string => typeof x === 'string' && !!x))];
  const known = (id: string): boolean => !hypIds || hypIds.has(id);
  out.links = uniq(r.links).filter((k) => k.split('|').length === 2);
  out.validated = uniq(r.validated).filter(known);
  out.failed = uniq(r.failed).filter(known);
  out.doubted = uniq(r.doubted).filter((id) => known(id) && !out.validated.includes(id));
  out.corrected = uniq(r.corrected).filter(known);
  out.spent = uniq(r.spent);
  out.mistakes = typeof r.mistakes === 'number' && Number.isFinite(r.mistakes) ? Math.max(0, Math.floor(r.mistakes)) : 0;
  const computed = out.validated.length;
  out.stars = typeof r.stars === 'number' && Number.isFinite(r.stars) ? Math.max(computed, Math.floor(r.stars)) : computed;
  return out;
}

export function loadBoardStore(hypIds?: Set<string>): BoardState {
  try {
    const raw = profileGet(BOARD_STORE_KEY);
    return normalizeBoard(raw ? JSON.parse(raw) : null, hypIds);
  } catch {
    return emptyBoard();
  }
}

export function saveBoardStore(board: BoardState): void {
  try {
    profileSet(BOARD_STORE_KEY, JSON.stringify(normalizeBoard(board)));
  } catch {
    /* ignore */
  }
}

/** Succès v5.4 liés au tableau (à appeler après une action, avec grantProfileAchievement). */
export function boardAchievementFlags(board: BoardState): { link: boolean; hypothesis: boolean; stars: boolean } {
  return {
    link: board.links.length >= 1,
    hypothesis: board.validated.length >= 1,
    stars: board.stars >= 5,
  };
}
