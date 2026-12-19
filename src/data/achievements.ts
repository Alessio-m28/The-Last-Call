import type { GameState } from '../core/types';
import { knownTruths } from './truth';
import { CALLS, CLUES, DOCS, RECORDINGS } from './live';
import { ENDING_COUNT } from './endings';
import { hiddenEndingUnlocked } from '../core/presence';
import { AFTERWORD_ID, BONUS_CALL_ID, HIDDEN_DOC_ID } from '../core/secrets';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  /** v5.2 — traduction anglaise (interface EN). */
  titleEn?: string;
  descriptionEn?: string;
  secret?: boolean;
  check: (state: GameState, endings: string[]) => boolean;
}

const doneCalls = (state: GameState): number =>
  Object.keys(state.flags).filter((key) => key.startsWith('call_done:') && state.flags[key]).length;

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
    description: 'Découvrir les neuf fins.',
    titleEn: 'All voices',
    descriptionEn: 'Discover all nine endings.',
    check: (_state, endings) => endings.length >= ENDING_COUNT,
  },
  // ── v4.5 — REJOUER : dix nouveaux succès (26 au total) ─────────────────────
  {
    id: 'difficult_call',
    title: 'Déchiffrer l’impossible',
    description: 'Traiter jusqu’au bout un appel marqué impossible.',
    check: (state) => Object.values(CALLS).some((call) => call.tone === 'impossible' && !!state.flags[`call_done:${call.id}`]),
  },
  {
    id: 'caller_saved',
    title: 'Les secours sont en route',
    description: 'Envoyer les pompiers ou une ambulance à Yanis Kaddour, blessé dans le fossé.',
    check: (state) => !!(state.flags.yanis_pompiers || state.flags.yanis_ambulance),
  },
  {
    id: 'silhouette_understood',
    title: 'Sans la fuir',
    description: 'Comprendre la silhouette : emprise < 4, nom lu et 4 signes compris.',
    secret: true,
    check: (state) => hiddenEndingUnlocked(state) || !!state.flags.ending_vigil || state.endings.includes('vigil'),
  },
  {
    id: 'all_recordings',
    title: 'Bande originale',
    description: 'Écouter toutes les bandes magnétiques du centre.',
    check: (state) => state.recordings.length >= Object.keys(RECORDINGS).length,
  },
  {
    id: 'all_docs',
    title: 'Toute la paperasse',
    description: 'Lire tous les documents du centre, y compris celui qui n’existe pas.',
    secret: true,
    check: (state) => state.docs.length >= Object.keys(DOCS).length,
  },
  {
    id: 'all_clues',
    title: 'Carnet complet',
    description: 'Rassembler tous les indices, échos de Nouvelle partie + compris.',
    check: (state) => state.clues.length >= Object.keys(CLUES).length,
  },
  {
    id: 'replay_started',
    title: 'Deuxième écoute',
    description: 'Lancer une Nouvelle partie + après avoir obtenu une fin.',
    check: (state) => !!state.replay,
  },
  {
    id: 'hidden_call',
    title: 'La ligne oubliée',
    description: 'Répondre à l’appel qui n’existe sur aucun standard.',
    secret: true,
    check: (state) => !!state.flags[`call_done:${BONUS_CALL_ID}`],
  },
  {
    id: 'hidden_doc',
    title: 'La lettre de Nora',
    description: 'Lire le document caché qui change le sens d’Inès.',
    secret: true,
    check: (state) => state.docs.includes(HIDDEN_DOC_ID) && !!state.flags.lettre_ines_lue,
  },
  {
    id: 'afterword',
    title: 'Le dernier message',
    description: 'Écouter le message laissé après la meilleure fin.',
    secret: true,
    check: (state) => !!state.flags.afterword_read && (state.endings.includes(AFTERWORD_ID) || state.flags.__ending === AFTERWORD_ID || !!state.flags.ending_truth),
  },

  // ── v5.2 — PLUS RAPIDE, PLUS PROFOND : six nouveaux succès (32 au total) ──
  {
    id: 'night_7_done',
    title: 'La nuit blanche',
    titleEn: 'The white night',
    description: 'Terminer la nuit 7 « La nuit blanche ».',
    descriptionEn: 'Complete night 7, “The White Night”.',
    check: (state) => !!state.flags.n7_done || !!state.flags.ending_rekindle || state.endings.includes('rekindle'),
  },
  {
    id: 'ending_rekindle',
    title: 'Le standard rallume',
    titleEn: 'The switchboard wakes',
    description: 'Atteindre la 9e fin : rallumer le standard depuis le toit.',
    descriptionEn: 'Reach the 9th ending: relight the switchboard from the roof.',
    secret: true,
    check: (state) => !!state.flags.ending_rekindle || state.endings.includes('rekindle') || state.flags.__ending === 'rekindle',
  },
  {
    id: 'time_trial_first',
    title: 'Contre-la-montre',
    titleEn: 'Against the clock',
    description: 'Boucler une nuit avec le chronomètre actif.',
    descriptionEn: 'Finish a night with the stopwatch active.',
    check: (state) => !!state.flags.time_trial_done || [1, 2, 3, 4, 5, 6].some((n) => !!state.flags[`timer_recorded_${n}`]),
  },
  {
    id: 'time_streak_six',
    title: 'Six nuits d’affilée',
    titleEn: 'Six nights in a row',
    description: 'Obtenir le badge des six nuits classiques bouclées d’affilée.',
    descriptionEn: 'Earn the badge for completing the six classic nights in a row.',
    check: (state) => !!state.flags.time_badge || !!state.flags.time_streak_six,
  },
  {
    id: 'time_full_run',
    title: 'Course parfaite',
    titleEn: 'Perfect run',
    description: 'Terminer une partie complète chronométrée, de la nuit 1 à la fin.',
    descriptionEn: 'Finish one complete timed run, from night 1 to an ending.',
    check: (state) => !!state.flags.time_full_run,
  },
  {
    id: 'dossier_cartographer',
    title: 'Cartographe de Bellgrave',
    titleEn: 'Cartographer of Bellgrave',
    description: 'Ouvrir le plan interactif du Dossier Bellgrave.',
    descriptionEn: 'Open the interactive map of the Bellgrave Dossier.',
    check: (state) => {
      if (state.flags.dossier_plan) return true;
      try {
        return typeof localStorage !== 'undefined' && localStorage.getItem('tlc.codex.plan.v1') === '1';
      } catch {
        return false;
      }
    },
  },
];

