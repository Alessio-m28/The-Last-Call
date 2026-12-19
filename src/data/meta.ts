/**
 * v5.2 — PLUS RAPIDE, PLUS PROFOND : compteurs publics et version.
 * Ces constantes permettent au menu principal de s'afficher sans charger les
 * gros blocs de données (appels, Dossier, épilogues, etc.).
 */
export const GAME_VERSION = '5.2.0';
export const GAME_CODENAME = 'PLUS RAPIDE, PLUS PROFOND';

export const META = {
  version: GAME_VERSION,
  calls: 58,
  callsHistorical: 52,
  clues: 58,
  cluesHistorical: 54,
  endings: 9,
  endingsHistorical: 8,
  epilogues: 8,
  achievements: 32,
  achievementsHistorical: 26,
  interludes: 8,
  interludesHistorical: 6,
  codexTotal: 121,
  codexCharacters: 12,
  codexPlaces: 14,
  codexCalls: 22,
  codexClues: 58,
  codexRecordings: 15,
  nights: 7,
  nightsClassic: 6,
} as const;
