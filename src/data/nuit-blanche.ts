/**
 * v5.9 — MODE NUIT BLANCHE : enchaîner dix nuits avec un score global
 * et une seule vie de fiche. Questions tirées des écoutes existantes
 * (nuits 1 à 9) et de la nuit 10 « L'émetteur ».
 */
import { getLocale } from '../core/i18n';
import { NIGHT10_CALLS, NIGHT10_CLUES, type Night10Text } from './night10';
import { buildListenQuiz, type ListenQuestion } from './listen-line';

export const NUIT_BLANCHE_STORAGE_KEY = 'tlc.nuitblanche.v1';
export const NUIT_BLANCHE_NIGHTS_COUNT = 10;
export const NUIT_BLANCHE_QUESTIONS_PER_NIGHT = 3;
export const NUIT_BLANCHE_SECONDS = 20;
export const NUIT_BLANCHE_BASE_POINTS = 100;
export const NUIT_BLANCHE_TIME_POINTS_PER_SECOND = 2;
export const NUIT_BLANCHE_NIGHT_BONUS = 100;
export const NUIT_BLANCHE_TOP_MAX = 10;

export interface NuitBlaqueNightMeta {
  night: number;
  title: { fr: string; en: string };
}

export const NUIT_BLANCHE_NIGHTS: NuitBlaqueNightMeta[] = [
  { night: 1, title: { fr: 'Première garde', en: 'First Shift' } },
  { night: 2, title: { fr: 'Correspondant inconnu', en: 'Unknown Caller' } },
  { night: 3, title: { fr: 'L’enregistrement', en: 'The Recording' } },
  { night: 4, title: { fr: 'L’incident', en: 'The Incident' } },
  { night: 5, title: { fr: 'Il n’y a personne', en: 'Nobody Is Here' } },
  { night: 6, title: { fr: 'Le dernier appel', en: 'The Last Call' } },
  { night: 7, title: { fr: 'La nuit blanche', en: 'The White Night' } },
  { night: 8, title: { fr: 'Le dernier opérateur', en: 'The Last Operator' } },
  { night: 9, title: { fr: 'Le fil', en: 'The Thread' } },
  { night: 10, title: { fr: "L'émetteur", en: 'The Transmitter' } },
];

function pick(value: Night10Text): string {
  return getLocale() === 'en' ? value.en : value.fr;
}

function n10Question(id: string, callId: string, excerptFr: string, excerptEn: string, promptFr: string, promptEn: string, subtitleFr: string, subtitleEn: string, optionsFr: string[], optionsEn: string[], correct: number, explanationFr: string, explanationEn: string): ListenQuestion {
  return {
    id,
    callId,
    excerpt: getLocale() === 'en' ? excerptEn : excerptFr,
    prompt: getLocale() === 'en' ? promptEn : promptFr,
    subtitle: getLocale() === 'en' ? subtitleEn : subtitleFr,
    options: getLocale() === 'en' ? optionsEn : optionsFr,
    correct,
    explanation: getLocale() === 'en' ? explanationEn : explanationFr,
  };
}

function night10Quiz(): ListenQuestion[] {
  const c01 = NIGHT10_CALLS[0];
  const c05 = NIGHT10_CALLS[4];
  const c09 = NIGHT10_CALLS[8];
  const clue044 = NIGHT10_CLUES.n10_frequence_044;
  const clueNora = NIGHT10_CLUES.n10_nora_emission;
  const clueVerite = NIGHT10_CLUES.n10_verite_suture;
  const excerpt = (call: typeof c01): [string, string] => {
    const line = call.nodes[0]?.lines.find((l) => l.who === 'appelant' || l.who === 'standard') ?? call.nodes[0]?.lines[0];
    return [line ? line.text.fr : '', line ? line.text.en : ''];
  };
  const [e1fr, e1en] = excerpt(c01);
  const [e5fr, e5en] = excerpt(c05);
  const [e9fr, e9en] = excerpt(c09);
  return [
    n10Question(
      'nb_n10_1',
      'n10_c01',
      e1fr,
      e1en,
      'Quelle fréquence le poste 04 capte-t-il ?',
      'Which frequency does desk 04 pick up?',
      'Appel 1 — La porteuse 04,4',
      'Call 1 — The 04.4 carrier',
      ['04,4 MHz', '96,4 MHz', '08 17 00'],
      ['04.4 MHz', '96.4 MHz', '08 17 00'],
      0,
      clue044 ? pick(clue044.title) : 'La porteuse 04,4 MHz',
      clue044 ? pick(clue044.title) : 'The 04.4 MHz carrier',
    ),
    n10Question(
      'nb_n10_2',
      'n10_c05',
      e5fr,
      e5en,
      'Quelle voix tourne sur la porteuse ?',
      'Whose voice loops on the carrier?',
      'Appel 5 — L’émission de Nora',
      'Call 5 — Nora’s broadcast',
      ['Suzanne Delcourt', 'Nora Vasseur', 'Claire Delcourt'],
      ['Suzanne Delcourt', 'Nora Vasseur', 'Claire Delcourt'],
      1,
      clueNora ? pick(clueNora.title) : 'L’émission de Nora',
      clueNora ? pick(clueNora.title) : 'Nora’s broadcast',
    ),
    n10Question(
      'nb_n10_3',
      'n10_c09',
      e9fr,
      e9en,
      'Que fait le technicien de 06 h 00 de l’émetteur ?',
      'What does the 06:00 technician do with the transmitter?',
      'Appel 9 — La dernière émission',
      'Call 9 — The final broadcast',
      ['Il le coupe à six heures', 'Il le laisse allumé sur ordre de SUTURE', 'Il l’emporte au commissariat'],
      ['He cuts it at six', 'He leaves it running on SUTURE’s orders', 'He takes it to the police station'],
      1,
      clueVerite ? pick(clueVerite.title) : 'La vérité SUTURE',
      clueVerite ? pick(clueVerite.title) : 'The SUTURE truth',
    ),
  ];
}

/** Trois questions déterministes par nuit (1 à 10), soit 30 écoutes pour la Nuit blanche. */
export function buildNuitBlaqueQuiz(night: number): ListenQuestion[] {
  if (night === 10) return night10Quiz();
  if (night < 1 || night > 9) return [];
  const pool = buildListenQuiz(night);
  if (!pool.length) return [];
  const out: ListenQuestion[] = [];
  const picks = pool.length >= 5 ? [0, 2, 4] : pool.length >= 3 ? [0, 1, 2] : [0, 1, 2];
  for (const idx of picks) {
    const q = pool[idx % pool.length];
    if (q) out.push({ ...q, id: `nb_${q.id}` });
  }
  return out.slice(0, NUIT_BLANCHE_QUESTIONS_PER_NIGHT);
}

export function nuitBlaqueQuestionPoints(remainingMs: number): number {
  const sec = Math.max(0, Math.min(NUIT_BLANCHE_SECONDS, remainingMs / 1000));
  return NUIT_BLANCHE_BASE_POINTS + Math.floor(sec) * NUIT_BLANCHE_TIME_POINTS_PER_SECOND;
}

export function nuitBlaqueMaxScore(): number {
  const perQuestion = NUIT_BLANCHE_BASE_POINTS + NUIT_BLANCHE_SECONDS * NUIT_BLANCHE_TIME_POINTS_PER_SECOND;
  return (perQuestion * NUIT_BLANCHE_QUESTIONS_PER_NIGHT + NUIT_BLANCHE_NIGHT_BONUS) * NUIT_BLANCHE_NIGHTS_COUNT;
}
