/**
 * v6.2 — LE CONFORT ET LE SON : modèle audio pur.
 *
 * - Onze nappes harmoniques distinctes (une par nuit 1–11) avec accord, timbre,
 *   filtre, panoramique et variation lente (LFO) propres.
 * - Sons d'appel dédiés : décrocher, raccrocher, tonalités, grésillement,
 *   respiration, souffle de ligne. Tous ont un sous-titre FR/EN.
 * - Panoramique stéréo des voix par personnage.
 * Ce fichier est chargé avec le moteur audio différé : il n'entre pas dans le
 * premier écran.
 */
import type { Settings } from './types';

export const NIGHT_PAD_CAPTION_PREFIX = 'nappe_';

export interface NightPadSpec {
  night: number;
  label: string;
  labelEn: string;
  /** MIDI root note. */
  root: number;
  /** Semitone intervals of the chord. */
  chord: number[];
  wave: OscillatorType;
  /** Low-pass filter cutoff in Hz. */
  cutoff: number;
  /** Slow filter/amplitude variation in Hz (0.02–0.09 = very slow). */
  lfoRate: number;
  /** Relative LFO depth (0–1). */
  lfoDepth: number;
  /** Pad level on the ambience bus. */
  level: number;
  /** Slow auto-pan depth (-1..1). */
  pan: number;
}

/** Une vraie nappe par nuit : accords, timbres et mouvements tous différents. */
export const NIGHT_PADS: Record<number, NightPadSpec> = {
  1: { night: 1, label: 'Nappe des néons neufs', labelEn: 'Fresh neon pad', root: 45, chord: [0, 7, 12, 15], wave: 'triangle', cutoff: 620, lfoRate: 0.05, lfoDepth: 0.32, level: 0.03, pan: -0.2 },
  2: { night: 2, label: 'Nappe de la voix dans le mur', labelEn: 'Voice in the wall pad', root: 38, chord: [0, 3, 10, 12], wave: 'sawtooth', cutoff: 420, lfoRate: 0.04, lfoDepth: 0.4, level: 0.032, pan: 0.24 },
  3: { night: 3, label: 'Nappe des bandes de 2011', labelEn: '2011 tape pad', root: 41, chord: [0, 5, 7, 11], wave: 'triangle', cutoff: 520, lfoRate: 0.033, lfoDepth: 0.28, level: 0.033, pan: -0.12 },
  4: { night: 4, label: 'Nappe du standard saturé', labelEn: 'Overloaded switchboard pad', root: 36, chord: [0, 1, 7, 11], wave: 'sawtooth', cutoff: 360, lfoRate: 0.062, lfoDepth: 0.45, level: 0.034, pan: 0.16 },
  5: { night: 5, label: 'Nappe « ne pas raccrocher »', labelEn: '“Do not hang up” pad', root: 43, chord: [0, 2, 7, 10], wave: 'square', cutoff: 300, lfoRate: 0.046, lfoDepth: 0.36, level: 0.028, pan: -0.3 },
  6: { night: 6, label: 'Nappe du dernier appel', labelEn: 'Last call pad', root: 34, chord: [0, 7, 12], wave: 'sine', cutoff: 300, lfoRate: 0.024, lfoDepth: 0.22, level: 0.026, pan: 0.05 },
  7: { night: 7, label: 'Nappe de la nuit blanche', labelEn: 'White night pad', root: 48, chord: [0, 4, 7, 11], wave: 'triangle', cutoff: 760, lfoRate: 0.072, lfoDepth: 0.3, level: 0.034, pan: 0.3 },
  8: { night: 8, label: 'Nappe du dernier opérateur', labelEn: 'Last operator pad', root: 40, chord: [0, 3, 7, 12], wave: 'triangle', cutoff: 440, lfoRate: 0.038, lfoDepth: 0.34, level: 0.032, pan: -0.24 },
  9: { night: 9, label: 'Nappe du fil', labelEn: 'Thread pad', root: 42, chord: [0, 6, 8, 12], wave: 'sine', cutoff: 500, lfoRate: 0.052, lfoDepth: 0.26, level: 0.036, pan: 0.12 },
  10: { night: 10, label: 'Nappe de l’émetteur', labelEn: 'Transmitter pad', root: 37, chord: [0, 2, 6, 9], wave: 'sawtooth', cutoff: 400, lfoRate: 0.066, lfoDepth: 0.42, level: 0.031, pan: -0.18 },
  11: { night: 11, label: 'Nappe de la dernière nuit', labelEn: 'Final night pad', root: 44, chord: [0, 4, 7, 14], wave: 'triangle', cutoff: 560, lfoRate: 0.03, lfoDepth: 0.38, level: 0.036, pan: 0.2 },
};

export const NIGHT_PAD_COUNT = Object.keys(NIGHT_PADS).length;

export function nightPadFor(night: number): NightPadSpec {
  const n = Math.max(1, Math.min(11, Math.round(night)));
  return NIGHT_PADS[n] ?? NIGHT_PADS[1];
}

/** Fréquence en hertz d'une note MIDI. */
export function padMidi(note: number): number {
  return 440 * Math.pow(2, (note - 69) / 12);
}

/** Fréquences de la nappe d'une nuit (testable sans WebAudio). */
export function nightPadFrequencies(night: number): number[] {
  const spec = nightPadFor(night);
  return spec.chord.map((semi) => +(padMidi(spec.root + semi)).toFixed(2));
}

/** Panoramique stéréo des voix (gauche −1 … droite +1). */
export const VOICE_PAN: Record<string, number> = {
  vous: -0.18,
  appelant: 0.16,
  inconnu: 0.22,
  ines: -0.36,
  sonia: 0.34,
  kessler: -0.28,
  ilya: 0.28,
  systeme: 0,
  voix: -0.08,
  standard: 0.08,
  enfant: 0.12,
  narrateur: 0,
};

export function voicePanFor(speaker: string, seed = 0): number {
  if (speaker in VOICE_PAN) return VOICE_PAN[speaker];
  if (!speaker) return 0;
  let hash = seed;
  for (let i = 0; i < speaker.length; i++) hash = (hash * 31 + speaker.charCodeAt(i)) % 997;
  return +(((hash % 81) - 40) / 100).toFixed(2);
}

/** Sons d'appel v6.2 (tous sous-titrés FR/EN). */
export const CALL_SFX_IDS = ['pickup_call', 'hangup_call', 'dialtone', 'busytone', 'crackle', 'breath_call', 'linehiss'] as const;
export const CALL_SFX_ACHIEVEMENT_IDS = ['pickup_call', 'hangup_call', 'dialtone', 'crackle', 'breath_call', 'linehiss'] as const;

export const AUDIO_V62_CAPTIONS_FR: Record<string, string> = {
  pickup_call: 'Combiné décroché — ligne ouverte',
  hangup_call: 'Combiné raccroché sur son crochet',
  dialtone: 'Tonalité d’attente de l’appel',
  busytone: 'Tonalité occupée',
  crackle: 'Grésillement de la ligne téléphonique',
  breath_call: 'Respiration dans le combiné',
  linehiss: 'Souffle de ligne ouvert',
  room_reverb: 'Réverbération de la salle des opérateurs',
  nappe_1: 'Nappe des néons neufs — nuit 1',
  nappe_2: 'Nappe de la voix dans le mur — nuit 2',
  nappe_3: 'Nappe des bandes de 2011 — nuit 3',
  nappe_4: 'Nappe du standard saturé — nuit 4',
  nappe_5: 'Nappe « ne pas raccrocher » — nuit 5',
  nappe_6: 'Nappe du dernier appel — nuit 6',
  nappe_7: 'Nappe de la nuit blanche — nuit 7',
  nappe_8: 'Nappe du dernier opérateur — nuit 8',
  nappe_9: 'Nappe du fil — nuit 9',
  nappe_10: 'Nappe de l’émetteur — nuit 10',
  nappe_11: 'Nappe de la dernière nuit — nuit 11',
};

export const AUDIO_V62_CAPTIONS_EN: Record<string, string> = {
  pickup_call: 'Handset picked up — line open',
  hangup_call: 'Handset put back on the hook',
  dialtone: 'Call dial tone',
  busytone: 'Busy tone',
  crackle: 'Telephone line crackle',
  breath_call: 'Breathing on the handset',
  linehiss: 'Open line hiss',
  room_reverb: 'Operators’ room reverb',
  nappe_1: 'Fresh neon pad — night 1',
  nappe_2: 'Voice in the wall pad — night 2',
  nappe_3: '2011 tape pad — night 3',
  nappe_4: 'Overloaded switchboard pad — night 4',
  nappe_5: '“Do not hang up” pad — night 5',
  nappe_6: 'Last call pad — night 6',
  nappe_7: 'White night pad — night 7',
  nappe_8: 'Last operator pad — night 8',
  nappe_9: 'Thread pad — night 9',
  nappe_10: 'Transmitter pad — night 10',
  nappe_11: 'Final night pad — night 11',
};

/** Bornes du mixage v6.2 : voix, ambiance, effets séparés + sourdine. */
export interface AudioMix {
  voice: number;
  ambience: number;
  sfx: number;
  muted: boolean;
}

export function audioMixFromSettings(s: Settings): AudioMix {
  return { voice: s.voice, ambience: s.ambience, sfx: s.sfx, muted: s.muted };
}
