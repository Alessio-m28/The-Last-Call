/**
 * v4.5 — REJOUER : Nouvelle partie + et variations d'écho.
 *
 * Chaque fin obtenue ouvre un écho : les six nuits, les appels et l'histoire
 * restent identiques, mais un personnage parle autrement, un appel arrive plus
 * tôt ou plus tard, un indice d'écho est ajouté au carnet et la silhouette est
 * plus rapide et plus discrète. Tout est déterministe et dérivé de la fin.
 */
import type { Beat, GameState, Line } from './types';
import type { PresencePace } from './presence';

export type ReplayEnding = 'disconnect' | 'wrongline' | 'lastmessage' | 'relay' | 'firstword' | 'taken' | 'vigil';
export type ReplayCharacter = 'ines' | 'sonia' | 'kessler' | 'ilya';
export type CallShift = 'early' | 'late';

export interface ReplayVariant {
  ending: ReplayEnding;
  /** Short label for cards and HUD. */
  title: string;
  tagline: string;
  character: ReplayCharacter;
  characterName: string;
  characterShift: string;
  /** Extra first line added to every conversation with this character. */
  echoLine: string;
  callId: string;
  callNight: number;
  callShift: CallShift;
  callLabel: string;
  callShiftText: string;
  extraClue: string;
  presenceFirstFactor: number;
  presenceGapFactor: number;
  presenceDiscreet: boolean;
  presenceText: string;
}

/**
 * Seven echoes, one per ending. Call targets were chosen so a scripted call
 * has an exploration beat just before (early) or just after (late).
 */
export const REPLAY_VARIANTS: Record<ReplayEnding, ReplayVariant> = {
  disconnect: {
    ending: 'disconnect',
    title: 'L’ÉCHO DE LA DÉCONNEXION',
    tagline: 'Inès vous attendait. Elle savait que la ligne vous ramènerait.',
    character: 'ines',
    characterName: 'Inès',
    characterShift: 'Inès vous parle comme à quelqu’un qui est déjà parti une fois.',
    echoLine: 'Tu es revenu. Je savais que tu reviendrais : la ligne 0 n’aime pas les portes fermées.',
    callId: 'n1_c02',
    callNight: 1,
    callShift: 'early',
    callLabel: 'Appel 911 — commerce (Pizzeria « Da Roma »)',
    callShiftText: 'La pizzeria appelle avant que vous n’ayez parlé à Inès.',
    extraClue: 'echo_raccroche',
    presenceFirstFactor: 0.72,
    presenceGapFactor: 0.78,
    presenceDiscreet: true,
    presenceText: 'Silhouette ×0,72 plus rapide, marqueur discret sauf dans votre pièce.',
  },
  wrongline: {
    ending: 'wrongline',
    title: 'L’ÉCHO DE LA MAUVAISE LIGNE',
    tagline: 'Kessler vous a déjà vu signer. Il teste votre signature.',
    character: 'kessler',
    characterName: 'Kessler',
    characterShift: 'Kessler est plus direct : il vous parle comme à un futur collègue.',
    echoLine: 'Vous avez déjà signé une fois. Je le vois à votre façon de tenir le stylo. Cette fois, lisez avant de signer.',
    callId: 'n2_c04',
    callNight: 2,
    callShift: 'late',
    callLabel: 'Appel 911 — 74 ans (André Palomer)',
    callShiftText: 'André Palomer appelle après votre entretien avec Sonia.',
    extraClue: 'echo_poste_bleu',
    presenceFirstFactor: 0.70,
    presenceGapFactor: 0.76,
    presenceDiscreet: true,
    presenceText: 'Silhouette ×0,70 plus rapide, marqueur discret sauf dans votre pièce.',
  },
  lastmessage: {
    ending: 'lastmessage',
    title: 'L’ÉCHO DU DERNIER MESSAGE',
    tagline: 'Ilya vous reconnaît plus tôt. Il a déjà entendu la voix de Maëlle.',
    character: 'ilya',
    characterName: 'Ilya',
    characterShift: 'Ilya vous fait confiance plus vite : il parle de Maëlle sans attendre.',
    echoLine: 'Je vous ai déjà entendu prononcer son nom. Maëlle. Vous l’avez dit comme quelqu’un qui a écouté la bande.',
    callId: 'n5_c01',
    callNight: 5,
    callShift: 'early',
    callLabel: 'Ligne interne — votre poste (auto-appel)',
    callShiftText: 'L’auto-appel du poste 04 sonne avant l’écoute de la bobine.',
    extraClue: 'echo_maelle',
    presenceFirstFactor: 0.68,
    presenceGapFactor: 0.75,
    presenceDiscreet: true,
    presenceText: 'Silhouette ×0,68 plus rapide, marqueur discret sauf dans votre pièce.',
  },
  relay: {
    ending: 'relay',
    title: 'L’ÉCHO DU RELAIS',
    tagline: 'Sonia entend déjà dans votre voix celle du local technique.',
    character: 'sonia',
    characterName: 'Sonia',
    characterShift: 'Sonia vous parle comme à l’opérateur qui est resté dans la chaise.',
    echoLine: 'Votre voix sonne déjà comme celle du local technique. Vous parlez comme quelqu’un qui est resté.',
    callId: 'n2_c01',
    callNight: 2,
    callShift: 'early',
    callLabel: 'Appel 911 — appelante (Camille Roux)',
    callShiftText: 'Camille Roux appelle avant l’écoute de la ligne 3.',
    extraClue: 'echo_standard',
    presenceFirstFactor: 0.75,
    presenceGapFactor: 0.8,
    presenceDiscreet: true,
    presenceText: 'Silhouette ×0,75 plus rapide, marqueur discret sauf dans votre pièce.',
  },
  firstword: {
    ending: 'firstword',
    title: 'L’ÉCHO DU PREMIER MOT',
    tagline: 'Inès connaît le prénom que vous cherchez. La lettre de Nora attend aux archives.',
    character: 'ines',
    characterName: 'Inès',
    characterShift: 'Inès sait pour Nora : elle vous guide vers la lettre cachée.',
    echoLine: 'Nora. C’est ce nom que vous cherchez, non ? Je l’ai entendu dans le couloir avant que vous arriviez.',
    callId: 'n6_c02',
    callNight: 6,
    callShift: 'early',
    callLabel: 'Appel 911 — collègue (Inès Ferrand)',
    callShiftText: 'Inès appelle avant que vous ne regardiez la photographie de la salle de repos.',
    extraClue: 'echo_je_suis_la',
    presenceFirstFactor: 0.66,
    presenceGapFactor: 0.72,
    presenceDiscreet: true,
    presenceText: 'Silhouette ×0,66 plus rapide, marqueur discret sauf dans votre pièce.',
  },
  taken: {
    ending: 'taken',
    title: 'L’ÉCHO DE LA SILHOUETTE',
    tagline: 'Kessler vous prévient : la dernière fois, le poste 04 était vide au matin.',
    character: 'kessler',
    characterName: 'Kessler',
    characterShift: 'Kessler est inquiet : il vous parle comme à quelqu’un qu’il a déjà perdu.',
    echoLine: 'Restez loin du local technique cette fois. La dernière fois, il n’y avait plus personne au poste 04.',
    callId: 'n6_c01',
    callNight: 6,
    callShift: 'late',
    callLabel: 'Appel 911 — superviseur (R. Kessler)',
    callShiftText: 'Kessler appelle après l’ouverture du dossier de Nora.',
    extraClue: 'echo_ronde',
    presenceFirstFactor: 0.64,
    presenceGapFactor: 0.7,
    presenceDiscreet: true,
    presenceText: 'Silhouette ×0,64 plus rapide, marqueur discret sauf dans votre pièce.',
  },
  vigil: {
    ending: 'vigil',
    title: 'L’ÉCHO DE LA RONDE',
    tagline: 'Inès a vu la buée sur le mur. Elle sait que vous avez fait la ronde.',
    character: 'ines',
    characterName: 'Inès',
    characterShift: 'Inès parle de la ronde et de Nora sans détour.',
    echoLine: 'Vous avez fait la ronde, vous aussi. J’ai vu la buée sur le mur. Vous n’avez pas eu peur.',
    callId: 'n3_c04',
    callNight: 3,
    callShift: 'late',
    callLabel: 'Appel 911 — appelante paniquée (Louise Delorme)',
    callShiftText: 'Louise Delorme appelle après votre interrogatoire de Kessler.',
    extraClue: 'echo_ronde_faite',
    presenceFirstFactor: 0.62,
    presenceGapFactor: 0.68,
    presenceDiscreet: true,
    presenceText: 'Silhouette ×0,62 plus rapide, marqueur discret sauf dans votre pièce.',
  },
};

export const REPLAY_ENDING_ORDER: ReplayEnding[] = ['disconnect', 'wrongline', 'lastmessage', 'relay', 'firstword', 'taken', 'vigil'];
export const REPLAY_VARIANT_COUNT = REPLAY_ENDING_ORDER.length;

export function replayVariantFor(id: unknown): ReplayVariant | null {
  return typeof id === 'string' && id in REPLAY_VARIANTS ? REPLAY_VARIANTS[id as ReplayEnding] : null;
}

export function replayVariantOf(state: GameState | null | undefined): ReplayVariant | null {
  return state?.replay ? replayVariantFor(state.replay.variant) : null;
}

/** Pacing passed to presenceSchedule in a New Game + run. */
export function presencePaceFor(state: GameState | null | undefined): PresencePace | undefined {
  const v = replayVariantOf(state);
  if (!v) return undefined;
  return { firstFactor: v.presenceFirstFactor, gapFactor: v.presenceGapFactor, discreet: v.presenceDiscreet };
}

/**
 * Move the variant's target call before the nearest exploration beat that
 * precedes it (early) or after the nearest exploration beat that follows it
 * (late). The beat list keeps exactly the same entries, only the call moves.
 */
export function shiftReplayBeats(beats: Beat[], variant: ReplayVariant): Beat[] {
  const out = beats.map((b) => b);
  const idx = out.findIndex((b) => b.kind === 'call' && b.id === variant.callId);
  if (idx < 0) return out;
  const call = out[idx];
  if (variant.callShift === 'early') {
    let target: Beat | null = null;
    for (let i = idx - 1; i >= 0; i--) {
      if (out[i].kind === 'explore') {
        target = out[i];
        break;
      }
    }
    if (!target) return out;
    const rest = out.filter((_, i) => i !== idx);
    const at = rest.indexOf(target);
    if (at < 0) return out;
    rest.splice(at, 0, call);
    return rest;
  }
  let target: Beat | null = null;
  for (let i = idx + 1; i < out.length; i++) {
    if (out[i].kind === 'explore') {
      target = out[i];
      break;
    }
  }
  if (!target) return out;
  const rest = out.filter((_, i) => i !== idx);
  const at = rest.indexOf(target);
  if (at < 0) return out;
  rest.splice(at + 1, 0, call);
  return rest;
}

/** Night beats for the current state (shifted in a New Game + run). */
export function replayBeatsFor(night: { night: number; beats: Beat[] }, state: GameState | null | undefined): Beat[] {
  const v = replayVariantOf(state);
  if (!v || v.callNight !== night.night) return night.beats;
  return shiftReplayBeats(night.beats, v);
}

/** Clone a conversation with the echo line added at the start of its first node. */
export function withReplayEcho<T extends { nodes: { lines: Line[] }[] }>(convo: T, variant: ReplayVariant): T {
  if (!convo.nodes.length) return convo;
  if (convo.nodes[0].lines.some((l) => l.text === variant.echoLine)) return convo;
  const nodes = convo.nodes.map((node, i) =>
    i === 0 ? { ...node, lines: [{ who: variant.character, text: variant.echoLine }, ...node.lines] } : node,
  );
  return { ...convo, nodes };
}

/** Lines shown on the New Game + chooser card. */
export function replayVariationLines(variant: ReplayVariant): string[] {
  return [
    `Personnage — ${variant.characterShift}`,
    `Appel — ${variant.callShiftText}`,
    `Indice ajouté — ${variant.extraClue}`,
    `Silhouette — ${variant.presenceText}`,
  ];
}
