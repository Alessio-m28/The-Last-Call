/**
 * v4.3 — LE MONDE VIVANT : vie ambiante déterministe par nuit.
 *
 * Le planning de chaque nuit est entièrement calculé à partir du numéro de
 * nuit (aucun Math.random) : une même nuit rejoue les mêmes événements aux
 * mêmes instants de jeu. La fréquence est bornée (3 à 5 événements, jamais
 * deux à moins de 48 s d'intervalle) pour ne pas saturer le joueur.
 */
import type { Settings } from './types';

export type AmbientKind = 'door' | 'postit' | 'light' | 'phone';

export interface AmbientCue {
  /** Index in the unfiltered night sequence (stable for save flags). */
  index: number;
  kind: AmbientKind;
  /** Seconds of play in the current night. */
  atSeconds: number;
  label: string;
  text: string;
  /** Existing Audio.sfx() name (v4.2 sound bank). */
  sfx: string;
  /** Stress added when the cue fires (0..100 scale). */
  stress: number;
}

export interface AmbientOptions {
  /** Once the post-it has already appeared in an earlier night, it stays out. */
  postitSeen?: boolean;
}

export const AMBIENT_MIN_GAP = 48;
export const AMBIENT_FIRST_MIN = 34;
export const AMBIENT_FIRST_MAX = 48;
export const AMBIENT_MAX_PER_NIGHT = 5;

/** Fixed order per night: guarantees every night has a door, a light and a phone ring. */
export const AMBIENT_SEQUENCES: Record<number, AmbientKind[]> = {
  1: ['door', 'postit', 'light', 'phone'],
  2: ['light', 'door', 'phone', 'postit', 'door'],
  3: ['postit', 'phone', 'door', 'light'],
  4: ['door', 'light', 'phone', 'postit'],
  5: ['phone', 'door', 'light', 'door', 'postit'],
  6: ['light', 'postit', 'door', 'phone', 'light'],
};

const COPY: Record<AmbientKind, { label: string; text: string; sfx: string; stress: number }> = {
  door: {
    label: 'Une porte claque',
    text: 'Une porte claque quelque part dans le bâtiment. Le bruit met une seconde de trop à arriver jusqu’à vous.',
    sfx: 'door',
    stress: 3,
  },
  postit: {
    label: 'Un post-it apparaît',
    text: 'Un post-it est apparu sur le poste 04. Vous ne l’avez pas collé. Le papier est encore tiède.',
    sfx: 'paper',
    stress: 2,
  },
  light: {
    label: 'Une pièce s’allume seule',
    text: 'Le néon d’une pièce voisine s’allume seul. Personne n’entre. Il grésille, puis s’éteint.',
    sfx: 'switch',
    stress: 3,
  },
  phone: {
    label: 'Le téléphone interne sonne pour rien',
    text: 'Le téléphone interne sonne dans le bureau. Trois coups. Personne ne décroche. La ligne retombe.',
    sfx: 'ringback',
    stress: 4,
  },
};

/** Reduced audio mode (v4.2) disables random ambient events, as promised in the menu. */
export function ambientEnabled(settings: Pick<Settings, 'reducedAudio'>): boolean {
  return !settings.reducedAudio;
}

function rng(seed: number): () => number {
  let s = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function ambientSequence(night: number): AmbientKind[] {
  const n = Math.min(6, Math.max(1, Math.floor(night)));
  return AMBIENT_SEQUENCES[n] ?? AMBIENT_SEQUENCES[1];
}

/**
 * Deterministic schedule for one night. `index` always refers to the full
 * night sequence so save flags stay stable when the post-it is filtered out.
 */
export function ambientSchedule(night: number, opts: AmbientOptions = {}): AmbientCue[] {
  const n = Math.min(6, Math.max(1, Math.floor(night)));
  const seq = ambientSequence(n);
  const r = rng(n * 2654435761 + 0x51ed270b);
  const out: AmbientCue[] = [];
  let at = AMBIENT_FIRST_MIN + Math.round(r() * (AMBIENT_FIRST_MAX - AMBIENT_FIRST_MIN));
  for (let i = 0; i < seq.length && out.length < AMBIENT_MAX_PER_NIGHT; i++) {
    const kind = seq[i];
    // Consume the random step for every slot so filtering keeps later times stable.
    const jitter = Math.round(r() * 30);
    if (kind === 'postit' && opts.postitSeen) {
      at += AMBIENT_MIN_GAP + jitter;
      continue;
    }
    const copy = COPY[kind];
    out.push({ index: i, kind, atSeconds: at, label: copy.label, text: copy.text, sfx: copy.sfx, stress: copy.stress });
    at += AMBIENT_MIN_GAP + jitter;
  }
  return out;
}

/** Next cue that should have fired at `elapsed` seconds, given how many already fired. */
export function nextAmbientCue(
  night: number,
  elapsedSeconds: number,
  firedCount: number,
  opts: AmbientOptions = {},
): AmbientCue | null {
  const schedule = ambientSchedule(night, opts);
  if (firedCount < 0 || firedCount >= schedule.length) return null;
  const cue = schedule[firedCount];
  return elapsedSeconds >= cue.atSeconds ? cue : null;
}
