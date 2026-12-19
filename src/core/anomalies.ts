/**
 * v5.3 — Mode Anomalies.
 *
 * En rejouant une nuit déjà terminée, trois anomalies apparaissent à des
 * moments tirés mais déterministes par partie (graine stockée dans la
 * sauvegarde). Repérer et cliquer une anomalie donne un indice supplémentaire
 * et alimente le compteur. Une nuit jouée pour la première fois n'est jamais
 * modifiée : `shouldEnableAnomalies` est faux tant que la nuit n'a pas déjà
 * été bouclée dans le profil.
 */
import type { GameState } from './types';
import { profileGet, profileSet } from './profile';

export type AnomalyKind = 'objet' | 'appel' | 'piece' | 'texte';
export const ANOMALY_KINDS: AnomalyKind[] = ['objet', 'appel', 'piece', 'texte'];
export const ANOMALIES_PER_NIGHT = 3;
export const ANOMALY_NIGHTS = [1, 2, 3, 4, 5, 6, 7] as const;
export const ANOMALY_JOURNAL_KEY = 'tlc.anomalies.v1';

export interface AnomalyDef {
  id: string;
  night: number;
  index: number;
  kind: AnomalyKind;
  /** Battement de la nuit (0-based) où l'anomalie apparaît. */
  beatIndex: number;
  /** Position du repère à l'écran (pourcents). */
  x: number;
  y: number;
  title: string;
  titleEn: string;
  prompt: string;
  promptEn: string;
  clueId: string;
  clueTitle: string;
  clueTitleEn: string;
  clueText: string;
  clueTextEn: string;
}

export interface AnomalyJournalEntry {
  id: string;
  night: number;
  kind: AnomalyKind;
  title: string;
  titleEn: string;
  clueTitle: string;
  clueText: string;
  at: number;
}

export function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(list: T[], rng: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Graine déterministe d'une partie (profil + partie + nuit + départ). */
export function anomalySeed(profileId: number, runId: number, night: number, startedAt = 0): string {
  return `an-${night}-${fnv1a(`${profileId}|${runId}|${night}|${startedAt}`).toString(36)}`;
}

const KIND_TEXT: Record<AnomalyKind, { title: string; titleEn: string; prompt: string; promptEn: string; clueTitle: string; clueTitleEn: string; clue: string; clueEn: string }> = {
  objet: {
    title: 'L’objet déplacé',
    titleEn: 'The moved object',
    prompt: 'Un objet n’est plus à sa place.',
    promptEn: 'An object is no longer where it belongs.',
    clueTitle: 'Position d’origine',
    clueTitleEn: 'Original position',
    clue: 'L’objet déplacé a été remis à sa place : le plan de la pièce garde la trace de l’anomalie de la nuit',
    clueEn: 'The moved object was put back: the room plan keeps the trace of the anomaly from night',
  },
  appel: {
    title: 'L’appel sans ligne',
    titleEn: 'The lineless call',
    prompt: 'Une ligne qui n’existe pas sonne.',
    promptEn: 'A line that does not exist is ringing.',
    clueTitle: 'Fréquence fantôme',
    clueTitleEn: 'Ghost frequency',
    clue: 'La ligne fantôme a sonné sans passer par le standard. Sa fréquence porte le numéro de la nuit',
    clueEn: 'The phantom line rang without going through the switchboard. Its frequency carries night number',
  },
  piece: {
    title: 'La pièce qui change',
    titleEn: 'The shifting room',
    prompt: 'Une porte ne mène plus au même endroit.',
    promptEn: 'A door no longer leads to the same place.',
    clueTitle: 'Plan alternatif',
    clueTitleEn: 'Alternate floor plan',
    clue: 'La pièce a changé de place un instant puis est revenue. Inès a noté le plan alternatif de la nuit',
    clueEn: 'The room shifted for a moment then returned. Inès noted the alternate floor plan for night',
  },
  texte: {
    title: 'Le texte corrigé',
    titleEn: 'The corrected text',
    prompt: 'Une phrase se réécrit toute seule.',
    promptEn: 'A sentence rewrites itself.',
    clueTitle: 'Version corrigée',
    clueTitleEn: 'Corrected version',
    clue: 'La phrase raturée s’est corrigée sans main. La version d’origine datait de la nuit',
    clueEn: 'The crossed-out sentence corrected itself without a hand. The original version dated from night',
  },
};

/** Trois anomalies déterministes pour une nuit et une graine données. */
export function generateNightAnomalies(night: number, seed: string, beatCount = 12): AnomalyDef[] {
  const safeNight = Math.max(1, Math.min(7, Math.floor(night)));
  const count = Math.max(1, Math.floor(beatCount));
  const rng = mulberry32(fnv1a(`${seed}|${safeNight}`));
  const kinds = shuffled(ANOMALY_KINDS, rng).slice(0, ANOMALIES_PER_NIGHT);
  // Trois battements distincts, dans l'ordre de la nuit (évite la dernière fin si possible).
  const pool = Array.from({ length: count }, (_, i) => i);
  const picked: number[] = [];
  while (picked.length < ANOMALIES_PER_NIGHT && pool.length) {
    const idx = Math.floor(rng() * pool.length);
    const beat = pool.splice(idx, 1)[0];
    if (!picked.includes(beat)) picked.push(beat);
  }
  while (picked.length < ANOMALIES_PER_NIGHT) picked.push(picked.length % count);
  picked.sort((a, b) => a - b);
  return kinds.map((kind, i) => {
    const text = KIND_TEXT[kind];
    const beatIndex = picked[i] ?? 0;
    const id = `an_n${safeNight}_${i + 1}`;
    const x = 12 + Math.floor(rng() * 70);
    const y = 18 + Math.floor(rng() * 46);
    return {
      id,
      night: safeNight,
      index: i + 1,
      kind,
      beatIndex,
      x,
      y,
      title: text.title,
      titleEn: text.titleEn,
      prompt: `${text.prompt} (nuit ${safeNight})`,
      promptEn: `${text.promptEn} (night ${safeNight})`,
      clueId: `an_clue_${id}`,
      clueTitle: `${text.clueTitle} — nuit ${safeNight}`,
      clueTitleEn: `${text.clueTitleEn} — night ${safeNight}`,
      clueText: `${text.clue} ${safeNight}.`,
      clueTextEn: `${text.clueEn} ${safeNight}.`,
    };
  });
}

export function anomalyModeKey(night: number): string {
  return `anomaly_mode:${night}`;
}

export function anomalySeedKey(night: number): string {
  return `anomaly_seed:${night}`;
}

/** Une nuit jouée pour la première fois ne reçoit jamais d'anomalies. */
export function shouldEnableAnomalies(state: GameState, night: number, completedNights: number[]): boolean {
  if (night < 1 || night > 7) return false;
  if (state.flags[anomalyModeKey(night)]) return true;
  return completedNights.includes(night);
}

/**
 * Prépare le mode Anomalies au démarrage d'une nuit. Retourne le planning
 * (vide si la nuit est jouée pour la première fois). Idempotent : une
 * sauvegarde rechargée retrouve la même graine et le même planning.
 */
export function prepareNightAnomalies(
  state: GameState,
  night: number,
  beatCount: number,
  completedNights: number[],
  profileId: number,
): AnomalyDef[] {
  if (!shouldEnableAnomalies(state, night, completedNights)) return [];
  state.flags[anomalyModeKey(night)] = true;
  let seed = typeof state.flags[anomalySeedKey(night)] === 'string' ? (state.flags[anomalySeedKey(night)] as string) : '';
  if (!seed) {
    const runId = typeof state.flags.run_id === 'number' ? Math.floor(state.flags.run_id) : 1;
    seed = anomalySeed(profileId, runId, night, Number.isFinite(state.startedAt) ? state.startedAt : 0);
    state.flags[anomalySeedKey(night)] = seed;
  }
  return generateNightAnomalies(night, seed, beatCount);
}

export function nightAnomalies(state: GameState, night: number, beatCount: number): AnomalyDef[] {
  if (!state.flags[anomalyModeKey(night)]) return [];
  const seed = typeof state.flags[anomalySeedKey(night)] === 'string' ? (state.flags[anomalySeedKey(night)] as string) : '';
  if (!seed) return [];
  return generateNightAnomalies(night, seed, beatCount);
}

export function anomaliesFound(state: GameState | null | undefined): string[] {
  return state && Array.isArray(state.anomaliesFound) ? state.anomaliesFound : [];
}

export function anomalyCountForNight(state: GameState | null | undefined, night: number): number {
  return anomaliesFound(state).filter((id) => id.startsWith(`an_n${night}_`)).length;
}

/** Anomalie visible au battement courant (non encore trouvée). */
export function anomalyForBeat(schedule: AnomalyDef[], state: GameState, beat: number): AnomalyDef | undefined {
  const found = anomaliesFound(state);
  return schedule.find((a) => a.beatIndex === beat && !found.includes(a.id));
}

/** Enregistre une anomalie repérée ; retourne sa définition ou null si déjà trouvée. */
export function spotAnomaly(state: GameState, def: AnomalyDef | undefined): AnomalyDef | null {
  if (!state || !def) return null;
  if (!Array.isArray(state.anomaliesFound)) state.anomaliesFound = [];
  if (state.anomaliesFound.includes(def.id)) return null;
  state.anomaliesFound.push(def.id);
  if (!Array.isArray(state.anomalyClues)) state.anomalyClues = [];
  if (!state.anomalyClues.includes(def.clueId)) state.anomalyClues.push(def.clueId);
  const line = `Indice supplémentaire (anomalie) — ${def.clueTitle} : ${def.clueText}`;
  if (!Array.isArray(state.notes)) state.notes = [];
  if (!state.notes.includes(line)) state.notes.push(line);
  state.stress = Math.max(0, Math.min(100, state.stress - 3));
  return def;
}

export function normalizeAnomalyJournal(raw: unknown): AnomalyJournalEntry[] {
  const out: AnomalyJournalEntry[] = [];
  const seen = new Set<string>();
  if (!Array.isArray(raw)) return out;
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Partial<AnomalyJournalEntry>;
    if (typeof e.id !== 'string' || !/^an_n[1-7]_[1-3]$/.test(e.id) || seen.has(e.id)) continue;
    if (!ANOMALY_KINDS.includes(e.kind as AnomalyKind)) continue;
    seen.add(e.id);
    out.push({
      id: e.id,
      night: typeof e.night === 'number' ? e.night : Number(e.id.slice(4, 5)),
      kind: e.kind as AnomalyKind,
      title: typeof e.title === 'string' ? e.title : '',
      titleEn: typeof e.titleEn === 'string' ? e.titleEn : '',
      clueTitle: typeof e.clueTitle === 'string' ? e.clueTitle : '',
      clueText: typeof e.clueText === 'string' ? e.clueText : '',
      at: typeof e.at === 'number' && Number.isFinite(e.at) ? e.at : 0,
    });
  }
  return out;
}

export function loadAnomalyJournal(): AnomalyJournalEntry[] {
  try {
    const raw = profileGet(ANOMALY_JOURNAL_KEY);
    return normalizeAnomalyJournal(raw ? JSON.parse(raw) : []);
  } catch {
    return [];
  }
}

export function saveAnomalyJournal(entries: AnomalyJournalEntry[]): void {
  try {
    profileSet(ANOMALY_JOURNAL_KEY, JSON.stringify(normalizeAnomalyJournal(entries)));
  } catch {
    /* ignore */
  }
}

export function recordAnomalyJournal(def: AnomalyDef, now = Date.now()): AnomalyJournalEntry[] {
  const entries = loadAnomalyJournal();
  if (!entries.some((e) => e.id === def.id)) {
    entries.push({
      id: def.id,
      night: def.night,
      kind: def.kind,
      title: def.title,
      titleEn: def.titleEn,
      clueTitle: def.clueTitle,
      clueText: def.clueText,
      at: now,
    });
    saveAnomalyJournal(entries);
  }
  return entries;
}

export function anomalyJournalCount(): number {
  return loadAnomalyJournal().length;
}
