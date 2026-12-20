/**
 * v5.8 — LIGNE D'ÉCOUTE : données du mode autonome.
 * 9 nuits × 4 handicaps. Les QCM sont dérivés des appels et indices existants :
 * - nuits 1 à 7 : identifier l'appel d'où vient l'extrait (3 propositions) ;
 * - nuits 8 et 9 : retrouver l'indice retenu de l'appel (3 titres d'indices).
 * Chaque question est construite à la demande, selon la langue active.
 */
import type { CallDef } from '../core/types';
import { getLocale, t, translateText } from '../core/i18n';
import { NIGHT1_CALLS } from './calls/night1';
import { NIGHT2_CALLS } from './calls/night2';
import { NIGHT3_CALLS } from './calls/night3';
import { NIGHT4_CALLS } from './calls/night4';
import { NIGHT5_CALLS } from './calls/night5';
import { NIGHT6_CALLS } from './calls/night6';
import { NIGHT7_CALLS } from './calls/night7';
import { NIGHT8_CALLS, NIGHT8_CLUES } from './night8';
import { NIGHT9_CALLS, NIGHT9_CLUES } from './night9';

export type ListenHandicapId = 'sans_journal' | 'sans_sous_titres' | 'horloge_reduite' | 'une_seule_chance';

export interface ListenText {
  fr: string;
  en: string;
}

export interface ListenNightMeta {
  night: number;
  title: ListenText;
  calls: number;
}

export interface ListenHandicapDef {
  id: ListenHandicapId;
  title: ListenText;
  desc: ListenText;
  /** Durée par écoute, en secondes. */
  seconds: number;
  /** Bonus de score ajouté une fois la nuit terminée. */
  bonus: number;
  achievementId: string;
}

export interface ListenQuestion {
  id: string;
  callId: string;
  excerpt: string;
  prompt: string;
  /** Sous-titre d'aide, masqué par le handicap « sans sous-titres ». */
  subtitle: string;
  options: string[];
  correct: number;
  explanation: string;
}

export const LISTEN_NORMAL_SECONDS = 20;
export const LISTEN_REDUCED_SECONDS = 10;
export const LISTEN_BASE_POINTS = 100;
export const LISTEN_TIME_POINTS_PER_SECOND = 2;
export const LISTEN_TOP_MAX = 10;

export const LISTEN_NIGHTS: ListenNightMeta[] = [
  { night: 1, title: { fr: 'Première garde', en: 'First Shift' }, calls: 6 },
  { night: 2, title: { fr: 'Correspondant inconnu', en: 'Unknown Caller' }, calls: 6 },
  { night: 3, title: { fr: 'L’enregistrement', en: 'The Recording' }, calls: 6 },
  { night: 4, title: { fr: 'L’incident', en: 'The Incident' }, calls: 6 },
  { night: 5, title: { fr: 'Il n’y a personne', en: 'Nobody Is Here' }, calls: 6 },
  { night: 6, title: { fr: 'Le dernier appel', en: 'The Last Call' }, calls: 6 },
  { night: 7, title: { fr: 'La nuit blanche', en: 'The White Night' }, calls: 6 },
  { night: 8, title: { fr: 'Le dernier opérateur', en: 'The Last Operator' }, calls: 8 },
  { night: 9, title: { fr: 'Le fil', en: 'The Thread' }, calls: 8 },
];

export const LISTEN_HANDICAPS: ListenHandicapDef[] = [
  {
    id: 'sans_journal',
    title: { fr: 'Sans journal', en: 'No notebook' },
    desc: {
      fr: 'Le carnet de suivi des écoutes précédentes est masqué : vous devez vous souvenir de votre parcours.',
      en: 'The notebook tracking previous listens is hidden: you must remember how the run went.',
    },
    seconds: LISTEN_NORMAL_SECONDS,
    bonus: 20,
    achievementId: 'sans_journal',
  },
  {
    id: 'sans_sous_titres',
    title: { fr: 'Sans sous-titres', en: 'No subtitles' },
    desc: {
      fr: 'Le sous-titre d’aide sous l’extrait est masqué : seul l’extrait et le carnet restent.',
      en: 'The helper subtitle under the excerpt is hidden: only the excerpt and notebook remain.',
    },
    seconds: LISTEN_NORMAL_SECONDS,
    bonus: 30,
    achievementId: 'sans_sous_titres',
  },
  {
    id: 'horloge_reduite',
    title: { fr: 'Horloge réduite', en: 'Reduced clock' },
    desc: {
      fr: '10 secondes par écoute au lieu de 20. Le temps restant rapporte des points.',
      en: '10 seconds per listen instead of 20. Remaining time earns points.',
    },
    seconds: LISTEN_REDUCED_SECONDS,
    bonus: 25,
    achievementId: 'horloge_reduite',
  },
  {
    id: 'une_seule_chance',
    title: { fr: 'Une seule chance par appel', en: 'One chance per call' },
    desc: {
      fr: 'Une mauvaise réponse, ou le temps écoulé, coupe la ligne : la nuit s’arrête immédiatement.',
      en: 'One wrong answer, or running out of time, cuts the line: the night stops at once.',
    },
    seconds: LISTEN_NORMAL_SECONDS,
    bonus: 50,
    achievementId: 'une_seule_chance',
  },
];

export function listenHandicap(id: ListenHandicapId): ListenHandicapDef {
  return LISTEN_HANDICAPS.find((h) => h.id === id) ?? LISTEN_HANDICAPS[0];
}

export function pickListenText(value: ListenText): string {
  return getLocale() === 'en' ? value.en : value.fr;
}

const CORE_CALLS: Record<number, CallDef[]> = {
  1: NIGHT1_CALLS,
  2: NIGHT2_CALLS,
  3: NIGHT3_CALLS,
  4: NIGHT4_CALLS,
  5: NIGHT5_CALLS,
  6: NIGHT6_CALLS,
  7: NIGHT7_CALLS,
};

const CORE_LINES: Record<number, string> = {
  1: 'FIRST SHIFT',
  2: 'UNKNOWN CALLER',
  3: 'THE RECORDING',
  4: 'THE INCIDENT',
  5: 'NOBODY IS HERE',
  6: 'THE LAST CALL',
  7: 'NIGHT 7 — THE WHITE NIGHT',
};

function truncate(text: string, max = 190): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

function corePool(night: number): CallDef[] {
  const all = CORE_CALLS[night] ?? [];
  const core = all.filter((c) => new RegExp(`^n${night}_c\\d+$`).test(c.id) && !c.optional && !c.missed && !c.bonus && !c.ambient);
  const list = core.length >= 6 ? core : all.filter((c) => !c.optional && !c.missed && !c.bonus);
  return [...list].sort((a, b) => a.id.localeCompare(b.id)).slice(0, 6);
}

function coreExcerpt(call: CallDef): string {
  for (const node of call.nodes) {
    for (const line of node.lines ?? []) {
      if (line.who === 'appelant' && line.text && line.text.trim().length >= 18) return truncate(translateText(line.text));
    }
  }
  for (const node of call.nodes) {
    for (const line of node.lines ?? []) {
      if (line.text && line.text.trim().length >= 12) return truncate(translateText(line.text));
    }
  }
  return translateText(call.briefing ?? call.from);
}

function buildCoreQuestion(night: number, pool: CallDef[], idx: number): ListenQuestion {
  const call = pool[idx];
  const names: string[] = [];
  for (const c of pool) {
    const name = translateText(c.from);
    if (!names.includes(name)) names.push(name);
  }
  const correctName = translateText(call.from);
  const others = names.filter((n) => n !== correctName);
  const decoys: string[] = [];
  for (let k = 0; k < 2 && others.length; k++) {
    const j = (idx * 2 + k + 1) % others.length;
    const pick = others[j];
    if (!decoys.includes(pick)) decoys.push(pick);
  }
  while (decoys.length < 2) decoys.push(t('Un appel de la même nuit', 'Another call from the same night'));
  const optionList = [correctName, ...decoys];
  const correct = idx % 3;
  [optionList[0], optionList[correct]] = [optionList[correct], optionList[0]];
  const label = translateText(call.label ?? '');
  const number = call.number;
  return {
    id: `ll_n${night}_${call.id}`,
    callId: call.id,
    excerpt: coreExcerpt(call),
    prompt: t('À quel appel appartient cet extrait ?', 'Which call is this excerpt from?'),
    subtitle: t(`Appel ${label || (CORE_LINES[night] ?? '')} — ${number}`, `Call ${label || (CORE_LINES[night] ?? '')} — ${number}`),
    options: optionList,
    correct,
    explanation: `${translateText(call.from)} — ${number}`,
  };
}

function nightClueTitle(night: 8 | 9, id: string): string {
  if (night === 8) {
    const def = NIGHT8_CLUES[id];
    if (!def) return id;
    return getLocale() === 'en' ? def.title.en : def.title.fr;
  }
  const def = NIGHT9_CLUES[id];
  if (!def) return id;
  return getLocale() === 'en' ? def.title.en : def.title.fr;
}

function nightClueText(night: 8 | 9, id: string): string {
  if (night === 8) {
    const def = NIGHT8_CLUES[id];
    if (!def) return '';
    return getLocale() === 'en' ? def.text.en : def.text.fr;
  }
  const def = NIGHT9_CLUES[id];
  if (!def) return '';
  return getLocale() === 'en' ? def.text.en : def.text.fr;
}

function nightExcerpt(night: 8 | 9, call: { start: string; nodes: Array<{ id: string; lines: Array<{ who: string; text: ListenText }> }> }): string {
  const en = getLocale() === 'en';
  const startNode = call.nodes.find((n) => n.id === call.start) ?? call.nodes[0];
  for (const who of ['appelant', 'standard', 'systeme', 'voix']) {
    for (const line of startNode?.lines ?? []) {
      if (line.who === who && line.text && line.text[en ? 'en' : 'fr'].trim().length >= 12) {
        return truncate(en ? line.text.en : line.text.fr);
      }
    }
  }
  for (const node of call.nodes) {
    for (const line of node.lines) {
      if (line.text && line.text[en ? 'en' : 'fr'].trim().length >= 10) return truncate(en ? line.text.en : line.text.fr);
    }
  }
  return '';
}

function buildNightQuestion(night: 8 | 9, idx: number): ListenQuestion | null {
  const calls = night === 8 ? NIGHT8_CALLS : NIGHT9_CALLS;
  const call = calls[idx];
  if (!call) return null;
  const en = getLocale() === 'en';
  const clueId = call.clues[0];
  if (!clueId) return null;
  const correctTitle = nightClueTitle(night, clueId);
  const decoys: string[] = [];
  for (let step = 1; step < calls.length && decoys.length < 2; step++) {
    const other = calls[(idx + step * 2 + 1) % calls.length];
    const otherClue = other?.clues[0];
    if (!otherClue || otherClue === clueId) continue;
    const title = nightClueTitle(night, otherClue);
    if (title !== correctTitle && !decoys.includes(title)) decoys.push(title);
  }
  while (decoys.length < 2) decoys.push(t('Aucun indice', 'No clue'));
  const options = [correctTitle, decoys[0], decoys[1]];
  const correct = idx % 3;
  [options[0], options[correct]] = [options[correct], options[0]];
  const label = pickListenText(call.label);
  const clock = 'clock' in call && typeof (call as { clock?: string }).clock === 'string' ? ` — ${(call as { clock?: string }).clock}` : '';
  return {
    id: `ll_n${night}_${call.id}`,
    callId: call.id,
    excerpt: nightExcerpt(night, call as unknown as { start: string; nodes: Array<{ id: string; lines: Array<{ who: string; text: ListenText }> }> }),
    prompt: t('Quel indice retenez-vous de cet appel ?', 'Which clue do you remember from this call?'),
    subtitle: t(`Appel : ${label} — ${call.number}${clock}`, `Call: ${label} — ${call.number}${clock}`),
    options,
    correct,
    explanation: `${correctTitle} — ${truncate(nightClueText(night, clueId), 220)}`,
  };
}

/** Construit les questions d'une nuit (6 pour les nuits 1–7, 8 pour les nuits 8–9). */
export function buildListenQuiz(night: number): ListenQuestion[] {
  if (night >= 1 && night <= 7) {
    const pool = corePool(night);
    return pool.map((_call, idx) => buildCoreQuestion(night, pool, idx));
  }
  if (night === 8 || night === 9) {
    const calls = night === 8 ? NIGHT8_CALLS : NIGHT9_CALLS;
    const out: ListenQuestion[] = [];
    for (let i = 0; i < calls.length; i++) {
      const q = buildNightQuestion(night, i);
      if (q) out.push(q);
    }
    return out;
  }
  return [];
}

/** Nombre de questions d'une nuit, sans construire les textes. */
export function listenQuestionCount(night: number): number {
  if (night >= 1 && night <= 7) return corePool(night).length;
  if (night === 8) return NIGHT8_CALLS.filter((c) => c.clues[0] && NIGHT8_CLUES[c.clues[0]]).length;
  if (night === 9) return NIGHT9_CALLS.filter((c) => c.clues[0] && NIGHT9_CLUES[c.clues[0]]).length;
  return 0;
}
