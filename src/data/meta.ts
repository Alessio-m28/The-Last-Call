/**
 * v6.4 — LE PLATEAU D'ENQUÊTE : compteurs publics et version.
 * Ces constantes permettent au menu principal de s'afficher sans charger les
 * gros blocs de données (appels, Dossier, épilogues, etc.).
 */
export const GAME_VERSION = '6.4.0';
export const GAME_CODENAME = "LE PLATEAU D'ENQUÊTE";

export const META = {
  version: GAME_VERSION,
  calls: 74,
  callsHistorical: 52,
  missedCalls: 6,
  night13Calls: 6,
  clues: 83,
  cluesHistorical: 54,
  endings: 24,
  endingsHistorical: 8,
  boardHypotheses: 26,
  epilogues: 8,
  achievements: 120,
  achievementsHistorical: 26,
  interludes: 8,
  interludesHistorical: 6,
  codexTotal: 190,
  codexCharacters: 26,
  codexPlaces: 27,
  codexCalls: 29,
  codexClues: 83,
  codexRecordings: 17,
  codexSecondListen: 8,
  secondLayers: 105,
  nights: 7,
  nightsClassic: 6,
} as const;
