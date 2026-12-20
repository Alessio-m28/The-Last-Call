/**
 * v5.3 — Inès, deuxième personnage jouable.
 *
 * Débloquée après la fin 3 (`lastmessage`, « Le dernier message »). Les nuits
 * 1 à 6 restent les mêmes appels, mais Inès tient son carnet : une annotation
 * par nuit, prise quand le joueur lui dit ce qu'il a entendu, modifie les
 * choix disponibles et révèle deux fins alternatives courtes.
 */
import type { Choice, GameState } from './types';
import { MISSED_CLUE_IDS } from './missed';
import { getLocale } from './i18n';

export type CharacterId = 'leo' | 'ines';
/** Fin 3 de la galerie : « Le dernier message ». */
export const INES_UNLOCK_ENDING = 'lastmessage';
export const INES_NIGHT_COUNT = 6;
export const INES_RELAIS_ENDING = 'ines_relais';
export const INES_ECHO_ENDING = 'ines_echo';
export const INES_MANQUES_ENDING = 'ines_manques';
export const INES_TEMOINS_ENDING = 'ines_temoins';

export interface InesNoteDef {
  id: string;
  night: number;
  title: string;
  titleEn: string;
  prompt: string;
  promptEn: string;
  insight: string;
  insightEn: string;
  observation: string;
  observationEn: string;
}

export const INES_NOTES: InesNoteDef[] = [
  {
    id: 'n1_enfant',
    night: 1,
    title: 'L’enfant qui compte',
    titleEn: 'The counting child',
    prompt: 'Noter ce que l’appelant ne dit pas',
    promptEn: 'Write down what the caller does not say',
    insight: 'l’enfant compte les marches, pas les secondes',
    insightEn: 'the child counts the steps, not the seconds',
    observation: 'L’enfant ne demande pas de l’aide. Il vérifie que quelqu’un répond encore.',
    observationEn: 'The child is not asking for help. He checks that someone still answers.',
  },
  {
    id: 'n2_absente',
    night: 2,
    title: 'La place vide',
    titleEn: 'The empty seat',
    prompt: 'Noter ce que la voix évite',
    promptEn: 'Write down what the voice avoids',
    insight: 'la ligne 2 garde la place de quelqu’un',
    insightEn: 'line 2 keeps someone’s seat',
    observation: 'Quand une voix se tait, l’autre remplit le silence. Ce n’est pas une erreur de ligne.',
    observationEn: 'When one voice falls silent, the other fills the gap. It is not a line error.',
  },
  {
    id: 'n3_bande',
    night: 3,
    title: 'La bobine 6',
    titleEn: 'Reel 6',
    prompt: 'Noter ce que la bande écoute',
    promptEn: 'Write down what the tape listens to',
    insight: 'la bande parle de celui qui écoute',
    insightEn: 'the tape speaks about the one who listens',
    observation: 'Ce n’est pas seulement un enregistrement du passé. Quelqu’un écoute avec nous.',
    observationEn: 'It is not only a recording of the past. Someone is listening with us.',
  },
  {
    id: 'n4_incendie',
    night: 4,
    title: 'Le couloir de 2011',
    titleEn: 'The 2011 corridor',
    prompt: 'Noter par où le feu est entré',
    promptEn: 'Write down where the fire came in',
    insight: 'l’incendie a commencé derrière la porte, pas dans la cuisine',
    insightEn: 'the fire started behind the door, not in the kitchen',
    observation: 'Les murs se souviennent mieux que les rapports. La fumée a suivi un couloir précis.',
    observationEn: 'Walls remember better than reports. The smoke followed one exact corridor.',
  },
  {
    id: 'n5_place',
    night: 5,
    title: 'La chaise de veille',
    titleEn: 'The watch chair',
    prompt: 'Noter ce que la silhouette vérifie',
    promptEn: 'Write down what the figure checks',
    insight: 'la silhouette ne cherche pas un corps, elle cherche une relève',
    insightEn: 'the figure is not looking for a body, she is looking for a relief',
    observation: 'Elle ouvre les portes comme on vérifie une ronde. Elle compte les pièces, pas les morts.',
    observationEn: 'She opens doors like a night round. She counts rooms, not the dead.',
  },
  {
    id: 'n6_promesse',
    night: 6,
    title: 'La promesse du poste 04',
    titleEn: 'The desk 04 promise',
    prompt: 'Noter ce que le joueur lui promet',
    promptEn: 'Write down what the player promises her',
    insight: 'une promesse tenue se dit à deux voix',
    insightEn: 'a kept promise is spoken in two voices',
    observation: 'Si quelqu’un doit répondre, il n’a pas à répondre seul. Je reste à côté du combiné.',
    observationEn: 'If someone has to answer, they should not answer alone. I stay beside the handset.',
  },
];

export const INES_NOTE_BY_NIGHT: Record<number, InesNoteDef> = Object.fromEntries(INES_NOTES.map((n) => [n.night, n]));

export const INES_ENDING_NOTES: Record<string, string[]> = {
  [INES_RELAIS_ENDING]: ['n1_enfant', 'n3_bande', 'n5_place'],
  [INES_ECHO_ENDING]: ['n2_absente', 'n4_incendie', 'n6_promesse'],
  [INES_MANQUES_ENDING]: ['n1_enfant', 'n3_bande', 'n5_place'],
  [INES_TEMOINS_ENDING]: ['n2_absente', 'n4_incendie', 'n6_promesse'],
};

export function isInes(state: GameState | null | undefined): boolean {
  return !!state && state.character === 'ines';
}

export function inesUnlockedByEndings(seenEndings: string[]): boolean {
  return seenEndings.includes(INES_UNLOCK_ENDING);
}

export function inesNoteForNight(night: number): InesNoteDef | undefined {
  return INES_NOTE_BY_NIGHT[night];
}

/** Ajoute une annotation au carnet d'Inès (idempotent). */
export function addInesNote(state: GameState, noteId: string): boolean {
  if (!state || state.character !== 'ines') return false;
  const def = INES_NOTES.find((n) => n.id === noteId);
  if (!def) return false;
  if (!Array.isArray(state.inesNotes)) state.inesNotes = [];
  if (state.inesNotes.includes(noteId)) return false;
  state.inesNotes.push(noteId);
  state.flags[`ines_note:${noteId}`] = true;
  const line = getLocale() === 'en' ? `Inès’s notebook — ${def.titleEn}: ${def.observationEn}` : `Carnet d’Inès — ${def.title} : ${def.observation}`;
  if (!Array.isArray(state.notes)) state.notes = [];
  if (!state.notes.includes(line)) state.notes.push(line);
  return true;
}

export function hasInesNote(state: GameState | null | undefined, noteId: string): boolean {
  return !!state && Array.isArray(state.inesNotes) && state.inesNotes.includes(noteId);
}

/** Note de la nuit en cours, si elle reste à prendre. */
export function pendingInesNote(state: GameState | null | undefined): InesNoteDef | undefined {
  if (!isInes(state) || !state) return undefined;
  const def = inesNoteForNight(state.night);
  return def && !hasInesNote(state, def.id) ? def : undefined;
}

/** Choix supplémentaires apportés par une annotation d'Inès (un par nœud). */
export function inesExtraChoices(state: GameState, sourceId: string, nodeId: string): Choice[] {
  if (!isInes(state) || state.night < 1 || state.night > INES_NIGHT_COUNT) return [];
  const note = inesNoteForNight(state.night);
  if (!note || !hasInesNote(state, note.id)) return [];
  const key = `${sourceId}:${nodeId}`;
  if (state.flags[`ines_choice_used:${key}`]) return [];
  const en = getLocale() === 'en';
  return [
    {
      label: en ? `Rely on Inès’s notebook — ${note.insightEn}.` : `S’appuyer sur le carnet d’Inès — ${note.insight}.`,
      tag: 'question',
      effect: {
        flags: { [`ines_choice_used:${key}`]: true, ines_choice_followed: true },
        note: en ? `Choice guided by Inès’s notebook: ${note.insightEn}.` : `Choix éclairé par le carnet d’Inès : ${note.insight}.`,
      },
    },
  ];
}

export function inesRelaisUnlocked(state: GameState | null | undefined): boolean {
  if (!isInes(state) || !state) return false;
  return INES_ENDING_NOTES[INES_RELAIS_ENDING].every((id) => hasInesNote(state, id));
}

export function inesEchoUnlocked(state: GameState | null | undefined): boolean {
  if (!isInes(state) || !state) return false;
  return INES_ENDING_NOTES[INES_ECHO_ENDING].every((id) => hasInesNote(state, id));
}

function missedInClues(state: GameState | null | undefined, extraClues: string[] = []): number {
  if (!state) return 0;
  const all = new Set<string>([...(state.clues ?? []), ...extraClues]);
  return MISSED_CLUE_IDS.filter((id) => all.has(id)).length;
}

/** v5.4 — fin 12 : Inès + les six appels manqués + annotations 1/3/5. */
export function inesManquesUnlocked(state: GameState | null | undefined, extraClues: string[] = []): boolean {
  if (!isInes(state) || !state) return false;
  return missedInClues(state, extraClues) >= 6 && INES_ENDING_NOTES[INES_MANQUES_ENDING].every((id) => hasInesNote(state, id));
}

/** v5.4 — fin 13 : Inès + au moins trois appels manqués + annotations 2/4/6. */
export function inesTemoinsUnlocked(state: GameState | null | undefined, extraClues: string[] = []): boolean {
  if (!isInes(state) || !state) return false;
  return missedInClues(state, extraClues) >= 3 && INES_ENDING_NOTES[INES_TEMOINS_ENDING].every((id) => hasInesNote(state, id));
}

export function inesEndingsUnlocked(state: GameState | null | undefined, extraClues: string[] = []): Array<typeof INES_RELAIS_ENDING | typeof INES_ECHO_ENDING | typeof INES_MANQUES_ENDING | typeof INES_TEMOINS_ENDING> {
  const out: Array<typeof INES_RELAIS_ENDING | typeof INES_ECHO_ENDING | typeof INES_MANQUES_ENDING | typeof INES_TEMOINS_ENDING> = [];
  if (inesRelaisUnlocked(state)) out.push(INES_RELAIS_ENDING);
  if (inesEchoUnlocked(state)) out.push(INES_ECHO_ENDING);
  if (inesManquesUnlocked(state, extraClues)) out.push(INES_MANQUES_ENDING);
  if (inesTemoinsUnlocked(state, extraClues)) out.push(INES_TEMOINS_ENDING);
  return out;
}

const NIGHT_VOICE: Record<number, { fr: string; en: string }> = {
  1: { fr: 'Inès note la voix avant les mots : l’enfant vérifie qu’on est encore là.', en: 'Inès notes the voice before the words: the child checks that someone is still there.' },
  2: { fr: 'Inès entend deux souffles sur la ligne. Elle note celui qu’on ne présente pas.', en: 'Inès hears two breaths on the line. She notes the one nobody introduces.' },
  3: { fr: 'Inès écoute la bande comme une conversation, pas comme une preuve.', en: 'Inès listens to the tape as a conversation, not as evidence.' },
  4: { fr: 'Inès suit le trajet de la fumée dans le couloir. Les murs parlent plus fort que le rapport.', en: 'Inès follows the smoke through the corridor. Walls speak louder than the report.' },
  5: { fr: 'Inès regarde la chaise vide. Elle note ce que la silhouette attend vraiment.', en: 'Inès looks at the empty chair. She notes what the figure is really waiting for.' },
  6: { fr: 'Inès laisse la place à la voix de l’enfant. Elle écrit ce que vous n’osez pas dire.', en: 'Inès makes room for the child’s voice. She writes what you do not dare to say.' },
};

/** Ligne de dialogue alternative ajoutée aux appels et conversations quand on joue Inès. */
export function inesCallNote(callId: string, night: number, en = false): string {
  const base = NIGHT_VOICE[night] ?? NIGHT_VOICE[1];
  const variants = en
    ? ['She underlines the pause before the answer.', 'She writes down what the caller almost said.', 'She circles one word and does not explain why.']
    : ['Elle souligne le silence avant la réponse.', 'Elle note ce que l’appelant a failli dire.', 'Elle entoure un mot sans expliquer pourquoi.'];
  let h = 0;
  for (let i = 0; i < callId.length; i++) h = (h * 31 + callId.charCodeAt(i)) >>> 0;
  return `${en ? base.en : base.fr} ${variants[h % variants.length]}`;
}

const CLUE_ANNOTATIONS: Array<{ fr: string; en: string }> = [
  { fr: 'Ce détail ne prouve rien à lui seul : il indique surtout ce que la maison cherche à faire dire.', en: 'This detail proves nothing alone: it shows what the house is trying to make you say.' },
  { fr: 'Inès le recopie deux fois. La deuxième fois, le sens change : quelqu’un attendait une réponse.', en: 'Inès copies it twice. The second time, the meaning shifts: someone was waiting for an answer.' },
  { fr: 'Pour Inès, ce n’est pas une preuve mais une adresse : quelqu’un parle encore à quelqu’un.', en: 'For Inès this is not evidence but an address: someone is still speaking to someone.' },
  { fr: 'Elle entoure le verbe et souligne la date. Le passé n’est pas fini dans cette pièce.', en: 'She circles the verb and underlines the date. The past is not over in this room.' },
  { fr: 'Inès note que le détail revient à chaque nuit. Ce n’est pas un hasard, c’est une ronde.', en: 'Inès notes that the detail returns every night. Not chance: a night round.' },
];

/** Lecture du carnet d'Inès pour un indice : même indice, regard différent. */
export function inesClueView(clue: { id: string; title: string; text: string }, en = false): { title: string; text: string } {
  return {
    title: en ? `Inès’s reading — ${clue.title}` : `Lecture d’Inès — ${clue.title}`,
    text: `${clue.text}\n\n${en ? 'Inès’s notebook' : 'Carnet d’Inès'} : ${CLUE_ANNOTATIONS[clue.id.length % CLUE_ANNOTATIONS.length][en ? 'en' : 'fr']}`,
  };
}

/** Les deux fins alternatives courtes d'Inès (affichées dans la galerie). */
export const INES_SHORT_ENDINGS: Record<string, { id: string; title: string; titleEn: string; fire: string }> = {
  [INES_RELAIS_ENDING]: { id: INES_RELAIS_ENDING, title: 'LA VEILLEUSE', titleEn: 'THE WATCH', fire: 'ending_ines_relais' },
  [INES_ECHO_ENDING]: { id: INES_ECHO_ENDING, title: 'LA DEUXIÈME VOIX', titleEn: 'THE SECOND VOICE', fire: 'ending_ines_echo' },
  [INES_MANQUES_ENDING]: { id: INES_MANQUES_ENDING, title: 'LES APPELS MANQUÉS', titleEn: 'THE MISSED CALLS', fire: 'ending_ines_manques' },
  [INES_TEMOINS_ENDING]: { id: INES_TEMOINS_ENDING, title: 'LES TÉMOINS', titleEn: 'THE WITNESSES', fire: 'ending_ines_temoins' },
};
