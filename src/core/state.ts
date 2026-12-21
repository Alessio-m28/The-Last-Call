import type { CharacterId, Choice, Effect, GameState, Goal, Relations, Settings } from './types';
import { clamp } from './util';

export const SAVE_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = {
  master: 0.85,
  music: 0.55,
  sfx: 0.8,
  voice: 0.7,
  ambience: 0.65,
  muted: false,
  reducedAudio: false,
  newPlayer: true,
  vibration: true,
  textSpeed: 1,
  crt: true,
  quality: 'high',
  autoQuality: true,
  reduceMotion: false,
  textSize: 'm',
  highContrast: false,
  gore: true,
  /** v5.0 — police lisible pour la dyslexie, sans police externe. */
  dyslexiaFont: false,
  /** v5.0 — coupe grain, secousses et flashs. */
  reduceEffects: false,
  /** v6.3 — réduit spécifiquement les tremblements d'écran. */
  reduceShake: false,
  /** v5.9 — réduit les effets clignotants et stroboscopiques. */
  reduceFlashing: false,
  /** v5.0 — les appels attendent le joueur, sans compte à rebours. */
  untimedMode: false,
  /** v5.0 — sous-titres visuels des sons importants. */
  soundSubtitles: false,
  /** v5.2 — mode contre-la-montre : chronomètre par nuit et par partie. */
  timeTrial: true,
  /** v5.2 — langue active (mémorisée par profil depuis la v5.4). */
  locale: 'fr',
  /** v5.4 — taille des sous-titres sonores. */
  captionSize: 'm',
};

/** Classes et attributs appliqués au document pour chaque réglage (v5.0, testé). */
export function settingsDomState(s: Settings): { html: string[]; body: string[] } {
  return {
    html: [s.textSize === 'xs' ? 'text-xs' : s.textSize === 'l' ? 'text-l' : s.textSize === 'xl' ? 'text-xl' : ''].filter(Boolean),
    body: [
      s.textSize === 'xs' ? 'text-xs' : s.textSize === 'l' ? 'text-l' : s.textSize === 'xl' ? 'text-xl' : '',
      s.reduceMotion ? 'reduce-motion' : '',
      s.reduceEffects ? 'reduce-effects' : '',
      s.reduceShake ? 'reduce-shake' : '',
      s.reduceFlashing ? 'reduce-flashing' : '',
      s.highContrast ? 'high-contrast' : '',
      s.captionSize === 'l' ? 'captions-l' : s.captionSize === 'xl' ? 'captions-xl' : '',
      s.dyslexiaFont ? 'dyslexia-font' : '',
      s.untimedMode ? 'untimed-mode' : '',
      s.soundSubtitles ? 'sound-subtitles' : '',
      s.gore ? '' : 'gore-off',
      s.reducedAudio ? 'reduced-audio' : '',
      s.muted ? 'audio-muted' : '',
      s.quality === 'low' || !s.crt ? 'low-quality' : '',
      s.autoQuality !== false ? 'auto-quality' : '',
    ].filter(Boolean),
  };
}

const SETTINGS_KEY = 'tlc.settings.v1';

function unit(v: unknown, fallback: number): number {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : fallback;
}

/**
 * Merge settings from an older version with the current defaults. Unknown or
 * invalid values fall back safely; old saves and old preferences keep working.
 */
export function normalizeSettings(raw: Partial<Settings> | null | undefined, opts: { coarse?: boolean } = {}): Settings {
  const input = raw && typeof raw === 'object' ? raw : {};
  const base: Settings = {
    ...DEFAULT_SETTINGS,
    reducedAudio: opts.coarse && input.reducedAudio === undefined ? true : DEFAULT_SETTINGS.reducedAudio,
  };
  const merged = { ...base, ...input } as Settings;
  const speed = typeof merged.textSpeed === 'number' && Number.isFinite(merged.textSpeed) ? Math.max(0.5, Math.min(2, merged.textSpeed)) : DEFAULT_SETTINGS.textSpeed;
  return {
    ...merged,
    master: unit(merged.master, DEFAULT_SETTINGS.master),
    music: unit(merged.music, DEFAULT_SETTINGS.music),
    sfx: unit(merged.sfx, DEFAULT_SETTINGS.sfx),
    voice: unit(merged.voice, DEFAULT_SETTINGS.voice),
    ambience: unit(merged.ambience, DEFAULT_SETTINGS.ambience),
    textSpeed: speed,
    muted: merged.muted === true,
    reducedAudio: merged.reducedAudio === true,
    newPlayer: merged.newPlayer !== false,
    vibration: merged.vibration !== false,
    crt: merged.crt !== false,
    quality: merged.quality === 'low' ? 'low' : 'high',
    // v4.6 — older settings do not have the field: automatic quality is on by default.
    autoQuality: merged.autoQuality !== false,
    reduceMotion: merged.reduceMotion === true,
    // v5.0 — « s » (Petit, v2.0) devient « m » (Normal) ; v6.3 ajoute « xs » et conserve « l » et « xl ».
    textSize: merged.textSize === 'xs' || merged.textSize === 'l' || merged.textSize === 'xl' ? merged.textSize : 'm',
    highContrast: merged.highContrast === true,
    gore: merged.gore !== false,
    // v5.0 — les réglages absents des sauvegardes v4.6 prennent des valeurs sûres.
    dyslexiaFont: merged.dyslexiaFont === true,
    reduceEffects: merged.reduceEffects === true,
    reduceShake: merged.reduceShake === true,
    reduceFlashing: merged.reduceFlashing === true,
    untimedMode: merged.untimedMode === true,
    soundSubtitles: merged.soundSubtitles === true,
    // v5.2 — réglages absents des sauvegardes v5.1 : chrono actif, interface en français.
    timeTrial: merged.timeTrial !== false,
    locale: merged.locale === 'en' ? 'en' : 'fr',
    captionSize: merged.captionSize === 'l' || merged.captionSize === 'xl' ? merged.captionSize : 'm',
  };
}

export function loadSettings(): Settings {
  const coarse = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return normalizeSettings({}, { coarse });
    return normalizeSettings(JSON.parse(raw) as Partial<Settings>, { coarse });
  } catch {
    return normalizeSettings({}, { coarse });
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
  1: ['accueil', 'salle', 'couloir', 'repos', 'sanitaires', 'bureau', 'vestiaire', 'palier'],
  2: ['accueil', 'salle', 'couloir', 'repos', 'sanitaires', 'bureau', 'surveillance', 'vestiaire', 'palier'],
  3: ['accueil', 'salle', 'couloir', 'repos', 'sanitaires', 'bureau', 'surveillance', 'archives', 'vestiaire', 'palier', 'sous_sol'],
  4: ['accueil', 'salle', 'couloir', 'repos', 'sanitaires', 'bureau', 'surveillance', 'archives', 'vestiaire', 'palier', 'sous_sol'],
  5: ['salle', 'couloir', 'bureau', 'surveillance', 'archives', 'technique', 'sanitaires', 'vestiaire', 'palier', 'sous_sol'],
  6: ['salle', 'couloir', 'bureau', 'surveillance', 'archives', 'technique', 'repos', 'sanitaires', 'accueil', 'vestiaire', 'palier', 'sous_sol'],
  // v5.2 — nuit 7 « La nuit blanche » : toutes les pièces + cage d'escalier + toit.
  7: ['accueil', 'salle', 'couloir', 'bureau', 'surveillance', 'archives', 'technique', 'repos', 'sanitaires', 'vestiaire', 'palier', 'sous_sol', 'cage', 'toit'],
};

export function unlockedRooms(night: number): string[] {
  return NIGHT_ROOMS[night] ?? NIGHT_ROOMS[1];
}

export function defaultRelations(): Relations {
  return { ines: 0, sonia: 0, kessler: 0 };
}

export function newGame(slot: number, settings: Settings, character: CharacterId = 'leo'): GameState {
  return {
    version: SAVE_VERSION,
    slot,
    playerName: character === 'ines' ? 'Inès' : 'Léo',
    night: 1,
    beat: 0,
    clock: 0,
    stress: 10,
    relations: defaultRelations(),
    flags: {
      quality: settings.quality,
      ...(character === 'ines' ? { character_ines: true } : {}),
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
    character: character === 'ines' ? 'ines' : 'leo',
    inesNotes: [],
    anomaliesFound: [],
    anomalyClues: [],
  };
}

/** v5.2 — rang courant du standard (nuit 7). */
export function standardRank(s: GameState): number {
  return typeof s.flags.n7_standard === 'number' && Number.isFinite(s.flags.n7_standard) ? Math.max(0, Math.floor(s.flags.n7_standard)) : 0;
}

export function choiceAvailable(choice: Choice, s: GameState): boolean {
  // v5.2 — nouveau type de choix de la nuit 7 : réservé à partir d'un rang du standard.
  if (typeof choice.standardRank === 'number' && standardRank(s) < choice.standardRank) return false;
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
  // v4.4 — a clue erased by the silhouette (clue_lost:<id>) cannot be collected.
  const clueIds = effect.clue ? (Array.isArray(effect.clue) ? effect.clue : [effect.clue]) : [];
  for (const id of clueIds) {
    if (!id || s.flags[`clue_lost:${id}`]) continue;
    if (!s.clues.includes(id)) {
      s.clues.push(id);
      unlocked.push(id);
    }
  }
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
  // v5.2 — jauge du standard (nuit 7), plafonnée à 8.
  if (typeof effect.standard === 'number') {
    s.flags.n7_standard = Math.max(0, Math.min(8, standardRank(s) + effect.standard));
    if ((s.flags.n7_standard as number) >= 3) s.flags.n7_standard_ready = true;
  }
  if (effect.note && !s.notes.includes(effect.note)) s.notes.push(effect.note);
  // v5.3 — annotation du carnet d'Inès (si elle est le personnage joué).
  if (effect.inesNote && s.character === 'ines') {
    if (!Array.isArray(s.inesNotes)) s.inesNotes = [];
    if (!s.inesNotes.includes(effect.inesNote)) s.inesNotes.push(effect.inesNote);
    s.flags[`ines_note:${effect.inesNote}`] = true;
  }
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
