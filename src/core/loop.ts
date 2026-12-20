/**
 * v5.5 — LA BOUCLE : nuit sans fin générée depuis les banques existantes.
 *
 * Module pur pour la génération, la mémoire qui se dégrade, le score et le
 * classement local (20 meilleures boucles). Le stockage est propre au profil
 * (`tlc.loop.v1`) et ne touche jamais aux sauvegardes des nuits 1 à 7.
 */
import type { CallDef } from './types';
import { profileGet, profileSet } from './profile';
import { grantProfileAchievement } from './missed';
import { LOOP_ENDING_ID } from './ending-rules';

export interface LoopClue {
  title?: string;
}

export const LOOP_STORE_KEY = 'tlc.loop.v1';
export const LOOP_MAX_ENTRIES = 20;
export const LOOP_POOL_SIZE = 8;
export const LOOP_SECRET_CALLS = 12;
export const LOOP_SECRET_CLUES = 10;
export const LOOP_SECRET_TIER = 5;

export interface LoopEntry {
  id: string;
  score: number;
  calls: number;
  clues: number;
  tier: number;
  at: number;
  seed: string;
}

export interface LoopStore {
  version: 1;
  runs: number;
  best: number;
  leaderboard: LoopEntry[];
  secretUnlocked: boolean;
}

export interface LoopCall {
  callId: string;
  title: string;
  from: string;
  number: string;
  lines: string[];
  detail: string;
  variant: number;
}

export interface LoopOption {
  id: string;
  correct: boolean;
}

export interface LoopRound {
  call: LoopCall;
  options: LoopOption[];
  correctClueId: string;
}

export interface LoopState {
  seed: string;
  callsHeld: number;
  correctClues: number;
  tier: number;
  capacity: number;
  notebook: string[];
  forgotten: number;
  seen: Record<string, number>;
  score: number;
  ended: boolean;
  reason?: 'hangup' | 'memory';
}

export function emptyLoopStore(): LoopStore {
  return { version: 1, runs: 0, best: 0, leaderboard: [], secretUnlocked: false };
}

function int(v: unknown, min = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.floor(v)) : min;
}

export function normalizeLoopStore(raw: unknown): LoopStore {
  const out = emptyLoopStore();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<LoopStore>;
  out.runs = int(r.runs);
  out.secretUnlocked = r.secretUnlocked === true;
  const seen = new Set<string>();
  const list = Array.isArray(r.leaderboard) ? r.leaderboard : [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Partial<LoopEntry>;
    if (typeof e.id !== 'string' || !e.id || seen.has(e.id)) continue;
    seen.add(e.id);
    out.leaderboard.push({
      id: e.id,
      score: int(e.score),
      calls: int(e.calls),
      clues: int(e.clues),
      tier: Math.max(1, int(e.tier, 1)),
      at: int(e.at),
      seed: typeof e.seed === 'string' ? e.seed : '',
    });
  }
  out.leaderboard.sort(compareLoopEntries);
  out.leaderboard = out.leaderboard.slice(0, LOOP_MAX_ENTRIES);
  out.best = Math.max(int(r.best), out.leaderboard[0]?.score ?? 0);
  return out;
}

export function compareLoopEntries(a: LoopEntry, b: LoopEntry): number {
  return b.score - a.score || b.calls - a.calls || b.clues - a.clues || a.at - b.at || a.id.localeCompare(b.id);
}

export function loadLoopStore(): LoopStore {
  try {
    const raw = profileGet(LOOP_STORE_KEY);
    return normalizeLoopStore(raw ? JSON.parse(raw) : null);
  } catch {
    return emptyLoopStore();
  }
}

export function saveLoopStore(store: LoopStore): void {
  try {
    profileSet(LOOP_STORE_KEY, JSON.stringify(normalizeLoopStore(store)));
  } catch {
    /* ignore */
  }
}

export function loopBest(): number {
  return loadLoopStore().best;
}

export function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rngFrom(seed: string): () => number {
  let a = hashString(seed) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function loopTier(callsHeld: number): number {
  return 1 + Math.floor(Math.max(0, callsHeld) / 3);
}

/** La mémoire du joueur se dégrade : moins d'indices tiennent dans le carnet. */
export function loopCapacity(tier: number): number {
  return Math.max(1, 6 - Math.max(1, Math.floor(tier)));
}

export function loopScore(callsHeld: number, correctClues: number): number {
  return Math.max(0, callsHeld) * 10 + Math.max(0, correctClues) * 5;
}

export function loopOptionCount(tier: number): number {
  return Math.min(5, 3 + Math.floor((Math.max(1, tier) - 1) / 2));
}

export function createLoopState(seed: string): LoopState {
  const tier = 1;
  return {
    seed,
    callsHeld: 0,
    correctClues: 0,
    tier,
    capacity: loopCapacity(tier),
    notebook: [],
    forgotten: 0,
    seen: {},
    score: 0,
    ended: false,
  };
}

function callLines(call: CallDef): string[] {
  const out: string[] = [];
  for (const node of call.nodes ?? []) {
    for (const line of node.lines ?? []) {
      if (line?.text) out.push(line.text);
      if (out.length >= 3) return out;
    }
  }
  return out;
}

function callPool(seed: string, calls: Record<string, CallDef>): string[] {
  const ids = Object.keys(calls)
    .filter((id) => {
      const c = calls[id];
      return !!c && Array.isArray(c.nodes) && callLines(c).length > 0;
    })
    .sort();
  if (ids.length <= LOOP_POOL_SIZE) return ids;
  const rng = rngFrom(`${seed}:pool`);
  const copy = [...ids];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, LOOP_POOL_SIZE).sort();
}

function clueFromCall(call: CallDef, clues: Record<string, LoopClue>, seed: string): string {
  const linked: string[] = [];
  for (const node of call.nodes ?? []) {
    const c = node.effect?.clue;
    if (typeof c === 'string' && c in clues) linked.push(c);
    else if (Array.isArray(c)) for (const id of c) if (typeof id === 'string' && id in clues) linked.push(id);
  }
  if (linked.length) return linked[hashString(`${seed}:${call.id}:clue`) % linked.length];
  const ids = Object.keys(clues).sort();
  return ids.length ? ids[hashString(`${seed}:${call.id}:fallback`) % ids.length] : '';
}

function mutateNumber(number: string, variant: number): string {
  const digits = number.replace(/\D/g, '');
  if (!digits) return variant === 0 ? number : `${number} · ${variant + 1}`;
  const base = Number(digits.slice(-2)) || 0;
  const next = String((base + variant * 7 + 1) % 100).padStart(2, '0');
  const idx = number.lastIndexOf(digits.slice(-2));
  return idx >= 0 ? `${number.slice(0, idx)}${next}${number.slice(idx + 2)}` : number;
}

function mutateLine(text: string, variant: number): string {
  if (variant === 0) return text;
  const m = /\d+/.exec(text);
  if (m) {
    const shifted = String(Number(m[0]) + variant * 3 + 1);
    return `${text.slice(0, m.index)}${shifted}${text.slice(m.index + m[0].length)}`;
  }
  return `↻ ${variant + 1} — ${text}`;
}

export function nextLoopRound(state: LoopState, calls: Record<string, CallDef>, clues: Record<string, LoopClue>): LoopRound | null {
  const pool = callPool(state.seed, calls);
  if (!pool.length) return null;
  const callId = pool[state.callsHeld % pool.length];
  const base = calls[callId];
  if (!base) return null;
  const variant = state.seen[callId] ?? 0;
  const number = mutateNumber(base.number || '—', variant);
  const lines = callLines(base).map((line, i) => (i === 0 ? mutateLine(line, variant) : line));
  const call: LoopCall = {
    callId,
    title: base.label || base.from || callId,
    from: base.from || '—',
    number,
    lines,
    detail: variant === 0 ? `${base.number || '—'}` : `↻ ${variant + 1} — ${number}`,
    variant,
  };
  const correctClueId = clueFromCall(base, clues, state.seed);
  const allClues = Object.keys(clues).filter((id) => id !== correctClueId).sort();
  const rng = rngFrom(`${state.seed}:${state.callsHeld}:${callId}:options`);
  const decoys: string[] = [];
  const copy = [...allClues];
  while (decoys.length < loopOptionCount(state.tier) - 1 && copy.length) {
    const j = Math.floor(rng() * copy.length);
    decoys.push(copy.splice(j, 1)[0]);
  }
  const options: LoopOption[] = [{ id: correctClueId, correct: true }, ...decoys.map((id) => ({ id, correct: false }))];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { call, options, correctClueId };
}

export interface LoopAnswerResult {
  ok: boolean;
  state: LoopState;
  forgotten: number;
  round: LoopRound | null;
}

export function answerLoop(
  state: LoopState,
  round: LoopRound,
  chosenClueId: string,
  calls: Record<string, CallDef>,
  clues: Record<string, LoopClue>,
): LoopAnswerResult {
  if (state.ended) return { ok: false, state, forgotten: 0, round: null };
  if (chosenClueId !== round.correctClueId) {
    state.ended = true;
    state.reason = 'memory';
    return { ok: false, state, forgotten: 0, round: null };
  }
  state.callsHeld += 1;
  state.correctClues += 1;
  state.seen[round.call.callId] = (state.seen[round.call.callId] ?? 0) + 1;
  if (round.correctClueId && !state.notebook.includes(round.correctClueId)) state.notebook.push(round.correctClueId);
  state.tier = loopTier(state.callsHeld);
  state.capacity = loopCapacity(state.tier);
  let forgotten = 0;
  while (state.notebook.length > state.capacity) {
    state.notebook.shift();
    state.forgotten += 1;
    forgotten += 1;
  }
  state.score = loopScore(state.callsHeld, state.correctClues);
  const next = nextLoopRound(state, calls, clues);
  return { ok: true, state, forgotten, round: next };
}

export function endLoop(state: LoopState, reason: 'hangup' | 'memory' = 'hangup'): LoopState {
  state.ended = true;
  state.reason = reason;
  return state;
}

export function loopSecretEligible(state: Pick<LoopState, 'callsHeld' | 'correctClues' | 'tier'>): boolean {
  return state.callsHeld >= LOOP_SECRET_CALLS && state.correctClues >= LOOP_SECRET_CLUES && state.tier >= LOOP_SECRET_TIER;
}

export interface LoopRunResult {
  store: LoopStore;
  entry: LoopEntry;
  rank: number;
  newBest: boolean;
  inTop20: boolean;
  secretUnlocked: boolean;
  endingUnlocked: boolean;
  unlockedAchievements: string[];
}

/** Les six succès v5.5 liés à La Boucle. */
export const LOOP_ACHIEVEMENT_IDS = [
  'loop_first',
  'loop_five',
  'loop_ten',
  'loop_memory',
  'loop_score',
  'loop_echo',
] as const;

/** Ajoute la 14e fin au profil actif sans écraser les autres. */
export function unlockLoopEnding(): boolean {
  try {
    const raw = profileGet('tlc.endings');
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    if (list.includes(LOOP_ENDING_ID)) return false;
    list.push(LOOP_ENDING_ID);
    profileSet('tlc.endings', JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

/** Met à jour les succès v5.5 à partir d'une boucle terminée (sans écraser). */
export function refreshLoopAchievements(
  entry: Pick<LoopEntry, 'calls' | 'clues' | 'tier' | 'score'>,
  secretUnlocked: boolean,
): string[] {
  const unlocked: string[] = [];
  const checks: Array<[string, boolean]> = [
    ['loop_first', true],
    ['loop_five', entry.calls >= 5],
    ['loop_ten', entry.calls >= 10],
    ['loop_memory', entry.tier >= LOOP_SECRET_TIER],
    ['loop_score', entry.score >= 200],
    ['loop_echo', secretUnlocked],
  ];
  for (const [id, ok] of checks) {
    if (ok && grantProfileAchievement(id)) unlocked.push(id);
  }
  return unlocked;
}

export function recordLoopRun(state: LoopState, now = Date.now()): LoopRunResult {
  const store = loadLoopStore();
  const entry: LoopEntry = {
    id: `loop-${now}-${Math.floor(Math.random() * 1e6)}`,
    score: state.score,
    calls: state.callsHeld,
    clues: state.correctClues,
    tier: state.tier,
    at: now,
    seed: state.seed,
  };
  store.runs += 1;
  const newBest = entry.score > store.best;
  store.best = Math.max(store.best, entry.score);
  store.leaderboard.push(entry);
  store.leaderboard.sort(compareLoopEntries);
  store.leaderboard = store.leaderboard.slice(0, LOOP_MAX_ENTRIES);
  const idx = store.leaderboard.findIndex((e) => e.id === entry.id);
  const rank = idx >= 0 ? idx + 1 : 0;
  const secretUnlocked = loopSecretEligible(state);
  if (secretUnlocked) store.secretUnlocked = true;
  saveLoopStore(store);
  const endingUnlocked = secretUnlocked ? unlockLoopEnding() : false;
  const unlockedAchievements = refreshLoopAchievements(entry, secretUnlocked);
  return { store, entry, rank, newBest, inTop20: rank > 0, secretUnlocked, endingUnlocked, unlockedAchievements };
}
