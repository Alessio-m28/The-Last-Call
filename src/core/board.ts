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
import { DEDUCTIONS } from '../data/deductions';
import { deductionUsesFalseClue, doubtConsequence, falseCluesIn } from './doubt';
import { emptyBoard, pairKey, normalizeBoard as normalizeBoardStore, loadBoardStore, saveBoardStore, type BoardState } from './board-store';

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

export { BOARD_STORE_KEY, emptyBoard, pairKey, boardAchievementFlags } from './board-store';
export type { BoardState } from './board-store';

const BOARD_IDS = new Set(BOARD_HYPOTHESES.map((h) => h.id));

/** Normalise un état de plateau (hypothèses inconnues écartées). */
export function normalizeBoard(raw: unknown): BoardState {
  return normalizeBoardStore(raw, BOARD_IDS);
}

export function loadBoard(): BoardState {
  return loadBoardStore(BOARD_IDS);
}

export function saveBoard(board: BoardState): void {
  saveBoardStore(normalizeBoard(board));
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
  kind: 'link' | 'exists' | 'mistake' | 'validated' | 'invalid' | 'already' | 'doubt' | 'corrected';
  hypothesis?: BoardHypothesis;
  spent?: string;
  starGain?: number;
  message?: string;
  /** v6.4 — indice(s) faux à l'origine du doute (révélés seulement après la déduction). */
  falseClues?: string[];
  /** v6.4 — conséquence narrative visible. */
  narrative?: { fr: string; en: string };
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
  // v6.4 — mode Doute : une déduction appuyée sur un indice faux perd la piste.
  // Pas d'étoile tant qu'elle n'est pas corrigée ; le dialogue narratif est visible.
  if (deductionUsesFalseClue(hyp.a, hyp.b)) {
    if (!board.doubted.includes(hypId)) board.doubted.push(hypId);
    return {
      ok: true,
      kind: 'doubt',
      hypothesis: hyp,
      falseClues: falseCluesIn(hyp.a, hyp.b),
      narrative: doubtConsequence(hyp.a, hyp.b),
    };
  }
  board.validated.push(hypId);
  board.failed = board.failed.filter((id) => id !== hypId);
  board.stars += hyp.stars;
  return { ok: true, kind: 'validated', hypothesis: hyp, starGain: hyp.stars };
}

/**
 * v6.4 — retour en arrière : corrige une déduction fragile (indice faux
 * reconnu). La piste est rétablie, l'hypothèse rejoint les validées et
 * rapporte son étoile.
 */
export function correctDoubtfulHypothesis(board: BoardState, hypId: string, owned: string[]): BoardActionResult {
  const hyp = BOARD_HYPOTHESES.find((h) => h.id === hypId);
  if (!hyp) return { ok: false, kind: 'invalid' };
  if (board.validated.includes(hypId)) return { ok: false, kind: 'already', hypothesis: hyp };
  if (!board.doubted.includes(hypId)) return { ok: false, kind: 'invalid', hypothesis: hyp };
  const usable = new Set(availableClues(board, owned));
  if (!usable.has(hyp.a) || !usable.has(hyp.b)) return { ok: false, kind: 'invalid', hypothesis: hyp };
  board.doubted = board.doubted.filter((id) => id !== hypId);
  if (!board.corrected.includes(hypId)) board.corrected.push(hypId);
  if (!board.validated.includes(hypId)) board.validated.push(hypId);
  board.failed = board.failed.filter((id) => id !== hypId);
  board.stars += hyp.stars;
  return { ok: true, kind: 'corrected', hypothesis: hyp, starGain: hyp.stars };
}

export function doubtedHypotheses(board: BoardState): BoardHypothesis[] {
  return BOARD_HYPOTHESES.filter((h) => board.doubted.includes(h.id));
}

export function correctedHypotheses(board: BoardState): BoardHypothesis[] {
  return BOARD_HYPOTHESES.filter((h) => board.corrected.includes(h.id));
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
  fresh.corrected = [...board.corrected];
  return fresh;
}

