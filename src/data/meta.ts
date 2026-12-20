/**
 * v5.3 — LA MAISON ENTIÈRE : compteurs publics et version.
 * Ces constantes permettent au menu principal de s'afficher sans charger les
 * gros blocs de données (appels, Dossier, épilogues, etc.).
 */
export const GAME_VERSION = '5.7.0';
export const GAME_CODENAME = 'LE DERNIER OPÉRATEUR';

export const META = {
  version: GAME_VERSION,
  calls: 64,
  callsHistorical: 52,
  missedCalls: 6,
  clues: 66,
  cluesHistorical: 54,
  endings: 16,
  endingsHistorical: 8,
  boardHypotheses: 21,
  epilogues: 8,
  achievements: 64,
  achievementsHistorical: 26,
  interludes: 8,
  interludesHistorical: 6,
  codexTotal: 136,
  codexCharacters: 16,
  codexPlaces: 17,
  codexCalls: 22,
  codexClues: 66,
  codexRecordings: 15,
  nights: 7,
  nightsClassic: 6,
} as const;
