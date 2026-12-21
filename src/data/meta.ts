/**
 * v5.3 — LA MAISON ENTIÈRE : compteurs publics et version.
 * Ces constantes permettent au menu principal de s'afficher sans charger les
 * gros blocs de données (appels, Dossier, épilogues, etc.).
 */
export const GAME_VERSION = '6.1.0';
export const GAME_CODENAME = "L'ÉDITION DÉFINITIVE";

export const META = {
  version: GAME_VERSION,
  calls: 74,
  callsHistorical: 52,
  missedCalls: 6,
  clues: 74,
  cluesHistorical: 54,
  endings: 20,
  endingsHistorical: 8,
  boardHypotheses: 21,
  epilogues: 8,
  achievements: 96,
  achievementsHistorical: 26,
  interludes: 8,
  interludesHistorical: 6,
  codexTotal: 169,
  codexCharacters: 26,
  codexPlaces: 25,
  codexCalls: 27,
  codexClues: 74,
  codexRecordings: 17,
  nights: 7,
  nightsClassic: 6,
} as const;
