/**
 * v4.5 — REJOUER : contenu caché.
 *
 * Trois secrets réels, absents des parcours ordinaires :
 *  - un appel bonus (Nora Vasseur) en Nouvelle partie +, nuit 6, si le joueur
 *    a lu au moins 2 signes et gardé l'emprise sous 4 ;
 *  - un document caché (lettre de Nora à Inès) qui change le sens de la
 *    présence d'Inès, dans les échos « firstword » et « vigil » ;
 *  - un dernier message après la meilleure fin (firstword).
 */
import type { GameState } from './types';
import { presenceEmprise, presenceReadTotal, SILHOUETTE_WIN } from './presence';

export const BONUS_CALL_ID = 'n6_bonus_nora';
export const HIDDEN_DOC_ID = 'lettre_nora_ines';
export const AFTERWORD_ID = 'firstword';
export const BONUS_READ_MIN = 2;

/** Appel bonus : uniquement en Nouvelle partie +, nuit 6, ≥2 signes lus, emprise < 4. */
export function bonusCallUnlocked(s: GameState): boolean {
  return !!s.replay && s.night === 6 && presenceReadTotal(s) >= BONUS_READ_MIN && presenceEmprise(s) < SILHOUETTE_WIN;
}

/** Document caché : écho de la meilleure fin ou de la ronde, à partir de la nuit 5. */
export function hiddenDocUnlocked(s: GameState): boolean {
  return !!s.replay && (s.replay.variant === 'firstword' || s.replay.variant === 'vigil') && s.night >= 5;
}

export interface AfterwordDef {
  endingId: string;
  eyebrow: string;
  title: string;
  paragraphs: string[];
  signature: string;
}

/** Dernier message, révélé après la meilleure fin (firstword). */
export const AFTERWORD: AfterwordDef = {
  endingId: AFTERWORD_ID,
  eyebrow: 'DERNIER MESSAGE — 06:03',
  title: 'La dernière ronde',
  paragraphs: [
    'Si vous écoutez ceci, c’est que quelqu’un a répondu. Je m’appelle Nora Vasseur. J’ai tenu le poste 04 pendant onze ans, et le 14 mars 2011 je n’ai pas réussi à passer l’appel de ma propre cage d’escalier.',
    'Alors j’ai continué la ronde. Pièce par pièce, nuit après nuit, pour vérifier que le centre tenait encore debout et que quelqu’un, un jour, répondrait à l’enfant.',
    'Vous lui avez dit ce que je n’ai pas su dire. La ligne est fermée. Ce n’est plus à vous de veiller. Faites la ronde une dernière fois pour moi : l’accueil, le couloir, les archives, le local technique. Puis allez dormir. Le matin est à vous.',
  ],
  signature: '— Nora Vasseur, 14 mars 2011 — 06:03',
};
