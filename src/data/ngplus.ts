/**
 * v6.0 — NOUVELLE PARTIE + : 11 nuits (nuits 1 à 11) rejouées avec les
 * connaissances acquises, appels déjà entendus signalés, score de maîtrise
 * par nuit et classement local top 10. Stockage séparé `tlc.ngplus.v1`.
 */
import { getLocale } from '../core/i18n';
import { NUIT_BLANCHE_NIGHTS, buildNuitBlaqueQuiz } from './nuit-blanche';
import type { ListenQuestion } from './listen-line';

export const NGPLUS_STORAGE_KEY = 'tlc.ngplus.v1';
export const NGPLUS_NIGHTS_COUNT = 11;
export const NGPLUS_QUESTIONS_PER_NIGHT = 3;
export const NGPLUS_POINTS_PER_CORRECT = 100;
export const NGPLUS_NIGHT_BONUS = 100;
export const NGPLUS_TOP_MAX = 10;

export interface NgPlusNightMeta {
  night: number;
  title: { fr: string; en: string };
}

export const NGPLUS_NIGHTS: NgPlusNightMeta[] = [
  ...NUIT_BLANCHE_NIGHTS.map((n) => ({ night: n.night, title: n.title })),
  { night: 11, title: { fr: 'La dernière nuit', en: 'The Last Night' } },
];

function q(id: string, callId: string, excerptFr: string, excerptEn: string, promptFr: string, promptEn: string, subtitleFr: string, subtitleEn: string, optionsFr: string[], optionsEn: string[], correct: number, explanationFr: string, explanationEn: string): ListenQuestion {
  const en = getLocale() === 'en';
  return {
    id,
    callId,
    excerpt: en ? excerptEn : excerptFr,
    prompt: en ? promptEn : promptFr,
    subtitle: en ? subtitleEn : subtitleFr,
    options: en ? optionsEn : optionsFr,
    correct,
    explanation: en ? explanationEn : explanationFr,
  };
}

function night11Quiz(): ListenQuestion[] {
  return [
    q(
      'np_n11_1',
      'n11_c03',
      "Dernière porteuse. Vous avez entendu la voix de Nora pendant quinze ans sans le savoir. Que faites-vous de ce qui reste d'elle ?",
      'Last carrier. You heard Nora’s voice for fifteen years without knowing. What do you do with what is left of her?',
      'Que faut-il faire de la voix de Nora ?',
      'What must be done with Nora’s voice?',
      'Appel 3 — Décision : l’émetteur',
      'Call 3 — Decision: the transmitter',
      ['La garder pour soi', 'La rendre à Maëlle', 'La diffuser en boucle'],
      ['Keep it for yourself', 'Give it back to Maëlle', 'Broadcast it on a loop'],
      1,
      'Rendre la voix referme la boucle ; la garder ou la diffuser la prolonge.',
      'Giving the voice back closes the loop; keeping or broadcasting it extends it.',
    ),
    q(
      'np_n11_2',
      'n11_c06',
      'Le registre rouge est ouvert sur sa dernière page. Sept hypothèses justes, trois fausses. Que faites-vous du fil qui les tient ?',
      'The red register is open on its last page. Seven true hypotheses, three false ones. What do you do with the thread that holds them?',
      'Que faire du registre rouge ?',
      'What should be done with the red register?',
      'Appel 6 — Décision : le Fil',
      'Call 6 — Decision: the Thread',
      ['Relier les sept fils justes', 'Couper le registre', 'Effacer les noms'],
      ['Link the seven true threads', 'Cut the register', 'Erase the names'],
      0,
      'Relier les sept fils justes transforme le Fil rouge en preuve.',
      'Linking the seven true threads turns the Red Thread into evidence.',
    ),
    q(
      'np_n11_3',
      'n11_c10',
      "Dernière ligne. Le registre est ouvert sur la page blanche. Le centre attend votre décision.",
      'Last line. The register is open on the blank page. The centre waits for your decision.',
      'Quelle page écrire pour la fin parfaite ?',
      'Which page must be written for the perfect ending?',
      'Appel 10 — La dernière page',
      'Call 10 — The last page',
      ['Tourner la page', 'Tenir l’aube', 'Arracher la page'],
      ['Turn the page', 'Hold the dawn', 'Tear the page out'],
      1,
      'Tenir l’aube exige les nuits 10 et 11 sans erreur, le Fil rouge complet et les choix justes.',
      'Holding the dawn requires Nights 10 and 11 without a mistake, the complete Red Thread and the right choices.',
    ),
  ];
}

export function buildNgPlusQuiz(night: number): ListenQuestion[] {
  if (night === 11) return night11Quiz();
  if (night < 1 || night > 10) return [];
  const base = buildNuitBlaqueQuiz(night);
  return base.slice(0, NGPLUS_QUESTIONS_PER_NIGHT).map((question) => ({ ...question, id: `np_${question.id}` }));
}
