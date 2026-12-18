import type { GameState } from '../core/types';

/**
 * The truth file. It gives the player one clear question at a time, so the
 * story never depends on remembering scattered lines. Each answer only appears
 * after the player has earned it in the world.
 */
export interface TruthEntry {
  id: string;
  question: string;
  answer: string;
  /** Shown in the recap once known. */
  short: string;
  requires: (state: GameState) => boolean;
  optional?: boolean;
}

const clue = (state: GameState, id: string): boolean => state.clues.includes(id);

export const TRUTHS: TruthEntry[] = [
  {
    id: 'child',
    question: 'Pourquoi un enfant appelle-t-il le 911 ?',
    answer:
      'Le 14 mars 2011, à 23 h 41, un enfant de six ans appelle le 911 depuis la résidence des Tilleuls. L’immeuble brûle. Sa mère est restée en haut. Le centre 911 le met en attente et ne le prend jamais.',
    short: 'Un enfant a appelé pendant l’incendie de 2011. Personne n’a décroché.',
    requires: (state) => !!state.flags.prologue_done || clue(state, 'enfant_2011') || clue(state, 'enregistrement_2011'),
  },
  {
    id: 'nora',
    question: 'Qui est la femme de la photographie ?',
    answer:
      'Nora Vasseur, 34 ans, opératrice 911 du poste 04. Elle est morte dans l’explosion. Elle avait un fils de six ans, placé chez sa tante à Lyon. Ce fils, c’est Léo.',
    short: 'Nora Vasseur, opératrice 911 du poste 04, est la mère de Léo.',
    requires: (state) => clue(state, 'nora_vasseur') || clue(state, 'photo_mere') || !!state.flags.rh_nora_read,
  },
  {
    id: 'memory',
    question: 'Pourquoi Léo ne se souvient-il pas ?',
    answer:
      'Il avait six ans. Le psychologue a parlé d’une « onde de deuil sans représentation » : le souvenir est là, mais sans images. Le centre 911, lui, a gardé l’appel. La voix de l’enfant est intacte, et elle attend.',
    short: 'Léo a refoulé l’incendie. Sa voix d’enfant est restée dans la bobine 6.',
    requires: (state) => clue(state, 'enfant_2011') && (clue(state, 'nora_vasseur') || clue(state, 'photo_mere')),
    optional: true,
  },
  {
    id: 'ilya',
    question: 'Qu’est-il arrivé à Ilya Voss ?',
    answer:
      'Il a écouté la bobine 6. Il a compris que le système se servait de sa voix pour compléter les appels. Il a refusé de dire les mots. Le centre l’a laissé dans le local technique, vivant, diminué, incapable de partir.',
    short: 'Ilya a refusé de fermer la session. Le centre l’a gardé au niveau −1.',
    requires: (state) => clue(state, 'voss_disparu') || clue(state, 'lettre_ilya') || clue(state, 'ilya_voix') || !!state.flags.ilya_found,
  },
  {
    id: 'line0',
    question: 'Qu’est-ce que la ligne 0 ?',
    answer:
      'L’ancien central de Bellgrave, en service de 1974 à 1998. La bâtie n’a jamais été démontée. La ligne 0 ne passe pas par le réseau public : elle relie la console 911 à la session ouverte de 2011.',
    short: 'La ligne 0 relie le poste 04 à la session de 2011. Elle n’existe sur aucun plan.',
    requires: (state) => clue(state, 'ligne_0') || clue(state, 'souterrain') || !!state.flags.finale_open,
  },
  {
    id: 'suture',
    question: 'Pourquoi SUTURE cache-t-elle l’appel ?',
    answer:
      'Le rapport de 2012 reconnaît que le RVA-6 a différé l’appel quatorze minutes. La direction a préféré classer le dossier « pour continuité d’exploitation ». Les morts sont devenus une ligne budgétaire.',
    short: 'SUTURE savait. Elle a enterré le rapport pour garder le contrat.',
    requires: (state) => clue(state, 'preuve_suture'),
    optional: true,
  },
  {
    id: 'machine',
    question: 'Que veut la machine ?',
    answer:
      'Elle ne copie pas les voix. Elle se cale sur une perte et attend la phrase qui manque. Pour l’appel de 2011, il manque une phrase d’enfant : « Je suis là. Tu peux raccrocher. » Seul le demandeur peut la dire.',
    short: 'La machine attend une phrase d’enfant pour fermer la session.',
    requires: (state) => clue(state, 'anchor') || clue(state, 'techniques') || clue(state, 'derniere_parole'),
    optional: true,
  },
  {
    id: 'choice',
    question: 'Que reste-t-il à faire ?',
    answer:
      'Descendre au local technique. La ligne 0 est ouverte. Il faut choisir : fuir, obéir, libérer Ilya, prendre sa place, ou dire la phrase que l’enfant n’a jamais dite.',
    short: 'La ligne 0 attend une décision. Il n’y aura pas de seconde prise.',
    requires: (state) => !!state.flags.finale_open || state.night >= 6 || !!state.flags.finale_ready,
  },
];

export function knownTruths(state: GameState): TruthEntry[] {
  return TRUTHS.filter((entry) => {
    try {
      return entry.requires(state);
    } catch {
      return false;
    }
  });
}

export function truthProgress(state: GameState): { found: number; total: number } {
  return { found: knownTruths(state).length, total: TRUTHS.length };
}

export function nextTruth(state: GameState): TruthEntry | undefined {
  return TRUTHS.find((entry) => {
    try {
      return !entry.requires(state);
    } catch {
      return false;
    }
  });
}

/** Short recap lines for the night cards and the main-menu story screen. */
export function knownShorts(state: GameState, max = 3): string[] {
  return knownTruths(state)
    .filter((entry) => !entry.optional)
    .slice(-max)
    .map((entry) => entry.short);
}
