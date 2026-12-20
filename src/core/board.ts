/**
 * v5.4 — TABLEAU D'ENQUÊTE du Dossier.
 *
 * Les hypothèses viennent des recoupements existants (DEDUCTIONS) : chaque
 * hypothèse relie deux indices. Relier deux fiches justes pose un fil ;
 * relier une paire inconnue coûte un indice (l'indice est « brûlé » et retiré
 * du tableau). Une hypothèse dont le fil est posé peut être validée : elle
 * rapporte une étoile, sauvegardée par profil. Valider sans fil coûte aussi
 * un indice. Module pur, testable dans Node, stockage par profil.
 */
import { profileGet, profileSet } from './profile';
import { DEDUCTIONS } from '../data/deductions';

export const BOARD_STORE_KEY = 'tlc.board.v1';

export interface BoardHypothesis {
  id: string;
  a: string;
  b: string;
  title: string;
  text: string;
  stars: number;
}

/** Toutes les hypothèses du tableau, dérivées des recoupements du carnet. */
export const BOARD_HYPOTHESES: BoardHypothesis[] = DEDUCTIONS.map((d) => ({
  id: d.id,
  a: d.a,
  b: d.b,
  title: d.title,
  text: d.text,
  stars: 1,
}));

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
}

export function emptyBoard(): BoardState {
  return { version: 1, links: [], validated: [], failed: [], spent: [], stars: 0, mistakes: 0 };
}

export function pairKey(a: string, b: string): string {
  return [a, b].sort().join('|');
}

export function normalizeBoard(raw: unknown): BoardState {
  const out = emptyBoard();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<BoardState>;
  const uniq = (v: unknown): string[] => [...new Set((Array.isArray(v) ? v : []).filter((x): x is string => typeof x === 'string' && !!x))];
  const hypIds = new Set(BOARD_HYPOTHESES.map((h) => h.id));
  out.links = uniq(r.links).filter((k) => k.split('|').length === 2);
  out.validated = uniq(r.validated).filter((id) => hypIds.has(id));
  out.failed = uniq(r.failed).filter((id) => hypIds.has(id));
  out.spent = uniq(r.spent);
  out.mistakes = typeof r.mistakes === 'number' && Number.isFinite(r.mistakes) ? Math.max(0, Math.floor(r.mistakes)) : 0;
  const computed = out.validated.length;
  out.stars = typeof r.stars === 'number' && Number.isFinite(r.stars) ? Math.max(computed, Math.floor(r.stars)) : computed;
  return out;
}

export function loadBoard(): BoardState {
  try {
    const raw = profileGet(BOARD_STORE_KEY);
    return normalizeBoard(raw ? JSON.parse(raw) : null);
  } catch {
    return emptyBoard();
  }
}

export function saveBoard(board: BoardState): void {
  try {
    profileSet(BOARD_STORE_KEY, JSON.stringify(normalizeBoard(board)));
  } catch {
    /* ignore */
  }
}

/** Hypothèses disponibles pour les indices possédés (les deux fiches connues). */
export function availableHypotheses(owned: string[]): BoardHypothesis[] {
  const set = new Set(owned);
  return BOARD_HYPOTHESES.filter((h) => set.has(h.a) && set.has(h.b));
}

/** Indices encore utilisables sur le tableau (possédés moins les indices brûlés). */
export function availableClues(board: BoardState, owned: string[]): string[] {
  const spent = new Set(board.spent);
  return [...new Set(owned)].filter((id) => !spent.has(id));
}

export function hypothesisForPair(a: string, b: string): BoardHypothesis | undefined {
  return BOARD_HYPOTHESES.find((h) => (h.a === a && h.b === b) || (h.a === b && h.b === a));
}

export interface BoardActionResult {
  ok: boolean;
  kind: 'link' | 'exists' | 'mistake' | 'validated' | 'invalid' | 'already';
  hypothesis?: BoardHypothesis;
  spent?: string;
  starGain?: number;
  message?: string;
}

/**
 * Relie deux fiches. Si la paire correspond à une hypothèse connue, le fil est
 * posé. Sinon c'est une faute : la seconde fiche est brûlée (un indice perdu).
 */
export function linkClues(board: BoardState, a: string, b: string, owned: string[]): BoardActionResult {
  if (!a || !b || a === b) return { ok: false, kind: 'invalid' };
  const usable = new Set(availableClues(board, owned));
  if (!usable.has(a) || !usable.has(b)) return { ok: false, kind: 'invalid' };
  const key = pairKey(a, b);
  if (board.links.includes(key)) return { ok: false, kind: 'exists' };
  const hyp = hypothesisForPair(a, b);
  if (hyp) {
    board.links.push(key);
    return { ok: true, kind: 'link', hypothesis: hyp };
  }
  // Faute : un indice coûte un indice. On brûle la fiche cible (b).
  burnClue(board, b);
  return { ok: true, kind: 'mistake', spent: b };
}

function burnClue(board: BoardState, clueId: string): void {
  if (!board.spent.includes(clueId)) board.spent.push(clueId);
  board.links = board.links.filter((k) => !k.split('|').includes(clueId));
  board.mistakes += 1;
  // Une hypothèse validée reste acquise ; une hypothèse seulement tentée est oubliée.
  board.failed = board.failed.filter((id) => board.validated.includes(id));
}

/**
 * Valide une hypothèse. Si le fil correspondant est posé, elle rapporte ses
 * étoiles (sauvegardées). Sinon, la validation est une faute : un indice
 * employé est brûlé.
 */
export function validateHypothesis(board: BoardState, hypId: string, owned: string[]): BoardActionResult {
  const hyp = BOARD_HYPOTHESES.find((h) => h.id === hypId);
  if (!hyp) return { ok: false, kind: 'invalid' };
  if (board.validated.includes(hypId)) return { ok: false, kind: 'already', hypothesis: hyp };
  const usable = new Set(availableClues(board, owned));
  if (!usable.has(hyp.a) || !usable.has(hyp.b)) return { ok: false, kind: 'invalid', hypothesis: hyp };
  const key = pairKey(hyp.a, hyp.b);
  if (!board.links.includes(key)) {
    burnClue(board, hyp.b);
    if (!board.failed.includes(hypId)) board.failed.push(hypId);
    return { ok: true, kind: 'mistake', hypothesis: hyp, spent: hyp.b };
  }
  board.validated.push(hypId);
  board.failed = board.failed.filter((id) => id !== hypId);
  board.stars += hyp.stars;
  return { ok: true, kind: 'validated', hypothesis: hyp, starGain: hyp.stars };
}

/** Étoiles totales du tableau (sauvegardées). */
export function boardStars(board: BoardState): number {
  return board.stars;
}

/** Réinitialise les fils et les indices brûlés ; les étoiles et hypothèses validées restent. */
export function resetBoardProgress(board: BoardState): BoardState {
  const fresh = emptyBoard();
  fresh.validated = [...board.validated];
  fresh.stars = board.stars;
  return fresh;
}

/** Succès v5.4 liés au tableau (à appeler après une action, avec grantProfileAchievement). */
export function boardAchievementFlags(board: BoardState): { link: boolean; hypothesis: boolean; stars: boolean } {
  return {
    link: board.links.length >= 1,
    hypothesis: board.validated.length >= 1,
    stars: board.stars >= 5,
  };
}
