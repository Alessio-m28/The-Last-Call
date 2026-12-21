/**
 * v5.3 — LA MAISON ENTIÈRE : compteurs publics et version.
 * Ces constantes permettent au menu principal de s'afficher sans charger les
 * gros blocs de données (appels, Dossier, épilogues, etc.).
 */
export const GAME_VERSION = '6.3.0';
export const GAME_CODENAME = "LA DEUXIÈME ÉCOUTE";

export const META = {
  version: GAME_VERSION,
  calls: 74,
  callsHistorical: 52,
  missedCalls: 6,
  clues: 77,
  cluesHistorical: 54,
  endings: 22,
  endingsHistorical: 8,
  boardHypotheses: 24,
  epilogues: 8,
  achievements: 112,
  achievementsHistorical: 26,
  interludes: 8,
  interludesHistorical: 6,
  codexTotal: 180,
  codexCharacters: 26,
  codexPlaces: 25,
  codexCalls: 27,
  codexClues: 77,
  codexRecordings: 17,
  codexSecondListen: 8,
  secondLayers: 105,
  nights: 7,
  nightsClassic: 6,
} as const;
