/**
 * v5.8 — LE FIL ROUGE (état local, sans serveur).
 * Stockage : tlc.redthread.v1
 * Une hypothèse juste ouvre une piste (solved[]) ; une fausse coûte 15 secondes
 * réelles (cooldownUntil) et incrémente falseAttempts. La minuterie survit au rechargement.
 */
import { RED_THREAD_HYPOTHESES, type RedThreadHypothesis } from '../data/red-thread';

export const RED_THREAD_STORAGE_KEY = 'tlc.redthread.v1';
export const RED_THREAD_COOLDOWN_MS = 15000;

export interface RedThreadState {
  version: 1;
  solved: string[];
  falseIds: string[];
  falseAttempts: number;
  cooldownUntil: number;
}

export type RedThreadOutcome = 'true' | 'already' | 'false' | 'known-false' | 'unknown' | 'cooldown';

export interface RedThreadAttempt {
  outcome: RedThreadOutcome;
  hypothesis?: RedThreadHypothesis;
  remainingMs: number;
}

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function emptyRedThreadState(): RedThreadState {
  return { version: 1, solved: [], falseIds: [], falseAttempts: 0, cooldownUntil: 0 };
}

export function normalizeRedThreadState(raw: unknown): RedThreadState {
  const st = emptyRedThreadState();
  if (!raw || typeof raw !== 'object') return st;
  const o = raw as Record<string, unknown>;
  const known = new Set(RED_THREAD_HYPOTHESES.map((hyp) => hyp.id));
  if (Array.isArray(o.solved)) {
    for (const id of o.solved) if (typeof id === 'string' && known.has(id) && !st.solved.includes(id)) st.solved.push(id);
  }
  if (Array.isArray(o.falseIds)) {
    for (const id of o.falseIds) if (typeof id === 'string' && known.has(id) && !st.falseIds.includes(id)) st.falseIds.push(id);
  }
  if (typeof o.falseAttempts === 'number' && Number.isFinite(o.falseAttempts) && o.falseAttempts >= 0) st.falseAttempts = Math.floor(o.falseAttempts);
  if (typeof o.cooldownUntil === 'number' && Number.isFinite(o.cooldownUntil) && o.cooldownUntil > 0) st.cooldownUntil = Math.floor(o.cooldownUntil);
  return st;
}

export function loadRedThread(): RedThreadState {
  try {
    const raw = storage()?.getItem(RED_THREAD_STORAGE_KEY);
    return raw ? normalizeRedThreadState(JSON.parse(raw)) : emptyRedThreadState();
  } catch {
    return emptyRedThreadState();
  }
}

export function saveRedThread(state: RedThreadState): void {
  try {
    storage()?.setItem(RED_THREAD_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* stockage indisponible */
  }
}

export function cooldownRemaining(state: RedThreadState, now: number = Date.now()): number {
  return Math.max(0, state.cooldownUntil - now);
}

/** Retrouve l'hypothèse formée par deux indices, quel que soit leur ordre. */
export function hypothesisFor(a: string, b: string): RedThreadHypothesis | undefined {
  if (!a || !b || a === b) return undefined;
  return RED_THREAD_HYPOTHESES.find((hyp) => (hyp.a === a && hyp.b === b) || (hyp.a === b && hyp.b === a));
}

/** Indices cités par au moins une hypothèse (ordre stable, sans doublon). */
export const RED_THREAD_CLUE_IDS: string[] = (() => {
  const out: string[] = [];
  for (const hyp of RED_THREAD_HYPOTHESES) {
    for (const id of [hyp.a, hyp.b]) if (!out.includes(id)) out.push(id);
  }
  return out;
})();

/** v5.9 — ids des sept hypothèses justes (exigées par la 18e fin cachée). */
export const RED_THREAD_TRUE_IDS: string[] = RED_THREAD_HYPOTHESES.filter((hyp) => hyp.kind === 'true').map((hyp) => hyp.id);

export function redThreadStats(state: RedThreadState): { solved: number; total: number; falseAttempts: number; tried: number } {
  return {
    solved: state.solved.length,
    total: RED_THREAD_HYPOTHESES.length,
    falseAttempts: state.falseAttempts,
    tried: state.solved.length + state.falseIds.length,
  };
}

/**
 * Tente de relier deux indices. L'état est sauvegardé dès qu'une piste s'ouvre
 * ou qu'une fausse hypothèse déclenche le verrou de 15 secondes.
 */
export function attemptRedThread(a: string, b: string, now: number = Date.now()): RedThreadAttempt {
  const state = loadRedThread();
  const remaining = cooldownRemaining(state, now);
  if (remaining > 0) return { outcome: 'cooldown', remainingMs: remaining };
  const hyp = hypothesisFor(a, b);
  if (!hyp) return { outcome: 'unknown', remainingMs: 0 };
  if (hyp.kind === 'true') {
    if (state.solved.includes(hyp.id)) return { outcome: 'already', hypothesis: hyp, remainingMs: 0 };
    state.solved.push(hyp.id);
    saveRedThread(state);
    return { outcome: 'true', hypothesis: hyp, remainingMs: 0 };
  }
  if (state.falseIds.includes(hyp.id)) return { outcome: 'known-false', hypothesis: hyp, remainingMs: 0 };
  state.falseIds.push(hyp.id);
  state.falseAttempts += 1;
  state.cooldownUntil = now + RED_THREAD_COOLDOWN_MS;
  saveRedThread(state);
  return { outcome: 'false', hypothesis: hyp, remainingMs: RED_THREAD_COOLDOWN_MS };
}
