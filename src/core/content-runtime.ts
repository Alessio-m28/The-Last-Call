/**
 * v5.4 — localisation anglaise de tout le contenu (appels, indices, fins,
 * archives, Dossier, cinématiques, dialogues, etc.). Ce module est importé
 * dynamiquement uniquement quand l'anglais est actif : le pack et les données
 * ne pèsent jamais sur le premier écran français.
 */
import { ensureContentDictionary, localizeObject, type Locale } from './i18n';
import { NIGHT1_CALLS as N1 } from '../data/calls/night1';
import { NIGHT2_CALLS as N2 } from '../data/calls/night2';
import { NIGHT3_CALLS as N3 } from '../data/calls/night3';
import { NIGHT4_CALLS as N4 } from '../data/calls/night4';
import { NIGHT5_CALLS as N5 } from '../data/calls/night5';
import { NIGHT6_CALLS as N6 } from '../data/calls/night6';
import { NIGHT7_CALLS as N7 } from '../data/calls/night7';
import { EXTRA_CALLS } from '../data/calls/extra';
import { SECRET_CALLS } from '../data/calls/secrets';
import { OPTIONAL_CALLS } from '../data/calls/optional';
import { MISSED_CALLS } from '../data/calls/missed';
import { CLUES } from '../data/clues';
import { DEDUCTIONS } from '../data/deductions';
import { ENDINGS } from '../data/endings';
import { INTERLUDES, INTERLUDE_ORDER } from '../data/interludes';
import { RECORDINGS, DOCS, MAILS, MONITOR_LINES, COMPARE_PAIRS } from '../data/archives';
import { ACHIEVEMENTS } from '../data/achievements';
import { CODEX_CHARACTERS, CODEX_PLACES, CODEX_CALLS } from '../data/codex';
import { NIGHTS } from '../data/nights';
import { CINEMATICS } from '../data/cinematics';
import { NIGHT7_CINEMATICS } from '../data/cinematics7';
import { CONVOS } from '../data/convos';
import { BASE as INSPECT } from '../data/inspect';
import { TRUTHS } from '../data/truth';
import { POSTLUDES } from '../data/postludes';
import { CHARACTERS, NIGHT_TITLES, NIGHT_DATES } from '../data/characters';
import { ROOMS } from '../world/rooms';
import { EN } from './i18n';
import { setLocale } from './i18n';

let lastApplied: Locale | null = null;

function targets(): unknown[] {
  return [
    N1, N2, N3, N4, N5, N6, N7, EXTRA_CALLS, SECRET_CALLS, OPTIONAL_CALLS, MISSED_CALLS,
    CLUES, DEDUCTIONS, ENDINGS, INTERLUDES, INTERLUDE_ORDER, RECORDINGS, DOCS, MAILS, MONITOR_LINES, COMPARE_PAIRS,
    ACHIEVEMENTS, CODEX_CHARACTERS, CODEX_PLACES, CODEX_CALLS, NIGHTS, CINEMATICS, NIGHT7_CINEMATICS, CONVOS,
    INSPECT, TRUTHS, POSTLUDES, CHARACTERS, NIGHT_TITLES, NIGHT_DATES, ROOMS,
  ];
}

/** Localise tout le contenu déjà chargé (ou le restaure en français). */
export async function applyContentLocale(locale: Locale): Promise<void> {
  setLocale(locale);
  if (locale === 'en') await ensureContentDictionary();
  if (locale === 'fr' && lastApplied !== 'en') {
    lastApplied = 'fr';
    return;
  }
  for (const target of targets()) localizeObject(target);
  lastApplied = locale;
}

export function contentLocaleApplied(): Locale | null {
  return lastApplied;
}

/** Nombre de clés du pack de contenu (pour les validations). */
export function contentPackSize(): number {
  return Object.keys(EN).length;
}
