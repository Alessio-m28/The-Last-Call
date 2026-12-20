/**
 * v5.3 — LA MAISON ENTIÈRE : compteurs publics et version.
 * Ces constantes permettent au menu principal de s'afficher sans charger les
 * gros blocs de données (appels, Dossier, épilogues, etc.).
 */
export const GAME_VERSION = '5.4.0';
export const GAME_CODENAME = 'TOUT EN ANGLAIS ET LES APPELS MANQUÉS';

export const META = {
  version: GAME_VERSION,
  calls: 64,
  callsHistorical: 52,
  missedCalls: 6,
  clues: 64,
  cluesHistorical: 54,
  endings: 14,
  endingsHistorical: 8,
  boardHypotheses: 21,
  epilogues: 8,
  achievements: 50,
  achievementsHistorical: 26,
  interludes: 8,
  interludesHistorical: 6,
  codexTotal: 127,
  codexCharacters: 12,
  codexPlaces: 14,
  codexCalls: 22,
  codexClues: 64,
  codexRecordings: 15,
  nights: 7,
  nightsClassic: 6,
} as const;
