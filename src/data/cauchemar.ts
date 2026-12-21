/**
 * v6.1 — MODE CAUCHEMAR : les 11 nuits enchaînées, une seule vie, indices
 * retirés des fiches, un handicap tiré au hasard à chaque nuit, top 10 local.
 * Questions dérivées des écoutes existantes (nuits 1 à 10) + 3 questions nuit 11.
 */
import { getLocale } from '../core/i18n';
import { NIGHT11_CALLS, NIGHT11_CLUES } from './night11';
import { buildNuitBlaqueQuiz } from './nuit-blanche';
import type { ListenQuestion } from './listen-line';

export const CAUCHEMAR_STORAGE_KEY = 'tlc.cauchemar.v1';
export const CAUCHEMAR_NIGHTS_COUNT = 11;
export const CAUCHEMAR_QUESTIONS_PER_NIGHT = 3;
export const CAUCHEMAR_SECONDS = 20;
export const CAUCHEMAR_REDUCED_SECONDS = 10;
export const CAUCHEMAR_BASE_POINTS = 100;
export const CAUCHEMAR_TIME_POINTS_PER_SECOND = 2;
export const CAUCHEMAR_NIGHT_BONUS = 100;
export const CAUCHEMAR_TOP_MAX = 10;

export type CauchemarHandicapId = 'sans_journal' | 'horloge_reduite' | 'sans_explication' | 'sans_renfort';

export interface CauchemarHandicapDef {
  id: CauchemarHandicapId;
  title: { fr: string; en: string };
  desc: { fr: string; en: string };
}

/** Quatre handicaps tirés au hasard à chaque nuit (jamais deux fois de suite le même). */
export const CAUCHEMAR_HANDICAPS: CauchemarHandicapDef[] = [
  {
    id: 'sans_journal',
    title: { fr: 'Sans journal', en: 'No notebook' },
    desc: {
      fr: 'Le suivi des nuits précédentes et l’historique des handicaps sont masqués.',
      en: 'The tracking of previous nights and the handicap history are hidden.',
    },
  },
  {
    id: 'horloge_reduite',
    title: { fr: 'Horloge réduite', en: 'Reduced clock' },
    desc: {
      fr: '10 secondes par écoute au lieu de 20 : le temps restant rapporte toujours des points.',
      en: '10 seconds per listen instead of 20: remaining time still earns points.',
    },
  },
  {
    id: 'sans_explication',
    title: { fr: 'Sans explication', en: 'No explanation' },
    desc: {
      fr: 'La correction détaillée n’est pas affichée : la ligne rend seulement son verdict.',
      en: 'The detailed explanation is not shown: the line only gives its verdict.',
    },
  },
  {
    id: 'sans_renfort',
    title: { fr: 'Sans renfort', en: 'No backup' },
    desc: {
      fr: 'La nuit franchie ne rapporte pas son bonus de 100 points.',
      en: 'Clearing the night earns no 100-point bonus.',
    },
  },
];

export const CAUCHEMAR_NIGHTS: Array<{ night: number; title: { fr: string; en: string } }> = [
  { night: 1, title: { fr: 'Première garde', en: 'First Shift' } },
  { night: 2, title: { fr: 'Correspondant inconnu', en: 'Unknown Caller' } },
  { night: 3, title: { fr: 'L’enregistrement', en: 'The Recording' } },
  { night: 4, title: { fr: 'L’incident', en: 'The Incident' } },
  { night: 5, title: { fr: 'Il n’y a personne', en: 'Nobody Is Here' } },
  { night: 6, title: { fr: 'Le dernier appel', en: 'The Last Call' } },
  { night: 7, title: { fr: 'La nuit blanche', en: 'The White Night' } },
  { night: 8, title: { fr: 'Le dernier opérateur', en: 'The Last Operator' } },
  { night: 9, title: { fr: 'Le fil', en: 'The Thread' } },
  { night: 10, title: { fr: 'L’émetteur', en: 'The Transmitter' } },
  { night: 11, title: { fr: 'La dernière nuit', en: 'The Last Night' } },
];

export function cauchemarHandicap(id: CauchemarHandicapId): CauchemarHandicapDef {
  return CAUCHEMAR_HANDICAPS.find((h) => h.id === id) ?? CAUCHEMAR_HANDICAPS[0];
}

export function pickCauchemarHandicap(previous: CauchemarHandicapId | null = null, random: () => number = Math.random): CauchemarHandicapId {
  const pool = CAUCHEMAR_HANDICAPS.map((h) => h.id).filter((id) => id !== previous);
  const r = Math.max(0, Math.min(0.999999, Number.isFinite(random()) ? random() : 0));
  return pool[Math.floor(r * pool.length)] ?? CAUCHEMAR_HANDICAPS[0].id;
}

export function cauchemarSeconds(handicap: CauchemarHandicapId): number {
  return handicap === 'horloge_reduite' ? CAUCHEMAR_REDUCED_SECONDS : CAUCHEMAR_SECONDS;
}

export function cauchemarQuestionPoints(remainingMs: number): number {
  const sec = Math.max(0, Math.min(CAUCHEMAR_SECONDS, remainingMs / 1000));
  return CAUCHEMAR_BASE_POINTS + Math.floor(sec) * CAUCHEMAR_TIME_POINTS_PER_SECOND;
}

export function cauchemarMaxScore(): number {
  const perQuestion = CAUCHEMAR_BASE_POINTS + CAUCHEMAR_SECONDS * CAUCHEMAR_TIME_POINTS_PER_SECOND;
  return (perQuestion * CAUCHEMAR_QUESTIONS_PER_NIGHT + CAUCHEMAR_NIGHT_BONUS) * CAUCHEMAR_NIGHTS_COUNT;
}

function pickText(value: { fr: string; en: string }): string {
  return getLocale() === 'en' ? value.en : value.fr;
}

function excerptOf(callIndex: number): { fr: string; en: string } {
  const call = NIGHT11_CALLS[callIndex];
  for (const node of call?.nodes ?? []) {
    for (const line of node.lines ?? []) {
      if (line.who === 'appelant' || line.who === 'standard' || line.who === 'voix') return line.text;
    }
  }
  return { fr: '', en: '' };
}

/** Trois écoutes nuit 11 : dossier de clôture, voix rendue, nom dit. */
export function night11CauchemarQuiz(): ListenQuestion[] {
  const en = getLocale() === 'en';
  const clue = (id: string): string => {
    const c = NIGHT11_CLUES[id];
    return c ? pickText(c.title) : '';
  };
  const q = (id: string, callId: string, callIndex: number, promptFr: string, promptEn: string, subFr: string, subEn: string, optionsFr: string[], optionsEn: string[], correct: number, explanationId: string): ListenQuestion => ({
    id,
    callId,
    excerpt: pickText(excerptOf(callIndex)),
    prompt: en ? promptEn : promptFr,
    subtitle: en ? subEn : subFr,
    options: en ? optionsEn : optionsFr,
    correct,
    explanation: clue(explanationId),
  });
  return [
    q('cg_n11_1', 'n11_c01', 0, 'Combien d’appels la chemise SUTURE annonce-t-elle ?', 'How many calls does the SUTURE folder schedule?', 'Nuit 11 — Le dossier de clôture', 'Night 11 — The closure file', ['Dix appels', 'Huit appels', 'Douze appels'], ['Ten calls', 'Eight calls', 'Twelve calls'], 0, 'n11_dossier_final'),
    q('cg_n11_2', 'n11_c03', 2, 'Que faut-il faire de la voix de Nora ?', 'What must be done with Nora’s voice?', 'Nuit 11 — L’émetteur', 'Night 11 — The transmitter', ['La rendre à Maëlle', 'La diffuser sur 04,4 MHz', 'La garder pour soi'], ['Give it back to Maëlle', 'Broadcast it on 04.4 MHz', 'Keep it for yourself'], 0, 'n11_voix_rendue'),
    q('cg_n11_3', 'n11_c09', 8, 'Que dire sur la dernière ligne ?', 'What must be said on the last line?', 'Nuit 11 — Le nom', 'Night 11 — The name', ['Son nom et celui de sa mère', 'Le code de SUTURE', 'Rien, raccrocher'], ['One’s name and one’s mother’s', 'The SUTURE code', 'Nothing, hang up'], 0, 'n11_nom_dit'),
  ];
}

/** Trois écoutes déterministes par nuit (1 à 11), soit 33 écoutes pour le Cauchemar. */
export function buildCauchemarQuiz(night: number): ListenQuestion[] {
  if (night === 11) return night11CauchemarQuiz();
  if (night < 1 || night > 10) return [];
  const base = buildNuitBlaqueQuiz(night);
  return base.slice(0, CAUCHEMAR_QUESTIONS_PER_NIGHT).map((q) => ({ ...q, id: `cg_${q.id}` }));
}
