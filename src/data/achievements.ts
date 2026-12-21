import type { GameState } from '../core/types';
import { knownTruths } from './truth';
import { CALLS, CLUES, DOCS, RECORDINGS } from './live';
import { ENDING_COUNT, INES_ALL_ENDING_IDS, NIGHT0_ENDING_ID, NIGHT8_ENDING_ID, NIGHT9_ENDING_ID, NIGHT10_ENDING_ID, NIGHT11_ENDING_ID, NIGHT11_PERFECT_ENDING_ID } from '../core/ending-rules';
import { loadCauchemarStore } from '../core/cauchemar';
import { loadNight0State, NIGHT0_CLUES_TOTAL, NIGHT0_CINEMATICS_TOTAL } from '../core/night0';
import { loadNight8State, NIGHT8_CLUES_TOTAL, NIGHT8_CINEMATICS_TOTAL } from '../core/night8';
import { loadNight9State, NIGHT9_CLUES_TOTAL, NIGHT9_CINEMATICS_TOTAL } from '../core/night9';
import { loadNight10State, NIGHT10_CLUES_TOTAL, NIGHT10_CINEMATICS_TOTAL } from '../core/night10';
import { loadNuitBlaqueStore } from '../core/nuit-blanche';
import { loadNight11State, NIGHT11_CLUES_TOTAL, NIGHT11_CINEMATICS_TOTAL } from '../core/night11';
import { loadNgPlusStore } from '../core/ngplus';
import { NGPLUS_NIGHTS_COUNT } from './ngplus';
import { listenHandicapCompleted } from '../core/listen-line';
import { loadOutgoingStore, OUTGOING_TOTAL } from '../core/outgoing';
import { loadArchiveStore, ARCHIVE_MIN_NOTES_FOR_ACHIEVEMENT } from '../core/call-archives';
import { hiddenEndingUnlocked } from '../core/presence';
import { AFTERWORD_ID, BONUS_CALL_ID, HIDDEN_DOC_ID } from '../core/secrets';
import { allProfilesUsed, profileGet } from '../core/profile';
import { missedPlayedCount } from '../core/missed';
import { loadBoard } from '../core/board';
import { loadLoopStore } from '../core/loop';
import { freeListenAchievementIds, loadFreeListenStore } from '../core/free-listen';
import { audioV62AchievementIds, loadAudioV62Store } from '../core/audio-v62-store';
import { loadSecondListenStore, secondListenAchievementIds } from '../core/second-listen';
import { a11yV63AchievementIds, loadA11yV63Store } from '../core/a11y-v63';
import { loadPlateauState, plateauAchievementIds } from '../core/plateau';
import { loadNight13State, night13AchievementIds } from '../core/night13';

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
    description: 'Découvrir les treize fins.',
    titleEn: 'All voices',
    descriptionEn: 'Discover all thirteen endings.',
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
        return profileGet('tlc.codex.plan.v1') === '1';
      } catch {
        return false;
      }
    },
  },

  // ── v5.3 — LA MAISON ENTIÈRE : six nouveaux succès (38 au total) ──
  {
    id: 'anomaly_first',
    title: 'Faille dans le décor',
    titleEn: 'Crack in the set',
    description: 'Repérer une anomalie pendant une nuit rejouée.',
    descriptionEn: 'Spot one anomaly during a replayed night.',
    check: (state) => (Array.isArray(state.anomaliesFound) ? state.anomaliesFound.length : 0) >= 1,
  },
  {
    id: 'anomaly_all',
    title: 'Les vingt et une failles',
    titleEn: 'Twenty-one cracks',
    description: 'Repérer les 21 anomalies : trois par nuit, des nuits 1 à 7.',
    descriptionEn: 'Spot all 21 anomalies: three per night, nights 1 to 7.',
    secret: true,
    check: (state) => {
      const local = Array.isArray(state.anomaliesFound) ? state.anomaliesFound.length : 0;
      if (local >= 21) return true;
      try {
        const raw = profileGet('tlc.anomalies.v1');
        const list = raw ? (JSON.parse(raw) as unknown) : [];
        return Array.isArray(list) && list.length >= 21;
      } catch {
        return false;
      }
    },
  },
  {
    id: 'ines_first_night',
    title: 'La voix d’Inès',
    titleEn: 'Inès’s voice',
    description: 'Terminer une nuit des nuits 1 à 6 avec Inès.',
    descriptionEn: 'Complete a night from nights 1 to 6 as Inès.',
    check: (state) => Object.keys(state.flags).some((k) => k.startsWith('ines_night_done_') && !!state.flags[k]),
  },
  {
    id: 'ines_notebook',
    title: 'Carnet d’Inès',
    titleEn: 'Inès’s notebook',
    description: 'Noter les six observations du carnet d’Inès, une par nuit.',
    descriptionEn: 'Write all six Inès notebook observations, one per night.',
    check: (state) => (Array.isArray(state.inesNotes) ? state.inesNotes.length : 0) >= 6,
  },
  {
    id: 'ines_ending',
    title: 'Une autre version',
    titleEn: 'Another version',
    description: 'Atteindre l’une des quatre fins alternatives d’Inès.',
    descriptionEn: 'Reach one of Inès’s four alternate endings.',
    secret: true,
    check: (state) =>
      !!state.flags.ending_ines_relais ||
      !!state.flags.ending_ines_echo ||
      !!state.flags.ending_ines_manques ||
      !!state.flags.ending_ines_temoins ||
      state.endings.includes('ines_relais') ||
      state.endings.includes('ines_echo') ||
      state.endings.includes('ines_manques') ||
      state.endings.includes('ines_temoins') ||
      state.flags.__ending === 'ines_relais' ||
      state.flags.__ending === 'ines_echo' ||
      state.flags.__ending === 'ines_manques' ||
      state.flags.__ending === 'ines_temoins',
  },
  {
    id: 'profiles_three',
    title: 'Trois maisons',
    titleEn: 'Three houses',
    description: 'Ouvrir une session sur chacun des trois profils de sauvegarde.',
    descriptionEn: 'Open a session on each of the three save profiles.',
    check: () => {
      try {
        return allProfilesUsed();
      } catch {
        return false;
      }
    },
  },
  // ── v5.4 — LES APPELS MANQUÉS & LE TABLEAU D'ENQUÊTE (6 succès) ──────────
  {
    id: 'missed_first',
    title: 'Décrocher l’absent',
    titleEn: 'Answer the absent',
    description: 'Écouter un appel manqué dans le Dossier.',
    descriptionEn: 'Listen to one missed call in the Dossier.',
    check: () => missedPlayedCount() >= 1,
  },
  {
    id: 'missed_three',
    title: 'Trois appels manqués',
    titleEn: 'Three missed calls',
    description: 'Écouter trois appels manqués dans le Dossier.',
    descriptionEn: 'Listen to three missed calls in the Dossier.',
    check: () => missedPlayedCount() >= 3,
  },
  {
    id: 'missed_all',
    title: 'Les appels manqués',
    titleEn: 'The missed calls',
    description: 'Écouter les six appels manqués, des nuits 1 à 6.',
    descriptionEn: 'Listen to all six missed calls, from nights 1 to 6.',
    secret: true,
    check: () => missedPlayedCount() >= 6,
  },
  {
    id: 'board_link',
    title: 'Le premier fil',
    titleEn: 'The first thread',
    description: 'Relier deux indices sur le tableau d’enquête.',
    descriptionEn: 'Link two clues on the investigation board.',
    check: () => loadBoard().links.length >= 1,
  },
  {
    id: 'board_hypothesis',
    title: 'Hypothèse confirmée',
    titleEn: 'Confirmed hypothesis',
    description: 'Valider une hypothèse sur le tableau d’enquête.',
    descriptionEn: 'Validate one hypothesis on the investigation board.',
    check: () => loadBoard().validated.length >= 1,
  },
  {
    id: 'board_stars',
    title: 'Étoiles de Bellgrave',
    titleEn: 'Stars of Bellgrave',
    description: 'Obtenir cinq étoiles sur le tableau d’enquête.',
    descriptionEn: 'Earn five stars on the investigation board.',
    check: () => loadBoard().stars >= 5,
  },
  // ── v5.5 — LA BOUCLE : 6 succès FR/EN ────────────────────────────────────
  {
    id: 'loop_first',
    title: 'Première boucle',
    titleEn: 'First loop',
    description: 'Terminer une première boucle dans La Boucle.',
    descriptionEn: 'Finish your first loop in The Loop.',
    check: () => loadLoopStore().runs >= 1,
  },
  {
    id: 'loop_five',
    title: 'Cinq appels tenus',
    titleEn: 'Five calls held',
    description: 'Tenir cinq appels dans La Boucle.',
    descriptionEn: 'Hold five calls in The Loop.',
    check: () => loadLoopStore().best >= 50,
  },
  {
    id: 'loop_ten',
    title: 'Dix appels tenus',
    titleEn: 'Ten calls held',
    description: 'Tenir dix appels dans La Boucle.',
    descriptionEn: 'Hold ten calls in The Loop.',
    check: () => loadLoopStore().best >= 100,
  },
  {
    id: 'loop_memory',
    title: 'Mémoire courte',
    titleEn: 'Short memory',
    description: 'Atteindre le palier 5 dans La Boucle.',
    descriptionEn: 'Reach tier 5 in The Loop.',
    secret: true,
    check: () => loadLoopStore().best >= 180,
  },
  {
    id: 'loop_score',
    title: 'Deux cents points',
    titleEn: 'Two hundred points',
    description: 'Marquer 200 points dans une seule boucle.',
    descriptionEn: 'Score 200 points in a single loop.',
    check: () => loadLoopStore().best >= 200,
  },
  {
    id: 'loop_echo',
    title: 'La Boucle',
    titleEn: 'The Loop',
    description: 'Débloquer la 14e fin secrète en tenant douze appels et dix indices justes.',
    descriptionEn: 'Unlock the 14th secret ending by holding twelve calls and ten correct clues.',
    secret: true,
    check: () => loadLoopStore().secretUnlocked,
  },
  // ── v5.6 — six succès liés à la nuit 0 et à la 15e fin secrète ─────────────
  {
    id: 'n0_first_call',
    title: 'La nuit d’avant',
    titleEn: 'The night before',
    description: 'Terminer la nuit 0 « Le premier appel ».',
    descriptionEn: 'Complete Night 0 “The First Call”.',
    check: () => loadNight0State().finished,
  },
  {
    id: 'n0_notebook',
    title: 'Carnet de 1974',
    titleEn: 'The 1974 notebook',
    description: 'Réunir les sept indices de la nuit 0.',
    descriptionEn: 'Gather all seven clues in Night 0.',
    check: () => loadNight0State().clues.length >= NIGHT0_CLUES_TOTAL,
  },
  {
    id: 'n0_reels',
    title: 'Les deux bandes',
    titleEn: 'Both reels',
    description: 'Voir les deux cinématiques de la nuit 0.',
    descriptionEn: 'Watch both Night 0 cutscenes.',
    check: () => loadNight0State().cinematics.length >= NIGHT0_CINEMATICS_TOTAL,
  },
  {
    id: 'n0_answer',
    title: 'Décrocher à l’aube',
    titleEn: 'Pick up at dawn',
    description: 'Donner son nom à la ligne 0 au dernier appel de la nuit 0.',
    descriptionEn: 'Give your name to line 0 on Night 0’s final call.',
    check: () => loadNight0State().choices.n0_final === 'answer',
  },
  {
    id: 'n0_ambience',
    title: 'La voix de fond',
    titleEn: 'The background voice',
    description: 'Écouter l’appel d’ambiance de la nuit 0 jusqu’au bout.',
    descriptionEn: 'Listen to Night 0’s ambience call all the way through.',
    check: () => loadNight0State().callsDone.includes('n0_amb'),
  },
  {
    id: 'n0_secret',
    title: 'La quinzième',
    titleEn: 'The fifteenth',
    description: 'Débloquer la 15e fin secrète « Le premier appel ».',
    descriptionEn: 'Unlock the 15th secret ending, “The First Call”.',
    secret: true,
    check: (_state, endings) => endings.includes(NIGHT0_ENDING_ID),
  },
  // ── v5.7 — huit succès : nuit 8 (4), appels sortants (2), archives (2) ─────
  {
    id: 'n8_operateur',
    title: 'Le dernier opérateur',
    titleEn: 'The last operator',
    description: 'Terminer la nuit 8 « Le dernier opérateur ».',
    descriptionEn: 'Complete Night 8 “The Last Operator”.',
    check: () => loadNight8State().finished,
  },
  {
    id: 'n8_notebook',
    title: 'Carnet de la dernière garde',
    titleEn: 'Last shift notebook',
    description: 'Réunir les six indices de la nuit 8.',
    descriptionEn: 'Gather all six clues in Night 8.',
    check: () => loadNight8State().clues.length >= NIGHT8_CLUES_TOTAL,
  },
  {
    id: 'n8_reels',
    title: 'Les deux bobines de la fin',
    titleEn: 'The two final reels',
    description: 'Voir les deux cinématiques de la nuit 8.',
    descriptionEn: 'Watch both Night 8 cutscenes.',
    check: () => loadNight8State().cinematics.length >= NIGHT8_CINEMATICS_TOTAL,
  },
  {
    id: 'n8_secret',
    title: 'Seizième',
    titleEn: 'The sixteenth',
    description: 'Débloquer la 16e fin secrète « Le dernier opérateur ».',
    descriptionEn: 'Unlock the 16th secret ending, “The Last Operator”.',
    secret: true,
    check: (_state, endings) => endings.includes(NIGHT8_ENDING_ID),
  },
  {
    id: 'out_first',
    title: 'Une voix de plus',
    titleEn: 'One more voice',
    description: 'Passer un premier appel sortant depuis le Dossier ou pendant une nuit.',
    descriptionEn: 'Make a first outgoing call from the Dossier or during a night.',
    check: () => loadOutgoingStore().called.length >= 1,
  },
  {
    id: 'out_all',
    title: 'Six numéros',
    titleEn: 'Six numbers',
    description: 'Contacter les six numéros sortants.',
    descriptionEn: 'Call all six outgoing numbers.',
    check: () => loadOutgoingStore().called.length >= OUTGOING_TOTAL,
  },
  {
    id: 'arc_first',
    title: 'Mémoire de service',
    titleEn: 'Service memory',
    description: 'Réécouter un appel déjà entendu dans le mode Archives.',
    descriptionEn: 'Replay a heard call in Archive mode.',
    check: () => loadArchiveStore().opened.length >= 1,
  },
  {
    id: 'arc_all',
    title: 'Trois annotations',
    titleEn: 'Three annotations',
    description: 'Enregistrer au moins trois annotations d’indices dans les Archives.',
    descriptionEn: 'Save at least three clue annotations in the Archives.',
    check: () => Object.values(loadArchiveStore().notes).filter((v) => v.trim().length > 0).length >= ARCHIVE_MIN_NOTES_FOR_ACHIEVEMENT,
  },
  // ── v5.8 — huit succès : nuit 9 (4), Ligne d'écoute (4) ────────────────────
  {
    id: 'n9_operateur',
    title: 'Le fil',
    titleEn: 'The thread',
    description: 'Terminer la nuit 9 « Le fil ».',
    descriptionEn: 'Complete Night 9 “The Thread”.',
    check: () => loadNight9State().finished,
  },
  {
    id: 'n9_notebook',
    title: 'Carnet du fil',
    titleEn: 'Thread notebook',
    description: 'Réunir les six indices de la nuit 9.',
    descriptionEn: 'Gather all six clues in Night 9.',
    check: () => loadNight9State().clues.length >= NIGHT9_CLUES_TOTAL,
  },
  {
    id: 'n9_reels',
    title: 'Les deux bobines du fil',
    titleEn: 'The two thread reels',
    description: 'Voir les deux cinématiques de la nuit 9.',
    descriptionEn: 'Watch both Night 9 cutscenes.',
    check: () => loadNight9State().cinematics.length >= NIGHT9_CINEMATICS_TOTAL,
  },
  {
    id: 'n9_secret',
    title: 'Dix-septième',
    titleEn: 'The seventeenth',
    description: 'Débloquer la 17e fin secrète « Le fil ».',
    descriptionEn: 'Unlock the 17th secret ending, “The Thread”.',
    secret: true,
    check: (_state, endings) => endings.includes(NIGHT9_ENDING_ID),
  },
  {
    id: 'sans_journal',
    title: 'Sans carnet',
    titleEn: 'No notebook',
    description: 'Terminer une nuit de la Ligne d’écoute avec le handicap « sans journal ».',
    descriptionEn: 'Complete a Listen Line night with the “no notebook” handicap.',
    check: () => listenHandicapCompleted('sans_journal'),
  },
  {
    id: 'sans_sous_titres',
    title: 'Sans filet',
    titleEn: 'No safety net',
    description: 'Terminer une nuit de la Ligne d’écoute avec le handicap « sans sous-titres ».',
    descriptionEn: 'Complete a Listen Line night with the “no subtitles” handicap.',
    check: () => listenHandicapCompleted('sans_sous_titres'),
  },
  {
    id: 'horloge_reduite',
    title: 'Dix secondes',
    titleEn: 'Ten seconds',
    description: 'Terminer une nuit de la Ligne d’écoute avec l’horloge réduite.',
    descriptionEn: 'Complete a Listen Line night with the reduced clock.',
    check: () => listenHandicapCompleted('horloge_reduite'),
  },
  {
    id: 'une_seule_chance',
    title: 'Sans rattrapage',
    titleEn: 'No second chance',
    description: 'Terminer une nuit de la Ligne d’écoute avec une seule chance par appel.',
    descriptionEn: 'Complete a Listen Line night with one chance per call.',
    check: () => listenHandicapCompleted('une_seule_chance'),
  },
  // ── v5.9 — huit succès : nuit 10 (4), Nuit blanche (4) ────────────────────
  {
    id: 'n10_emetteur',
    title: "L'émetteur",
    titleEn: 'The transmitter',
    description: "Terminer la nuit 10 « L'émetteur ».",
    descriptionEn: 'Complete Night 10 “The Transmitter”.',
    check: () => loadNight10State().finished,
  },
  {
    id: 'n10_notebook',
    title: "Carnet de l'émetteur",
    titleEn: 'Transmitter notebook',
    description: 'Réunir les huit indices de la nuit 10.',
    descriptionEn: 'Gather all eight clues in Night 10.',
    check: () => loadNight10State().clues.length >= NIGHT10_CLUES_TOTAL,
  },
  {
    id: 'n10_reels',
    title: "Les deux bobines de l'émetteur",
    titleEn: 'The two transmitter reels',
    description: 'Voir les deux cinématiques de la nuit 10.',
    descriptionEn: 'Watch both Night 10 cutscenes.',
    check: () => loadNight10State().cinematics.length >= NIGHT10_CINEMATICS_TOTAL,
  },
  {
    id: 'n10_secret',
    title: 'Dix-huitième',
    titleEn: 'The eighteenth',
    description: "Débloquer la 18e fin cachée « L'émetteur ».",
    descriptionEn: 'Unlock the 18th hidden ending, “The Transmitter”.',
    secret: true,
    check: (_state, endings) => endings.includes(NIGHT10_ENDING_ID),
  },
  {
    id: 'nb_first',
    title: 'Première nuit blanche',
    titleEn: 'First white night',
    description: 'Franchir la nuit 1 en mode Nuit blanche.',
    descriptionEn: 'Clear Night 1 in White Night mode.',
    check: () => loadNuitBlaqueStore().bestNights >= 1,
  },
  {
    id: 'nb_five',
    title: "Cinq nuits d'affilée",
    titleEn: 'Five nights in a row',
    description: 'Franchir la nuit 5 en mode Nuit blanche.',
    descriptionEn: 'Clear Night 5 in White Night mode.',
    check: () => loadNuitBlaqueStore().bestNights >= 5,
  },
  {
    id: 'nb_ten',
    title: "Jusqu'à l'aube",
    titleEn: 'Until dawn',
    description: 'Franchir les dix nuits en mode Nuit blanche, avec une seule vie de fiche.',
    descriptionEn: 'Clear all ten nights in White Night mode, with a single sheet life.',
    check: () => loadNuitBlaqueStore().bestNights >= 10,
  },
  {
    id: 'nb_3000',
    title: 'Trois mille points',
    titleEn: 'Three thousand points',
    description: 'Atteindre 3 000 points en mode Nuit blanche.',
    descriptionEn: 'Reach 3,000 points in White Night mode.',
    check: () => loadNuitBlaqueStore().bestScore >= 3000,
  },
  // ── v6.0 — huit succès : nuit 11 (4), Nouvelle partie + (4) ───────────────
  {
    id: 'n11_derniere_nuit',
    title: 'La dernière nuit',
    titleEn: 'The last night',
    description: 'Terminer la nuit 11 « La dernière nuit ».',
    descriptionEn: 'Complete Night 11 “The Last Night”.',
    check: (_state, endings) => loadNight11State().finished || endings.includes(NIGHT11_ENDING_ID),
  },
  {
    id: 'n11_notebook',
    title: 'Carnet de la dernière nuit',
    titleEn: 'Last-night notebook',
    description: 'Réunir les huit indices de la nuit 11.',
    descriptionEn: 'Gather all eight clues in Night 11.',
    check: () => loadNight11State().clues.length >= NIGHT11_CLUES_TOTAL,
  },
  {
    id: 'n11_trois_bobines',
    title: 'Les trois bobines de la dernière nuit',
    titleEn: 'The three last-night reels',
    description: 'Voir les trois cinématiques de la nuit 11.',
    descriptionEn: 'Watch all three Night 11 cutscenes.',
    check: () => loadNight11State().cinematics.length >= NIGHT11_CINEMATICS_TOTAL,
  },
  {
    id: 'n11_aube',
    title: 'Aube claire',
    titleEn: 'Clear dawn',
    description: 'Débloquer la 20e fin parfaite « Aube claire ».',
    descriptionEn: 'Unlock the 20th perfect ending, “Clear Dawn”.',
    secret: true,
    check: (_state, endings) => endings.includes(NIGHT11_PERFECT_ENDING_ID),
  },
  {
    id: 'ngplus_first',
    title: 'Connaissances acquises',
    titleEn: 'Knowledge kept',
    description: 'Terminer une nuit en Nouvelle partie +.',
    descriptionEn: 'Clear one night in New Game +.',
    check: () => loadNgPlusStore().scores.some((e) => e.nightsCleared >= 1) || loadNgPlusStore().masteryByNight['1'] !== undefined,
  },
  {
    id: 'ngplus_all',
    title: 'Les onze nuits rejouées',
    titleEn: 'All eleven nights replayed',
    description: 'Terminer les onze nuits de la Nouvelle partie + en une course.',
    descriptionEn: 'Complete all eleven New Game + nights in one run.',
    check: () => loadNgPlusStore().scores.some((e) => e.nightsCleared >= NGPLUS_NIGHTS_COUNT),
  },
  {
    id: 'ngplus_mastery',
    title: 'Maîtrise absolue',
    titleEn: 'Absolute mastery',
    description: 'Atteindre 100 % de maîtrise en Nouvelle partie +.',
    descriptionEn: 'Reach 100% mastery in New Game +.',
    check: () => loadNgPlusStore().bestMastery >= 100,
  },
  {
    id: 'ngplus_ten',
    title: 'Quatre mille points',
    titleEn: 'Four thousand points',
    description: 'Atteindre 4 000 points en Nouvelle partie +.',
    descriptionEn: 'Reach 4,000 points in New Game +.',
    check: () => loadNgPlusStore().bestScore >= 4000,
  },
  // ── v6.1 — huit succès : Cauchemar (4) et secrets liés aux fins (4) ───────
  {
    id: 'cg_first',
    title: 'Premier cauchemar',
    titleEn: 'First nightmare',
    description: 'Franchir la nuit 1 en mode Cauchemar, avec une seule vie et les indices retirés des fiches.',
    descriptionEn: 'Clear Night 1 in Nightmare mode, with one single life and clues removed from the sheets.',
    check: () => loadCauchemarStore().bestNights >= 1,
  },
  {
    id: 'cg_five',
    title: 'Cinq nuits sans répit',
    titleEn: 'Five nights without respite',
    description: 'Franchir la nuit 5 en mode Cauchemar.',
    descriptionEn: 'Clear Night 5 in Nightmare mode.',
    check: () => loadCauchemarStore().bestNights >= 5,
  },
  {
    id: 'cg_eleven',
    title: 'Onze nuits, une vie',
    titleEn: 'Eleven nights, one life',
    description: 'Franchir les onze nuits du Cauchemar en une seule course, sans aucune erreur.',
    descriptionEn: 'Clear all eleven Nightmare nights in one run, without a single mistake.',
    check: () => loadCauchemarStore().bestNights >= 11,
  },
  {
    id: 'cg_3000',
    title: 'Trois mille cauchemars',
    titleEn: 'Three thousand nightmares',
    description: 'Atteindre 3 000 points en mode Cauchemar.',
    descriptionEn: 'Reach 3,000 points in Nightmare mode.',
    check: () => loadCauchemarStore().bestScore >= 3000,
  },
  {
    id: 'secret_dix_fins',
    title: 'Dix pages du registre',
    titleEn: 'Ten pages of the register',
    description: 'Découvrir dix fins différentes dans la galerie.',
    descriptionEn: 'Discover ten different endings in the gallery.',
    secret: true,
    check: (_state, endings) => new Set(endings).size >= 10,
  },
  {
    id: 'secret_quinze_fins',
    title: 'Quinze voix',
    titleEn: 'Fifteen voices',
    description: 'Découvrir quinze fins différentes dans la galerie.',
    descriptionEn: 'Discover fifteen different endings in the gallery.',
    secret: true,
    check: (_state, endings) => new Set(endings).size >= 15,
  },
  {
    id: 'secret_fins_ines',
    title: 'Les quatre veilleuses',
    titleEn: 'The four night lights',
    description: 'Débloquer les quatre fins alternatives d’Inès.',
    descriptionEn: 'Unlock all four of Inès’s alternate endings.',
    secret: true,
    check: (_state, endings) => INES_ALL_ENDING_IDS.every((id) => endings.includes(id)),
  },
  {
    id: 'secret_couronne',
    title: 'La couronne de Bellgrave',
    titleEn: 'The Bellgrave crown',
    description: 'Réunir « Le dernier appel », « La dernière nuit » et « Aube claire ».',
    descriptionEn: 'Gather “The Last Call”, “The Last Night” and “Clear Dawn”.',
    secret: true,
    check: (_state, endings) => [NIGHT11_PERFECT_ENDING_ID, 'echo_zero', NIGHT11_ENDING_ID].every((id) => endings.includes(id)),
  },
  // ── v6.2 — huit nouveaux succès : écoute libre (3), confort audio (5) ─────
  {
    id: 'fl_first',
    title: 'Premier rappel',
    titleEn: 'First replay',
    description: 'Réécouter un premier appel en mode Écoute libre.',
    descriptionEn: 'Replay a first call in Free listen mode.',
    check: () => loadFreeListenStore().played.length >= 1,
  },
  {
    id: 'fl_night',
    title: 'Une nuit au complet',
    titleEn: 'A whole night',
    description: 'Écouter tous les appels d’une même nuit en Écoute libre.',
    descriptionEn: 'Listen to every call of one night in Free listen.',
    check: () => freeListenAchievementIds(loadFreeListenStore()).includes('fl_night'),
  },
  {
    id: 'fl_all',
    title: 'Les douze nuits en boucle',
    titleEn: 'All twelve nights on loop',
    description: 'Écouter tous les appels des 12 nuits en Écoute libre.',
    descriptionEn: 'Listen to every call of all 12 nights in Free listen.',
    check: () => freeListenAchievementIds(loadFreeListenStore()).includes('fl_all'),
  },
  {
    id: 'aud_mix',
    title: 'Table de mixage',
    titleEn: 'Mixing desk',
    description: 'Régler séparément la voix, l’ambiance et les effets sonores.',
    descriptionEn: 'Adjust voice, ambience and sound effects separately.',
    check: () => audioV62AchievementIds(loadAudioV62Store()).includes('aud_mix'),
  },
  {
    id: 'aud_mute',
    title: 'Silence radio',
    titleEn: 'Radio silence',
    description: 'Activer la sourdine générale.',
    descriptionEn: 'Turn on the master mute.',
    check: () => audioV62AchievementIds(loadAudioV62Store()).includes('aud_mute'),
  },
  {
    id: 'aud_nappes',
    title: 'Cinq chambres d’écho',
    titleEn: 'Five echo chambers',
    description: 'Entendre les nappes dédiées de cinq nuits différentes.',
    descriptionEn: 'Hear the dedicated pads of five different nights.',
    check: () => audioV62AchievementIds(loadAudioV62Store()).includes('aud_nappes'),
  },
  {
    id: 'aud_call_sfx',
    title: 'Décroché, raccroché',
    titleEn: 'Picked up, hung up',
    description: 'Entendre les six sons d’appel : décrocher, tonalité, grésillement, respiration, souffle de ligne et raccrocher.',
    descriptionEn: 'Hear all six call sounds: pickup, dial tone, crackle, breathing, line hiss and hangup.',
    check: () => audioV62AchievementIds(loadAudioV62Store()).includes('aud_call_sfx'),
  },
  {
    id: 'aud_subs',
    title: 'Ligne sous-titrée',
    titleEn: 'Subtitled line',
    description: 'Entendre un son d’appel avec les sous-titres sonores activés.',
    descriptionEn: 'Hear a call sound with sound subtitles turned on.',
    check: () => audioV62AchievementIds(loadAudioV62Store()).includes('aud_subs'),
  },
  // ── v6.3 — huit nouveaux succès : deuxième écoute (6) et accessibilité (2) ──
  {
    id: 'sl_first',
    title: 'Seconde ligne',
    titleEn: 'Second line',
    description: 'Révéler une première couche cachée en réécoutant un appel une deuxième fois.',
    descriptionEn: 'Reveal a first hidden layer by listening to a call a second time.',
    check: () => secondListenAchievementIds(loadSecondListenStore()).includes('sl_first'),
  },
  {
    id: 'sl_ten',
    title: 'Dix couches',
    titleEn: 'Ten layers',
    description: 'Révéler la couche cachée de dix appels différents.',
    descriptionEn: 'Reveal the hidden layer of ten different calls.',
    check: () => secondListenAchievementIds(loadSecondListenStore()).includes('sl_ten'),
  },
  {
    id: 'sl_night',
    title: 'La nuit en double',
    titleEn: 'A night twice over',
    description: 'Révéler toutes les couches cachées d’une même nuit.',
    descriptionEn: 'Reveal every hidden layer of a single night.',
    check: () => secondListenAchievementIds(loadSecondListenStore()).includes('sl_night'),
  },
  {
    id: 'sl_all',
    title: 'Les cent cinq couches',
    titleEn: 'All one hundred and five layers',
    description: 'Révéler les 105 couches cachées des appels des 12 nuits.',
    descriptionEn: 'Reveal all 105 hidden layers of the calls across the 12 nights.',
    check: () => secondListenAchievementIds(loadSecondListenStore()).includes('sl_all'),
  },
  {
    id: 'sl_clues',
    title: 'Ce que la ligne taisait',
    titleEn: 'What the line kept quiet',
    description: 'Découvrir les trois indices cachés de la Deuxième écoute.',
    descriptionEn: 'Discover the three hidden clues of the Second Listen.',
    check: () => secondListenAchievementIds(loadSecondListenStore()).includes('sl_clues'),
  },
  {
    id: 'sl_ending',
    title: 'La ligne a parlé deux fois',
    titleEn: 'The line spoke twice',
    description: 'Débloquer la 21e fin « La deuxième écoute » ou la 22e fin « Double aube ».',
    descriptionEn: 'Unlock the 21st ending “The Second Listen” or the 22nd ending “Double Dawn”.',
    check: () => secondListenAchievementIds(loadSecondListenStore()).includes('sl_ending'),
  },
  {
    id: 'a11y_text4',
    title: 'Quatre tailles, un seul jeu',
    titleEn: 'Four sizes, one game',
    description: 'Essayer les quatre tailles de texte : petit, normal, grand et très grand.',
    descriptionEn: 'Try all four text sizes: small, normal, large and extra large.',
    check: () => a11yV63AchievementIds(loadA11yV63Store()).includes('a11y_text4'),
  },
  {
    id: 'a11y_comfort',
    title: 'Confort visuel complet',
    titleEn: 'Full visual comfort',
    description: 'Réunir contraste élevé, police dyslexie, réduction des animations et réduction des tremblements.',
    descriptionEn: 'Combine high contrast, dyslexia font, reduced animations and reduced screen shake.',
    check: () => a11yV63AchievementIds(loadA11yV63Store()).includes('a11y_comfort'),
  },
  // ── v6.4 — huit nouveaux succès : plateau (3), doute (1), nuit 13 (4) ──────
  {
    id: 'pl_zoom',
    title: 'Liège sans frontières',
    titleEn: 'Borderless cork',
    description: 'Zoomer ou déplacer le plateau d’enquête : la vue est enregistrée dans tlc.plateau.v1.',
    descriptionEn: 'Zoom or pan the investigation board: the view is saved in tlc.plateau.v1.',
    check: () => plateauAchievementIds(loadPlateauState()).includes('pl_zoom'),
  },
  {
    id: 'pl_layout',
    title: 'Chaque fiche à sa place',
    titleEn: 'Every card in its place',
    description: 'Déplacer une fiche sur le liège et enregistrer sa disposition.',
    descriptionEn: 'Move a card on the cork board and save its layout.',
    check: () => plateauAchievementIds(loadPlateauState()).includes('pl_layout'),
  },
  {
    id: 'pl_theme',
    title: 'Cinq fils de lecture',
    titleEn: 'Five reading threads',
    description: 'Regrouper les fiches du plateau par thème.',
    descriptionEn: 'Group the board’s cards by theme.',
    check: () => plateauAchievementIds(loadPlateauState()).includes('pl_theme'),
  },
  {
    id: 'doute_corrige',
    title: 'Le fil réparé',
    titleEn: 'The repaired thread',
    description: 'Reconnaître une déduction appuyée sur un indice faux et revenir en arrière pour la corriger.',
    descriptionEn: 'Recognise a deduction supported by a false clue and step back to repair it.',
    check: () => plateauAchievementIds(loadPlateauState(), loadNight13State().doubtCorrected).includes('doute_corrige'),
  },
  {
    id: 'n13_relais',
    title: 'La relève',
    titleEn: 'The relief',
    description: 'Terminer la nuit 13 « La relève ».',
    descriptionEn: 'Complete Night 13 “The Relief”.',
    check: () => night13AchievementIds(loadNight13State()).includes('n13_relais'),
  },
  {
    id: 'n13_six',
    title: 'Six appels, une garde',
    titleEn: 'Six calls, one shift',
    description: 'Classer les six appels de la nuit 13.',
    descriptionEn: 'File all six calls of Night 13.',
    check: () => night13AchievementIds(loadNight13State()).includes('n13_six'),
  },
  {
    id: 'n13_indices',
    title: 'Le carnet de relève',
    titleEn: 'The relief notebook',
    description: 'Réunir les six indices de la nuit 13, dont deux indices fragiles.',
    descriptionEn: 'Gather all six clues of Night 13, including two fragile clues.',
    check: () => night13AchievementIds(loadNight13State()).includes('n13_indices'),
  },
  {
    id: 'n13_fin',
    title: 'Vingt-quatre pages',
    titleEn: 'Twenty-four pages',
    description: 'Débloquer la 23e fin « La relève » ou la 24e fin « Le fil réparé ».',
    descriptionEn: 'Unlock the 23rd ending “The Relief” or the 24th ending “The Repaired Thread”.',
    check: (_state, endings) => night13AchievementIds(loadNight13State(), endings).includes('n13_fin'),
  },
];
