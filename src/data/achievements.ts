import type { GameState } from '../core/types';
import { knownTruths } from './truth';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  secret?: boolean;
  check: (state: GameState, endings: string[]) => boolean;
}

const doneCalls = (state: GameState): number =>
  Object.keys(state.flags).filter((key) => key.startsWith('call_done:')).length;

/** Local meta-progression. It never changes the story or the saves. */
export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_call',
    title: 'Premier décroché',
    description: 'Terminer votre premier appel.',
    check: (state) => doneCalls(state) >= 1,
  },
  {
    id: 'night_1',
    title: 'Première nuit',
    description: 'Terminer la nuit 1.',
    check: (state) => state.night > 1 || !!state.flags.after_night_1,
  },
  {
    id: 'night_3',
    title: 'Le milieu de la nuit',
    description: 'Atteindre la nuit 3.',
    check: (state) => state.night >= 3,
  },
  {
    id: 'night_5',
    title: 'Ligne profonde',
    description: 'Atteindre la nuit 5.',
    check: (state) => state.night >= 5,
  },
  {
    id: 'night_6',
    title: 'Dernier appel',
    description: 'Atteindre la nuit 6.',
    check: (state) => state.night >= 6,
  },
  {
    id: 'clues_10',
    title: 'Mémoire vive',
    description: 'Rassembler 10 indices.',
    check: (state) => state.clues.length >= 10,
  },
  {
    id: 'clues_20',
    title: 'Archiviste',
    description: 'Rassembler 20 indices.',
    check: (state) => state.clues.length >= 20,
  },
  {
    id: 'recordings_6',
    title: 'Bande magnétique',
    description: 'Écouter 6 enregistrements.',
    check: (state) => state.recordings.length >= 6,
  },
  {
    id: 'docs_10',
    title: 'Paperasse',
    description: 'Lire 10 documents.',
    check: (state) => state.docs.length >= 10,
  },
  {
    id: 'reports_5',
    title: 'Rapport de nuit',
    description: 'Rédiger 5 rapports.',
    check: (state) => state.reports.length >= 5,
  },
  {
    id: 'deductions_4',
    title: 'Fil rouge',
    description: 'Établir 4 recoupements dans le carnet.',
    check: (state) => Object.keys(state.flags).filter((key) => key.startsWith('deduction:')).length >= 4,
  },
  {
    id: 'prologue',
    title: '14 mars 2011',
    description: 'Vivre le prologue jusqu’au bout.',
    check: (state) => !!state.flags.prologue_done && !state.flags.prologue_skipped,
  },
  {
    id: 'signal',
    title: 'Entre deux fréquences',
    description: 'Trouver la ligne qui respire au banc d’écoute.',
    check: (state) => !!state.flags.signal_found,
  },
  {
    id: 'truth',
    title: 'Dossier complet',
    description: 'Établir les huit vérités du dossier.',
    check: (state) => knownTruths(state).length >= 8,
  },
  {
    id: 'secret',
    title: 'Le premier mot',
    description: 'Atteindre la fin secrète.',
    secret: true,
    check: (state) => !!state.flags.secret_ending,
  },
  {
    id: 'all_endings',
    title: 'Toutes les voix',
    description: 'Découvrir les cinq fins.',
    check: (_state, endings) => endings.length >= 5,
  },
];
