/**
 * v5.3 — règles des fins (sans les textes) pour garder le premier écran léger.
 * Les textes complets de ENDINGS restent dans data/endings.ts, chargé à la demande.
 */
import type { GameState } from './types';
import { hiddenEndingUnlocked, silhouetteWon } from './presence';
import {
  INES_ECHO_ENDING,
  INES_MANQUES_ENDING,
  INES_RELAIS_ENDING,
  INES_TEMOINS_ENDING,
  inesEchoUnlocked,
  inesManquesUnlocked,
  inesRelaisUnlocked,
  inesTemoinsUnlocked,
} from './ines';

/** v5.2 — mêmes cinq indices obligatoires que la fin secrète. */
export const SECRET_REQUIRED = ['enfant_2011', 'nora_vasseur', 'photo_mere', 'lettre_ilya', 'derniere_parole'];

export type CanonicalEndingId =
  | 'disconnect'
  | 'wrongline'
  | 'lastmessage'
  | 'relay'
  | 'firstword'
  | 'taken'
  | 'vigil'
  | 'echo_zero'
  | 'rekindle'
  | 'ines_relais'
  | 'ines_echo'
  | 'ines_manques'
  | 'ines_temoins'
  | 'loop_echo'
  | 'premier_appel'
  | 'dernier_operateur'
  | 'le_fil'
  | 'l_emetteur'
  | 'la_derniere_nuit'
  | 'aube_claire'
  | 'seconde_ecoute'
  | 'aube_double'
  | 'relais_tenu'
  | 'fil_repare';

/** The secret ending needs the five optional clues, the full tape and Ilya. */
export function secretEndingUnlocked(state: GameState): boolean {
  return (
    SECRET_REQUIRED.every((c) => state.clues.includes(c)) &&
    !!state.flags['heard_rec:rec_2011_appel'] &&
    !!state.flags.ilya_found
  );
}

/** Endings offered to the player at the finale for this state. */
export function availableEndingIds(state: GameState, extraClues: string[] = []): CanonicalEndingId[] {
  const ids: CanonicalEndingId[] = ['disconnect', 'wrongline', 'lastmessage', 'relay'];
  if (secretEndingUnlocked(state)) ids.push('firstword');
  if (silhouetteWon(state)) ids.push('taken');
  if (hiddenEndingUnlocked(state)) ids.push('vigil');
  if (echoZeroUnlocked(state)) ids.push('echo_zero');
  if (night7EndingUnlocked(state)) ids.push('rekindle');
  // v5.3 — deux fins alternatives courtes réservées au carnet d'Inès.
  if (inesRelaisUnlocked(state)) ids.push(INES_RELAIS_ENDING);
  if (inesEchoUnlocked(state)) ids.push(INES_ECHO_ENDING);
  // v5.4 — deux fins courtes supplémentaires, liées aux appels manqués.
  if (inesManquesUnlocked(state, extraClues)) ids.push(INES_MANQUES_ENDING);
  if (inesTemoinsUnlocked(state, extraClues)) ids.push(INES_TEMOINS_ENDING);
  return ids;
}

/** v5.1 — indices délivrés par les cinq appels optionnels (ligne 2, nuits 2 à 6). */
export const OPTIONAL_CALL_CLUES = [
  'opt_cafe_minuit',
  'opt_neige_comptait',
  'opt_orage_2011',
  'opt_bande_zero',
  'opt_derniere_sonnerie',
] as const;

/** v5.1 — drapeaux posés par le choix d'écoute de chaque appel optionnel. */
export const ECHO_ZERO_FLAGS = ['opt_n2_ecoute', 'opt_n3_ecoute', 'opt_n4_ecoute', 'opt_n5_ecoute', 'opt_n6_ecoute'] as const;

/**
 * v5.1 — 8e fin, très difficile : il faut avoir écouté les cinq appels
 * optionnels avec le bon choix, leurs cinq indices, la fin secrète de 2011
 * (secretEndingUnlocked) ET avoir compris la silhouette sans la fuir
 * (hiddenEndingUnlocked). Les sept fins existantes ne changent pas.
 */
export function echoZeroUnlocked(state: GameState): boolean {
  return (
    OPTIONAL_CALL_CLUES.every((c) => state.clues.includes(c)) &&
    ECHO_ZERO_FLAGS.every((f) => !!state.flags[f]) &&
    secretEndingUnlocked(state) &&
    hiddenEndingUnlocked(state)
  );
}

export const ENDING_COUNT = 24;

/** v5.5 — 14e fin secrète, débloquée uniquement depuis La Boucle. */
export const LOOP_ENDING_ID = 'loop_echo';

/** v5.6 — 15e fin secrète, débloquée uniquement en terminant la nuit 0. Jamais proposée à la finale. */
export const NIGHT0_ENDING_ID = 'premier_appel';
/** v5.7 — 16e fin secrète, liée à la nuit 8 « Le dernier opérateur ». */
export const NIGHT8_ENDING_ID = 'dernier_operateur';
/** v5.8 — 17e fin secrète, liée à la nuit 9 « Le fil ». */
export const NIGHT9_ENDING_ID = 'le_fil';
/** v5.9 — 18e fin cachée, liée à la nuit 10 « L'émetteur » et aux 7 hypothèses justes du Fil rouge. */
export const NIGHT10_ENDING_ID = 'l_emetteur';
/** v6.0 — 19e fin, conclusion de la nuit 11 « La dernière nuit ». */
export const NIGHT11_ENDING_ID = 'la_derniere_nuit';
/** v6.0 — 20e fin « parfaite » : nuits 10 et 11 sans erreur, Fil rouge complet, choix justes. */
export const NIGHT11_PERFECT_ENDING_ID = 'aube_claire';
/** v6.3 — 21e fin secrète : les 3 indices cachés de la Deuxième écoute + choix « écouter » en nuit 11. */
export const NIGHT11_SECOND_ENDING_ID = 'seconde_ecoute';
/** v6.3 — 22e fin parfaite exigeante : indices cachés, 3 hypothèses cachées validées, nuits 10 et 11 parfaites. */
export const NIGHT11_DOUBLE_ENDING_ID = 'aube_double';
/** v6.4 — 23e fin : la garde de la nuit 13 « La relève » est terminée. */
export const NIGHT13_FINAL_ENDING_ID = 'relais_tenu';
/** v6.4 — 24e fin : le doute a été corrigé en cours de nuit 13 (déduction fausse reprise). */
export const NIGHT13_REPAIRED_ENDING_ID = 'fil_repare';

/**
 * v5.2 — 9e fin « Le standard rallume » : uniquement à l'issue de la nuit 7,
 * une fois les six appels traités et la fiche du toit examinée. La fin est
 * refusée hors nuit 7 : elle ne peut jamais se déclencher dans les nuits 1 à 6.
 */
export function night7EndingUnlocked(state: GameState): boolean {
  if (state.night !== 7) return false;
  const callsDone = ['n7_c01', 'n7_c02', 'n7_c03', 'n7_c04', 'n7_c05', 'n7_c06'].every((id) => !!state.flags[`call_done:${id}`]);
  return callsDone && !!state.flags.n7_ready && !!state.flags.n7_toit_antenne;
}

/** v5.2 — la nuit 7 se débloque après avoir vu la fin 8 (echo_zero). */
export function night7Unlocked(seenEndings: string[]): boolean {
  return seenEndings.includes('echo_zero');
}

/** v5.2 — le nom de la 9e fin, pour la galerie et les tests. */
export const NINTH_ENDING_ID = 'rekindle';

/** v5.3 — les deux fins alternatives courtes d'Inès, en 10e et 11e position. */
export const INES_ENDING_IDS = [INES_RELAIS_ENDING, INES_ECHO_ENDING] as const;
/** v5.4 — les quatre fins alternatives courtes d'Inès (10e à 13e position). */
export const INES_ALL_ENDING_IDS = [INES_RELAIS_ENDING, INES_ECHO_ENDING, INES_MANQUES_ENDING, INES_TEMOINS_ENDING] as const;
