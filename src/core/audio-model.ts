import type { Settings } from './types';

/**
 * Pure audio model (v4.2). No WebAudio here: every table and formula below can
 * be tested in Node by `npm run validate`. The engine in audio.ts consumes it.
 */

export type RingMode = 'normal' | 'odd' | 'urgent' | 'impossible';

export interface RingPattern {
  label: string;
  freqA: number;
  freqB: number;
  pulses: number;
  dur: number;
  gap: number;
  intervalMs: number;
  gain: number;
  filter: number;
  vibrate: number[];
}

export const RING_PATTERNS: Record<RingMode, RingPattern> = {
  normal: {
    label: 'Sonnerie 911 standard',
    freqA: 440,
    freqB: 480,
    pulses: 2,
    dur: 0.34,
    gap: 0.14,
    intervalMs: 3000,
    gain: 0.045,
    filter: 560,
    vibrate: [220, 120, 220],
  },
  odd: {
    label: 'Sonnerie étrange',
    freqA: 392,
    freqB: 415,
    pulses: 1,
    dur: 0.9,
    gap: 0,
    intervalMs: 3500,
    gain: 0.038,
    filter: 440,
    vibrate: [120, 180, 120],
  },
  urgent: {
    label: 'Sonnerie urgente',
    freqA: 1050,
    freqB: 1320,
    pulses: 3,
    dur: 0.12,
    gap: 0.08,
    intervalMs: 1150,
    gain: 0.05,
    filter: 1250,
    vibrate: [60, 70, 60, 70, 160],
  },
  impossible: {
    label: 'Sonnerie impossible',
    freqA: 311,
    freqB: 466,
    pulses: 2,
    dur: 0.55,
    gap: 0.22,
    intervalMs: 2200,
    gain: 0.05,
    filter: 360,
    vibrate: [300, 80, 60, 80, 300],
  },
};

export function ringModeForTone(tone?: string): RingMode {
  if (tone === 'urgent' || tone === 'odd' || tone === 'impossible') return tone;
  return 'normal';
}

export interface NightAudioSpec {
  label: string;
  /** 50/100 Hz neon buzz. */
  neon: number;
  /** Exterior rain bed. */
  rain: number;
  /** Wind through the windows and the old ducts. */
  wind: number;
  /** Deep electrical hum of the building. */
  hum: number;
  /** Room tone level handled by `ambience_`. */
  room: number;
}

/** One distinct background per night. Night 6 is nearly silent. */
export const NIGHT_AUDIO: Record<number, NightAudioSpec> = {
  1: { label: 'Néons neufs et pluie fine', neon: 0.05, rain: 0.03, wind: 0.012, hum: 0.018, room: 0.13 },
  2: { label: 'Néons et pluie serrée', neon: 0.042, rain: 0.024, wind: 0.02, hum: 0.022, room: 0.13 },
  3: { label: 'Néons fatigués et vent', neon: 0.03, rain: 0.016, wind: 0.028, hum: 0.028, room: 0.14 },
  4: { label: 'Vent et ronflement', neon: 0.018, rain: 0.01, wind: 0.04, hum: 0.036, room: 0.15 },
  5: { label: 'Presque plus de néons, vent froid', neon: 0.008, rain: 0.004, wind: 0.05, hum: 0.042, room: 0.16 },
  6: { label: 'Silence de la nuit 6', neon: 0, rain: 0, wind: 0, hum: 0.004, room: 0.06 },
  // v6.1 — chaque nuit suivante a sa propre nappe (nuits 7 à 11).
  7: { label: 'Nuit blanche : néons glacés et vent ténu', neon: 0.012, rain: 0, wind: 0.022, hum: 0.02, room: 0.1 },
  8: { label: 'Dernière relève : pluie lourde et ronflement', neon: 0.028, rain: 0.036, wind: 0.018, hum: 0.032, room: 0.14 },
  9: { label: 'Le fil : ronflement grave et grésillement', neon: 0.01, rain: 0.012, wind: 0.03, hum: 0.048, room: 0.15 },
  10: { label: 'L’émetteur : porteuse 04,4 et souffle radio', neon: 0.006, rain: 0.008, wind: 0.036, hum: 0.056, room: 0.16 },
  11: { label: 'La dernière nuit : silence côtier et nappe d’aube', neon: 0.004, rain: 0.02, wind: 0.044, hum: 0.026, room: 0.17 },
};

export const NIGHT_AUDIO_COUNT = 11;

export function nightAudioSpec(night: number): NightAudioSpec {
  return NIGHT_AUDIO[Math.max(1, Math.min(NIGHT_AUDIO_COUNT, Math.round(night)))] ?? NIGHT_AUDIO[1];
}

export function nightLayerTotal(spec: NightAudioSpec): number {
  return spec.neon + spec.rain + spec.wind + spec.hum;
}

export type LoopName = 'menu' | 'tension';
export type LoopVoice = 'pad' | 'bass' | 'bell' | 'pulse';

export interface LoopNote {
  beat: number;
  midi: number;
  dur: number;
  gain: number;
  voice: LoopVoice;
}

export interface MusicLoop {
  name: LoopName;
  title: string;
  bpm: number;
  beats: number;
  loopSeconds: number;
  notes: LoopNote[];
}

function makeLoop(name: LoopName, title: string, bpm: number, beats: number, notes: LoopNote[]): MusicLoop {
  return { name, title, bpm, beats, loopSeconds: (beats / bpm) * 60, notes };
}

function chord(start: number, duration: number, midis: number[], gain: number, voice: LoopVoice = 'pad'): LoopNote[] {
  return midis.map((midi, i) => ({ beat: start, midi, dur: duration, gain: gain * (i === 0 ? 1 : 0.82), voice }));
}

// MENU — 32 beats at 58 bpm (33.1 s): Dm | Bb | Gm | Asus, sparse bells.
const menuNotes: LoopNote[] = [
  ...chord(0, 7.8, [50, 53, 57], 0.03),
  ...chord(8, 7.8, [46, 50, 53], 0.029),
  ...chord(16, 7.8, [43, 46, 50], 0.028),
  ...chord(24, 7.8, [45, 52, 57], 0.028),
  ...chord(0, 7.4, [38], 0.032, 'bass'),
  ...chord(8, 7.4, [34], 0.03, 'bass'),
  ...chord(16, 7.4, [31], 0.03, 'bass'),
  ...chord(24, 7.4, [33], 0.028, 'bass'),
  { beat: 2, midi: 69, dur: 3.2, gain: 0.012, voice: 'bell' },
  { beat: 6, midi: 74, dur: 3.4, gain: 0.011, voice: 'bell' },
  { beat: 10, midi: 70, dur: 3.2, gain: 0.011, voice: 'bell' },
  { beat: 14, midi: 65, dur: 3.4, gain: 0.01, voice: 'bell' },
  { beat: 18, midi: 67, dur: 3.2, gain: 0.011, voice: 'bell' },
  { beat: 22, midi: 74, dur: 3.2, gain: 0.01, voice: 'bell' },
  { beat: 26, midi: 69, dur: 3.4, gain: 0.012, voice: 'bell' },
  { beat: 30, midi: 64, dur: 3.2, gain: 0.01, voice: 'bell' },
  { beat: 0, midi: 26, dur: 2.4, gain: 0.02, voice: 'pulse' },
  { beat: 16, midi: 26, dur: 2.4, gain: 0.018, voice: 'pulse' },
];

// TENSION — 32 beats at 76 bpm (25.3 s): low dissonant clusters and a pulse.
const tensionNotes: LoopNote[] = [
  ...chord(0, 3.7, [38, 39, 45], 0.023),
  ...chord(4, 3.7, [37, 38, 44], 0.022),
  ...chord(8, 3.7, [36, 37, 43], 0.022),
  ...chord(12, 3.7, [38, 44, 45], 0.023),
  ...chord(16, 3.7, [38, 39, 45], 0.023),
  ...chord(20, 3.7, [37, 43, 44], 0.022),
  ...chord(24, 3.7, [36, 42, 43], 0.022),
  ...chord(28, 3.7, [37, 38, 44], 0.022),
  ...chord(0, 1.0, [26], 0.026, 'pulse'),
  ...chord(2, 1.0, [26], 0.022, 'pulse'),
  ...chord(4, 1.0, [27], 0.026, 'pulse'),
  ...chord(6, 1.0, [26], 0.022, 'pulse'),
  ...chord(8, 1.0, [25], 0.026, 'pulse'),
  ...chord(10, 1.0, [26], 0.022, 'pulse'),
  ...chord(12, 1.0, [27], 0.026, 'pulse'),
  ...chord(14, 1.0, [26], 0.022, 'pulse'),
  ...chord(16, 1.0, [26], 0.026, 'pulse'),
  ...chord(18, 1.0, [26], 0.022, 'pulse'),
  ...chord(20, 1.0, [27], 0.026, 'pulse'),
  ...chord(22, 1.0, [26], 0.022, 'pulse'),
  ...chord(24, 1.0, [25], 0.026, 'pulse'),
  ...chord(26, 1.0, [26], 0.022, 'pulse'),
  ...chord(28, 1.0, [27], 0.026, 'pulse'),
  ...chord(30, 1.0, [26], 0.022, 'pulse'),
  ...chord(0, 5.6, [38], 0.032, 'bass'),
  ...chord(8, 5.6, [36], 0.03, 'bass'),
  ...chord(16, 5.6, [38], 0.032, 'bass'),
  ...chord(24, 5.6, [36], 0.03, 'bass'),
  { beat: 3, midi: 75, dur: 2.4, gain: 0.009, voice: 'bell' },
  { beat: 11, midi: 73, dur: 2.6, gain: 0.009, voice: 'bell' },
  { beat: 19, midi: 70, dur: 2.4, gain: 0.009, voice: 'bell' },
  { beat: 27, midi: 69, dur: 2.6, gain: 0.01, voice: 'bell' },
];

export const MUSIC_LOOPS: Record<LoopName, MusicLoop> = {
  menu: makeLoop('menu', 'Le central attend', 58, 32, menuNotes),
  tension: makeLoop('tension', 'Quelque chose répond', 76, 32, tensionNotes),
};

export interface AudioProfile {
  reduced: boolean;
  musicVoices: number;
  ambienceLayers: number;
  randomEvents: boolean;
  reverb: boolean;
  ambienceScale: number;
}

export function audioProfile(settings: Pick<Settings, 'reducedAudio'>): AudioProfile {
  if (settings.reducedAudio) {
    return { reduced: true, musicVoices: 2, ambienceLayers: 2, randomEvents: false, reverb: false, ambienceScale: 0.78 };
  }
  return { reduced: false, musicVoices: 4, ambienceLayers: 5, randomEvents: true, reverb: true, ambienceScale: 1 };
}

export interface BusGains {
  master: number;
  music: number;
  sfx: number;
  ambience: number;
  voice: number;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

/** Linear gain per bus. A muted master silences every bus. */
export function effectiveBusGains(settings: Settings): BusGains {
  const profile = audioProfile(settings);
  const master = settings.muted ? 0 : clamp01(settings.master);
  const musicRed = profile.reduced ? 0.86 : 1;
  const sfxRed = profile.reduced ? 0.9 : 1;
  const ambRed = profile.reduced ? 0.72 : 1;
  const voiceRed = profile.reduced ? 0.85 : 1;
  return {
    master,
    music: clamp01(settings.music) * 0.6 * musicRed,
    sfx: clamp01(settings.sfx) * sfxRed,
    ambience: clamp01(settings.ambience) * ambRed,
    voice: clamp01(settings.voice) * voiceRed,
  };
}

export function isSilent(gains: BusGains): boolean {
  return gains.master <= 0 || gains.music + gains.sfx + gains.ambience + gains.voice <= 0;
}

/**
 * Heartbeat interval in ms. `tension` is 0..1, `proximity` is the pale figure
 * approaching (0 far, 1 at catch distance). Returns null when the heart is quiet.
 */
export function heartbeatInterval(tension: number, proximity = 0): number | null {
  const level = Math.max(clamp01(tension), clamp01(proximity) * 0.98);
  if (level < 0.5) return null;
  const t = clamp01((level - 0.5) / 0.5);
  return Math.round(1400 - t * 900);
}

export type StepFloor = 'carpet' | 'tile' | 'concrete' | 'wood';

export const STEP_SOUNDS: Record<StepFloor, string> = {
  carpet: 'step_carpet',
  tile: 'step_tile',
  concrete: 'step_concrete',
  wood: 'step_wood',
};

export function stepSoundFor(floor: string): string {
  return STEP_SOUNDS[floor as StepFloor] ?? 'step';
}

/** Triggers documented for the test suite and the README. */
export const SOUND_TRIGGERS = {
  nightAmbience: 'Audio.setNight(n) → néons, pluie, vent, ronflement, silence nuit 6',
  phoneRing: 'DeskScreen.startRinging → Audio.startRing(mode) selon CallDef.tone',
  phoneLine: 'Audio.startLineNoise / Audio.blip / Audio.sfx(static)',
  consoleBeep: 'Audio.consoleBeep + Audio.sfx(click, lineon, error, hold)',
  footsteps: 'WorldController.frame → Audio.sfx(step_<floor>)',
  door: 'WorldController.tryInteract → Audio.sfx(door)',
  drawer: 'DeskScreen.switchTo / openMail / openReport → Audio.sfx(drawer)',
  fearStinger: 'HorrorDirector.face / WorldController entity → Audio.sfx(stinger, scare)',
  heartbeat: 'Audio.setTension + Audio.setEntityProximity → heartbeatInterval()',
} as const;

export const PERFORMANCE_TARGETS = { desktopFps: 60, mobileFps: 30 } as const;
