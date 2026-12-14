import type { Choice, Effect, GameState, Goal, Relations, Settings } from './types';
import { clamp } from './util';

export const SAVE_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = {
  master: 0.85,
  music: 0.55,
  sfx: 0.8,
  voice: 0.7,
  textSpeed: 1,
  crt: true,
  quality: 'high',
  reduceMotion: false,
  textSize: 'm',
  highContrast: false,
  gore: true,
};

const SETTINGS_KEY = 'tlc.settings.v1';

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}

const NIGHT_ROOMS: Record<number, string[]> = {
  1: ['accueil', 'salle', 'couloir', 'repos', 'sanitaires', 'bureau'],
  2: ['accueil', 'salle', 'couloir', 'repos', 'sanitaires', 'bureau', 'surveillance'],
  3: ['accueil', 'salle', 'couloir', 'repos', 'sanitaires', 'bureau', 'surveillance', 'archives'],
  4: ['accueil', 'salle', 'couloir', 'repos', 'sanitaires', 'bureau', 'surveillance', 'archives'],
  5: ['salle', 'couloir', 'bureau', 'surveillance', 'archives', 'technique', 'sanitaires'],
  6: ['salle', 'couloir', 'bureau', 'surveillance', 'archives', 'technique', 'repos', 'sanitaires', 'accueil'],
};

export function unlockedRooms(night: number): string[] {
  return NIGHT_ROOMS[night] ?? NIGHT_ROOMS[1];
}

export function defaultRelations(): Relations {
  return { ines: 0, sonia: 0, kessler: 0 };
}

export function newGame(slot: number, settings: Settings): GameState {
  return {
    version: SAVE_VERSION,
    slot,
    playerName: 'Léo',
    night: 1,
    beat: 0,
    clock: 0,
    stress: 10,
    relations: defaultRelations(),
    flags: {
      quality: settings.quality,
    },
    clues: [],
    recordings: [],
    docs: [],
    mails: [],
    lines: [],
    rooms: unlockedRooms(1),
    reports: [],
    notes: [],
    seen: [],
    endings: [],
    startedAt: Date.now(),
    playSeconds: 0,
    lastSavedAt: 0,
  };
}

export function choiceAvailable(choice: Choice, s: GameState): boolean {
  const req = choice.requires;
  if (!req) return true;
  if (req.flag !== undefined && !s.flags[req.flag]) return false;
  if (req.notFlag !== undefined && s.flags[req.notFlag]) return false;
  if (req.clue !== undefined && !s.clues.includes(req.clue)) return false;
  if (req.minRelation && s.relations[req.minRelation.who] < req.minRelation.value) return false;
  if (req.maxRelation && s.relations[req.maxRelation.who] > req.maxRelation.value) return false;
  if (req.minStress !== undefined && s.stress < req.minStress) return false;
  if (req.maxStress !== undefined && s.stress > req.maxStress) return false;
  return true;
}

export function hasFlag(s: GameState, key: string): boolean {
  return Boolean(s.flags[key]);
}

export function flagValue(s: GameState, key: string): boolean | number | string | undefined {
  return s.flags[key];
}

export function addClue(s: GameState, id: string): boolean {
  if (!id || s.clues.includes(id)) return false;
  s.clues.push(id);
  return true;
}

export function addOnce(list: string[], id: string | string[] | undefined): string[] {
  const added: string[] = [];
  if (!id) return added;
  const ids = Array.isArray(id) ? id : [id];
  for (const one of ids) {
    if (one && !list.includes(one)) {
      list.push(one);
      added.push(one);
    }
  }
  return added;
}

export function applyEffect(s: GameState, effect: Effect | undefined): string[] {
  if (!effect) return [];
  const unlocked: string[] = [];
  if (effect.flags) {
    for (const [k, v] of Object.entries(effect.flags)) {
      if (typeof v === 'number') {
        const prev = typeof s.flags[k] === 'number' ? (s.flags[k] as number) : 0;
        s.flags[k] = prev + v;
      } else s.flags[k] = v;
    }
  }
  unlocked.push(...addOnce(s.clues, effect.clue));
  unlocked.push(...addOnce(s.recordings, effect.recording));
  unlocked.push(...addOnce(s.docs, effect.doc));
  unlocked.push(...addOnce(s.lines, effect.line));
  unlocked.push(...addOnce(s.rooms, effect.room));
  if (effect.relation) {
    for (const [k, v] of Object.entries(effect.relation)) {
      const key = k as keyof Relations;
      s.relations[key] = clamp(s.relations[key] + (v ?? 0), -5, 5);
    }
  }
  if (typeof effect.stress === 'number') s.stress = clamp(s.stress + effect.stress, 0, 100);
  if (effect.note && !s.notes.includes(effect.note)) s.notes.push(effect.note);
  if (effect.goal) s.flags[`goal:${effect.goal}`] = true;
  return unlocked;
}

export function goalDone(s: GameState, goal: Goal | undefined): boolean {
  if (!goal) return false;
  switch (goal.type) {
    case 'flag':
      return hasFlag(s, goal.value);
    case 'doc':
      return s.docs.includes(goal.value);
    case 'recording':
      return s.recordings.includes(goal.value);
    case 'line':
      // A monitor line counts once it has been heard, including saves made
      // before the line id was copied into the journal.
      return s.lines.includes(goal.value) || hasFlag(s, `heard_line:${goal.value}`);
    case 'convo':
      return hasFlag(s, `convo:${goal.value}`);
    case 'report':
      return s.reports.some((r) => r.callId === goal.value);
    case 'visit':
      return hasFlag(s, `visit:${goal.value}`);
    default:
      return false;
  }
}

export function clockTick(s: GameState, minutes: number): void {
  s.clock += minutes;
}

export function stressLabel(stress: number): string {
  if (stress < 25) return 'STABLE';
  if (stress < 50) return 'TENDU';
  if (stress < 75) return 'FRAGILE';
  return 'DÉCROCHÉ';
}

export function autosaveAllowed(s: GameState): boolean {
  return !s.flags.__endingLocked;
}
