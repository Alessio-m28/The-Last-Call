/**
 * v4.4 — LA PRÉSENCE : la silhouette circule selon un planning déterministe.
 *
 * Chaque nuit a une ronde fixe (aucun Math.random). La silhouette passe d'une
 * pièce à l'autre à des instants calculés à partir du numéro de nuit et laisse
 * derrière elle un signe lisible : trace, froid, lumière éteinte ou pas qui
 * s'éloigne. Les signes non lus et les confrontations augmentent l'emprise ;
 * lire les signes débloque une aide, un accès et des indices.
 */
import type { GameState } from './types';
import { NIGHTS } from '../data/nights';
import { DOCS } from '../data/archives';
import { CLUES, SECRET_REQUIRED } from '../data/clues';
import { replayBeatsFor } from './replay';

export type PresenceSignKind = 'trace' | 'cold' | 'light' | 'sound';
export type PresenceConsequence = 'doc' | 'degrade' | 'clue' | 'lost';

export interface PresenceStep {
  index: number;
  atSeconds: number;
  /** Room where the silhouette arrives. */
  room: string;
  /** Room she just left; she leaves a sign there. */
  from: string;
  sign: PresenceSignKind;
  signLabel: string;
  signText: string;
  signCue: string;
  omen: string;
  omenSfx: string;
  label: string;
}

export interface PresenceSignInfo {
  step: PresenceStep;
  kind: PresenceSignKind;
  label: string;
  text: string;
  cue: string;
  room: string;
}

export interface PresencePace {
  /** Multiplier for the first arrival delay (default 1). */
  firstFactor?: number;
  /** Multiplier for the gap between two steps (default 1). */
  gapFactor?: number;
  /** New Game + : the silhouette is tracked less precisely on the HUD. */
  discreet?: boolean;
}

export interface PresencePlan {
  positions: Record<string, { x: number; y: number; short: string; name: string }>;
  visited: string[];
  you: string;
  silhouette: string | null;
  signs: { room: string; kind: PresenceSignKind; read: boolean }[];
  emprise: number;
  step: number;
  steps: number;
}

export const PRESENCE_FIRST_MIN = 24;
export const PRESENCE_FIRST_MAX = 32;
export const PRESENCE_GAP_MIN = 48;
export const PRESENCE_GAP_MAX = 58;
export const PRESENCE_MAX_STEPS = 5;
/** Emprise at which the silhouette has won (bad ending unlocked). */
export const SILHOUETTE_WIN = 4;
/** Signs read in one night needed for the character support + better access. */
export const SUPPORT_READS = 2;
/** Signs read across the week needed for the extra clue. */
export const CLUE_READS = 3;
/** Signs read across the week needed for the hidden ending. */
export const HIDDEN_MIN_READS = 4;

/** Fixed route: room 0 is the starting point, each following room is one step. */
export const PRESENCE_ROUTES: Record<number, string[]> = {
  1: ['accueil', 'couloir', 'vestiaire', 'salle', 'palier', 'couloir'],
  2: ['salle', 'surveillance', 'couloir', 'bureau', 'salle', 'vestiaire'],
  3: ['archives', 'sous_sol', 'archives', 'couloir', 'salle', 'palier'],
  4: ['couloir', 'salle', 'bureau', 'vestiaire', 'archives', 'palier'],
  5: ['salle', 'couloir', 'technique', 'archives', 'sous_sol', 'palier'],
  6: ['salle', 'couloir', 'bureau', 'archives', 'technique', 'sous_sol'],
};

export const ROOM_PLAN: Record<string, { x: number; y: number; short: string; name: string }> = {
  accueil: { x: 50, y: 86, short: 'ACC', name: 'Accueil' },
  salle: { x: 19, y: 30, short: 'SAL', name: 'Salle des opérateurs' },
  couloir: { x: 50, y: 48, short: 'COU', name: 'Couloir' },
  bureau: { x: 43, y: 18, short: 'BUR', name: 'Bureau du superviseur' },
  repos: { x: 67, y: 70, short: 'REP', name: 'Salle de repos' },
  sanitaires: { x: 33, y: 70, short: 'SAN', name: 'Sanitaires' },
  surveillance: { x: 78, y: 28, short: 'SUR', name: 'Salle de surveillance' },
  archives: { x: 34, y: 86, short: 'ARC', name: 'Archives' },
  technique: { x: 82, y: 82, short: 'TEC', name: 'Local technique' },
  vestiaire: { x: 17, y: 56, short: 'VES', name: 'Vestiaire' },
  palier: { x: 83, y: 55, short: 'PAL', name: 'Palier de l’ascenseur' },
  sous_sol: { x: 20, y: 72, short: 'SS', name: 'Réserve du sous-sol' },
};

const SIGN_ORDER: PresenceSignKind[] = ['cold', 'light', 'trace', 'sound'];

export const PRESENCE_SIGN_COPY: Record<PresenceSignKind, { label: string; text: string; cue: string; omen: string }> = {
  trace: {
    label: 'Traces mouillées',
    text: 'Trois empreintes pâles traversent la pièce et s’arrêtent devant une porte. L’eau est glacée. Les pas sont trop étroits pour un adulte.',
    cue: 'step_concrete',
    omen: 'Quelque chose a quitté une pièce. Le plan du bâtiment a bougé.',
  },
  cold: {
    label: 'Froid de cave',
    text: 'L’air de la pièce est devenu glacial en quelques secondes. Votre souffle se voit. Sur le mur, une buée nette dessine une main posée à hauteur d’épaule.',
    cue: 'breath',
    omen: 'Le froid descend dans une pièce voisine. Le plan a bougé.',
  },
  light: {
    label: 'Lumière éteinte',
    text: 'Le plafonnier de la pièce est mort. Pas une ampoule cassée : le courant est encore là, mais la lumière s’est retirée comme si quelqu’un avait soufflé dessus.',
    cue: 'switch',
    omen: 'Une lumière vient de s’éteindre derrière vous. Le plan a bougé.',
  },
  sound: {
    label: 'Pas qui s’éloignent',
    text: 'Quelque chose vient de sortir de la pièce. Les pas s’éloignent dans le couloir, lents, réguliers, puis s’arrêtent nets. Le silence qui suit pèse plus lourd que le bruit.',
    cue: 'door',
    omen: 'Des pas s’éloignent dans le bâtiment. Le plan a bougé.',
  },
};

function clampNight(night: number): number {
  return Math.min(6, Math.max(1, Math.floor(night)));
}

function rng(seed: number): () => number {
  let s = (seed ^ 0x9e3779b9) >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function presenceRoute(night: number): string[] {
  return [...(PRESENCE_ROUTES[clampNight(night)] ?? PRESENCE_ROUTES[1])];
}

function paceFactor(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 1;
  return Math.min(1, Math.max(0.4, value));
}

/** Deterministic schedule for one night (always 5 steps, default gap ≥ 48 s). */
export function presenceSchedule(night: number, pace: PresencePace = {}): PresenceStep[] {
  const n = clampNight(night);
  const route = presenceRoute(n);
  const r = rng(n * 2246822519 + 0x2545f491);
  const firstFactor = paceFactor(pace.firstFactor);
  const gapFactor = paceFactor(pace.gapFactor);
  let at = Math.round((PRESENCE_FIRST_MIN + Math.round(r() * (PRESENCE_FIRST_MAX - PRESENCE_FIRST_MIN))) * firstFactor);
  const out: PresenceStep[] = [];
  for (let i = 0; i < route.length - 1 && i < PRESENCE_MAX_STEPS; i++) {
    const from = route[i];
    const room = route[i + 1];
    const sign = SIGN_ORDER[(n + i) % SIGN_ORDER.length];
    const copy = PRESENCE_SIGN_COPY[sign];
    const fromName = ROOM_PLAN[from]?.name ?? from;
    out.push({
      index: i,
      atSeconds: Math.round(at),
      room,
      from,
      sign,
      signLabel: copy.label,
      signText: copy.text,
      signCue: copy.cue,
      omen: copy.omen,
      omenSfx: copy.cue,
      label: `Présence — ${copy.label} (${fromName})`,
    });
    at += Math.round((PRESENCE_GAP_MIN + Math.round(r() * (PRESENCE_GAP_MAX - PRESENCE_GAP_MIN))) * gapFactor);
  }
  return out;
}

export function presenceSignAt(night: number, stepIndex: number): PresenceSignKind {
  const n = clampNight(night);
  return SIGN_ORDER[(n + stepIndex) % SIGN_ORDER.length];
}

export function presenceLogKey(night: number): string {
  return `presence_log:${night}`;
}

export function parsePresenceLog(raw: unknown): string[] {
  if (typeof raw !== 'string' || !raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function numFlag(s: GameState, key: string): number {
  const v = s.flags[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

export function presenceEmprise(s: GameState): number {
  return Math.max(0, Math.min(99, numFlag(s, 'presence_emprise')));
}

export function presenceReadTotal(s: GameState): number {
  return Math.max(0, numFlag(s, 'presence_read_total'));
}

export function presenceReadNight(s: GameState, night: number): number {
  return Math.max(0, numFlag(s, `presence_read_night:${night}`));
}

export function presenceIgnoredCount(s: GameState): number {
  return Math.max(0, numFlag(s, 'presence_ignored'));
}

export function presenceFired(s: GameState, night: number): number {
  return Math.max(0, numFlag(s, `presence_fired:${night}`));
}

export function presenceLogLine(s: GameState, night: number, line: string): void {
  const key = presenceLogKey(night);
  const log = parsePresenceLog(s.flags[key]);
  log.push(line);
  s.flags[key] = JSON.stringify(log);
}

/** Start-of-night reset: clears last night's signs, sets the deterministic clock. */
export function preparePresenceNight(s: GameState, night: number): void {
  for (const key of Object.keys(s.flags)) {
    if (key.startsWith('presence_sign:') || key.startsWith('presence_sign_step:') || key.startsWith('presence_sign_night:')) {
      delete s.flags[key];
    }
  }
  s.flags.presence_here = '';
  delete s.flags.presence_here_step;
  s.flags[presenceLogKey(night)] = '[]';
  s.flags[`presence_base:${night}`] = s.playSeconds;
  s.flags[`presence_fired:${night}`] = 0;
  s.flags[`presence_read_night:${night}`] = 0;
}

/** End-of-night cleanup (the journal has already read the log). */
export function endPresenceNight(s: GameState, night: number): void {
  delete s.flags.presence_here;
  delete s.flags.presence_here_step;
  delete s.flags[presenceLogKey(night)];
  delete s.flags[`presence_base:${night}`];
  delete s.flags[`presence_fired:${night}`];
  for (const key of Object.keys(s.flags)) {
    if (key.startsWith('presence_sign:') || key.startsWith('presence_sign_step:') || key.startsWith('presence_sign_night:')) {
      delete s.flags[key];
    }
  }
}

/**
 * Apply the arrival of `step`. Does not handle consequences by itself except
 * returning which previous sign was ignored (not read before she moved again).
 */
export function applyPresenceStep(s: GameState, night: number, step: PresenceStep): { ignoredPrev: number | null } {
  let ignoredPrev: number | null = null;
  if (step.index > 0 && !s.flags[`sign_seen:${night}:${step.index - 1}`]) ignoredPrev = step.index - 1;
  if (ignoredPrev !== null) {
    // Le signe ignoré s'efface quand la silhouette repart : il ne peut plus
    // être lu après coup (la conséquence est déjà appliquée).
    const prevStep = presenceSchedule(night)[ignoredPrev];
    if (prevStep && s.flags[`presence_sign_step:${prevStep.from}`] === `${night}:${ignoredPrev}`) {
      delete s.flags[`presence_sign:${prevStep.from}`];
      delete s.flags[`presence_sign_step:${prevStep.from}`];
      delete s.flags[`presence_sign_night:${prevStep.from}`];
    }
  }
  const fired = presenceFired(s, night);
  if (fired <= step.index) s.flags[`presence_fired:${night}`] = step.index + 1;
  s.flags.presence_here = step.room;
  s.flags.presence_here_step = `${night}:${step.index}`;
  s.flags[`presence_sign:${step.from}`] = step.sign;
  s.flags[`presence_sign_step:${step.from}`] = `${night}:${step.index}`;
  s.flags[`presence_sign_night:${step.from}`] = night;
  presenceLogLine(s, night, step.label);
  return { ignoredPrev };
}

/** Current silhouette step for this night, if any. */
export function presenceCurrentStep(s: GameState, night: number): PresenceStep | null {
  const raw = s.flags.presence_here_step;
  if (typeof raw !== 'string') return null;
  const [nStr, iStr] = raw.split(':');
  if (Number(nStr) !== night) return null;
  const idx = Number(iStr);
  return presenceSchedule(night)[idx] ?? null;
}

/**
 * Read the sign left in `room` (if the room still holds an unread sign for
 * `night`). Marks it read and increments the counters; returns null otherwise.
 */
export function resolvePresenceSign(s: GameState, night: number, room: string): PresenceSignInfo | null {
  const kind = s.flags[`presence_sign:${room}`];
  const rawStep = s.flags[`presence_sign_step:${room}`];
  const signNight = s.flags[`presence_sign_night:${room}`];
  if (typeof kind !== 'string' || typeof rawStep !== 'string') return null;
  if (signNight !== undefined && Number(signNight) !== night) return null;
  const [nStr, iStr] = rawStep.split(':');
  if (Number(nStr) !== night) return null;
  const idx = Number(iStr);
  const step = presenceSchedule(night)[idx];
  if (!step || step.sign !== kind) return null;
  const seenKey = `sign_seen:${night}:${idx}`;
  if (s.flags[seenKey]) return null;
  s.flags[seenKey] = true;
  s.flags.presence_read_total = presenceReadTotal(s) + 1;
  s.flags[`presence_read_night:${night}`] = presenceReadNight(s, night) + 1;
  const info: PresenceSignInfo = {
    step,
    kind: step.sign,
    label: step.signLabel,
    text: step.signText,
    cue: step.signCue,
    room,
  };
  presenceLogLine(s, night, `Signe lu — ${info.label} (${ROOM_PLAN[room]?.name ?? room})`);
  return info;
}

export function ignoredConsequence(ignoredCount: number): PresenceConsequence {
  const seq: PresenceConsequence[] = ['doc', 'degrade', 'clue', 'lost'];
  const i = Math.max(1, Math.floor(ignoredCount)) - 1;
  return seq[i % seq.length];
}

/** Next scripted call still to play this night, or an ambient call as fallback. */
export function pickNextCall(s: GameState, night: number): string | null {
  const def = NIGHTS[clampNight(night) - 1];
  if (!def) return null;
  const beats = replayBeatsFor(def, s);
  for (let i = Math.max(0, s.beat); i < beats.length; i++) {
    const beat = beats[i];
    if (beat.kind !== 'call') continue;
    if (s.flags[`call_done:${beat.id}`] || s.flags[`call_lost:${beat.id}`]) continue;
    return beat.id;
  }
  for (const id of def.ambient) {
    if (!s.flags[`call_done:${id}`] && !s.flags[`call_lost:${id}`]) return id;
  }
  return null;
}

/** An unread, non-goal document that can disappear without blocking the story. */
export function pickLostDoc(s: GameState, night: number): string | null {
  const protectedDocs = new Set<string>();
  for (const n of NIGHTS) {
    if (n.night < night) continue;
    for (const beat of n.beats) {
      if (beat.kind === 'explore' && beat.goal.type === 'doc') protectedDocs.add(beat.goal.value);
    }
  }
  for (const doc of Object.values(DOCS)) {
    if (doc.secret || doc.night > night) continue;
    if (doc.requires && !s.flags[doc.requires]) continue;
    if (protectedDocs.has(doc.id)) continue;
    if (s.flags[`doc_lost:${doc.id}`] || s.flags[`doc_read:${doc.id}`] || s.docs.includes(doc.id)) continue;
    return doc.id;
  }
  return null;
}

/** An optional clue not yet found that can be missed (never needed for an ending). */
export function pickLostClue(s: GameState): string | null {
  for (const clue of Object.values(CLUES)) {
    if (!clue.optional || clue.secret) continue;
    if (SECRET_REQUIRED.includes(clue.id)) continue;
    if (clue.id === 'ronde_silhouette' || clue.id === 'veilleuse_nom') continue;
    if (s.clues.includes(clue.id) || s.flags[`clue_lost:${clue.id}`]) continue;
    return clue.id;
  }
  return null;
}

/** Emprise >= SILHOUETTE_WIN: the bad ending is unlocked at the finale. */
export function silhouetteWon(s: GameState): boolean {
  return presenceEmprise(s) >= SILHOUETTE_WIN;
}

/** Hidden ending: understood without fleeing (observed + named + enough signs + not won). */
export function hiddenEndingUnlocked(s: GameState): boolean {
  return (
    !!s.flags.presence_observed &&
    s.clues.includes('veilleuse_nom') &&
    presenceReadTotal(s) >= HIDDEN_MIN_READS &&
    presenceEmprise(s) < SILHOUETTE_WIN
  );
}

/** Snapshot for the mini floor plan shown in the HUD. */
export function presencePlan(s: GameState, night: number, youRoom?: string): PresencePlan {
  const signs: PresencePlan['signs'] = [];
  for (const [room, pos] of Object.entries(ROOM_PLAN)) {
    void pos;
    const kind = s.flags[`presence_sign:${room}`];
    const rawStep = s.flags[`presence_sign_step:${room}`];
    const signNight = s.flags[`presence_sign_night:${room}`];
    if (typeof kind !== 'string' || typeof rawStep !== 'string') continue;
    if (signNight !== undefined && Number(signNight) !== night) continue;
    const [, iStr] = rawStep.split(':');
    const idx = Number(iStr);
    signs.push({ room, kind: kind as PresenceSignKind, read: !!s.flags[`sign_seen:${night}:${idx}`] });
  }
  const here = typeof s.flags.presence_here === 'string' && s.flags.presence_here ? (s.flags.presence_here as string) : null;
  const visited = new Set<string>(s.rooms);
  for (const key of Object.keys(s.flags)) if (key.startsWith('visit:') && s.flags[key]) visited.add(key.slice('visit:'.length));
  return {
    positions: ROOM_PLAN,
    visited: [...visited],
    you: youRoom ?? (typeof s.flags.__room === 'string' ? (s.flags.__room as string) : 'salle'),
    silhouette: here,
    signs,
    emprise: presenceEmprise(s),
    step: presenceFired(s, night),
    steps: presenceSchedule(night).length,
  };
}
