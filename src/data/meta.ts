/**
 * v5.3 — LA MAISON ENTIÈRE : compteurs publics et version.
 * Ces constantes permettent au menu principal de s'afficher sans charger les
 * gros blocs de données (appels, Dossier, épilogues, etc.).
 */
export const GAME_VERSION = '5.3.0';
export const GAME_CODENAME = 'LA MAISON ENTIÈRE';

export const META = {
  version: GAME_VERSION,
  calls: 58,
  callsHistorical: 52,
  clues: 58,
  cluesHistorical: 54,
  endings: 11,
  endingsHistorical: 8,
  epilogues: 8,
  achievements: 38,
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
