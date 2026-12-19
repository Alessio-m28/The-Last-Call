/**
 * v5.2 — mode contre-la-montre : chronomètre par nuit et par partie complète.
 *
 * Module pur (testable dans Node) + persistance locale (tlc.timing.v1), hors
 * sauvegardes de partie. Aucune règle de difficulté n'est modifiée : le chrono
 * observe seulement les durées.
 */
import { profileGet, profileSet } from './profile';

export const TIMING_KEY = 'tlc.timing.v1';
export const CLASSIC_NIGHTS = [1, 2, 3, 4, 5, 6] as const;

export interface TimingStats {
  /** Meilleur temps par nuit (ms), nuits 1 à 7. */
  bestByNight: Record<string, number>;
  /** Meilleur temps d'une partie complète (nuits 1 à 6 jusqu'à une fin). */
  bestFullRun: number | null;
  /** Temps total joué, toutes sessions confondues (ms). */
  totalPlayMs: number;
  /** Suite de nuits bouclées dans l'ordre (1, 2, 3…). */
  chain: number;
  /** Dernière nuit validée dans la suite. */
  chainLast: number;
  /** Plus longue suite de nuits bouclées d'affilée. */
  maxChain: number;
  /** Badge : les six nuits classiques bouclées d'affilée. */
  badgeSix: boolean;
  /** Nombre de parties complètes chronométrées (nuits 1 à 6). */
  fullRuns: number;
  /** Dernière mise à jour. */
  updatedAt: number;
}

export function emptyTiming(): TimingStats {
  return {
    bestByNight: {},
    bestFullRun: null,
    totalPlayMs: 0,
    chain: 0,
    chainLast: 0,
    maxChain: 0,
    badgeSix: false,
    fullRuns: 0,
    updatedAt: 0,
  };
}

function finitePositive(v: unknown): number | null {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function normalizeTiming(raw: unknown): TimingStats {
  const out = emptyTiming();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<TimingStats>;
  if (r.bestByNight && typeof r.bestByNight === 'object') {
    for (const night of [1, 2, 3, 4, 5, 6, 7]) {
      const v = finitePositive((r.bestByNight as Record<string, unknown>)[String(night)]);
      if (v !== null && v > 0) out.bestByNight[String(night)] = Math.round(v);
    }
  }
  const full = finitePositive(r.bestFullRun);
  if (full !== null && full > 0) out.bestFullRun = Math.round(full);
  const total = finitePositive(r.totalPlayMs);
  if (total !== null) out.totalPlayMs = Math.round(total);
  const chain = finitePositive(r.chain);
  const chainLast = finitePositive(r.chainLast);
  const maxChain = finitePositive(r.maxChain);
  out.chain = Math.min(6, Math.floor(chain ?? 0));
  out.chainLast = Math.min(6, Math.floor(chainLast ?? 0));
  out.maxChain = Math.min(6, Math.max(out.chain, Math.floor(maxChain ?? 0)));
  out.badgeSix = r.badgeSix === true || out.maxChain >= 6;
  const fullRuns = finitePositive(r.fullRuns);
  out.fullRuns = Math.floor(fullRuns ?? 0);
  const updated = finitePositive(r.updatedAt);
  out.updatedAt = Math.round(updated ?? 0);
  return out;
}

export function parseTiming(raw: string | null | undefined): TimingStats {
  if (!raw) return emptyTiming();
  try {
    return normalizeTiming(JSON.parse(raw));
  } catch {
    return emptyTiming();
  }
}

export function loadTiming(): TimingStats {
  try {
    if (typeof localStorage === 'undefined') return emptyTiming();
    return parseTiming(profileGet(TIMING_KEY));
  } catch {
    return emptyTiming();
  }
}

export function saveTiming(stats: TimingStats): void {
  try {
    if (typeof localStorage !== 'undefined') profileSet(TIMING_KEY, JSON.stringify(normalizeTiming(stats)));
  } catch {
    /* ignore */
  }
}

/** Enregistre le temps d'une nuit ; retourne le nouveau record et si c'est un record personnel. */
export function recordNightTiming(stats: TimingStats, night: number, ms: number, now = Date.now()): { stats: TimingStats; best: boolean; previous: number | null } {
  const next = normalizeTiming(stats);
  const key = String(night);
  const rounded = Math.max(0, Math.round(ms));
  if (!(night >= 1 && night <= 7) || rounded <= 0) return { stats: next, best: false, previous: next.bestByNight[key] ?? null };
  const prev = next.bestByNight[key] ?? null;
  const best = prev === null || rounded < prev;
  if (best) next.bestByNight[key] = rounded;
  if (night <= 6) {
    // Suite « six nuits bouclées d'affilée » : il faut enchaîner 1, 2, 3, 4, 5, 6.
    if (next.chainLast === night && next.chain > 0) {
      // Même nuit rejouée : la suite ne progresse pas et ne casse pas.
    } else if (next.chainLast === night - 1 || (night === 1 && next.chainLast !== 1)) {
      next.chain = Math.min(6, next.chain + 1);
      next.chainLast = night;
    } else {
      next.chain = 1;
      next.chainLast = night;
    }
    next.maxChain = Math.max(next.maxChain, next.chain);
    if (next.chain >= 6) next.badgeSix = true;
  }
  next.updatedAt = now;
  return { stats: next, best, previous: prev };
}

/** Enregistre une partie complète (nuits 1 à 6 terminées jusqu'à une fin). */
export function recordFullRunTiming(stats: TimingStats, ms: number, now = Date.now()): { stats: TimingStats; best: boolean; previous: number | null } {
  const next = normalizeTiming(stats);
  const rounded = Math.max(0, Math.round(ms));
  const prev = next.bestFullRun;
  const best = rounded > 0 && (prev === null || rounded < prev);
  if (rounded > 0 && best) next.bestFullRun = rounded;
  next.fullRuns += 1;
  next.updatedAt = now;
  return { stats: next, best, previous: prev };
}

export function addPlayTime(stats: TimingStats, ms: number, now = Date.now()): TimingStats {
  const next = normalizeTiming(stats);
  if (Number.isFinite(ms) && ms > 0) {
    next.totalPlayMs += Math.round(ms);
    next.updatedAt = now;
  }
  return next;
}

/** Formate un temps en MM:SS (ou H:MM:SS au-delà d'une heure). */
export function formatChrono(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Libellé d'un record de nuit pour le menu (« N1 04:32 » ou « — »). */
export function nightRecordLabel(stats: TimingStats, night: number): string {
  const v = stats.bestByNight[String(night)];
  return typeof v === 'number' ? formatChrono(v) : '—';
}

/** Meilleur temps de partie complète formaté, ou « — ». */
export function fullRunLabel(stats: TimingStats): string {
  return typeof stats.bestFullRun === 'number' ? formatChrono(stats.bestFullRun) : '—';
}

/** Temps total joué formaté (ex. « 3 h 12 min »). */
export function totalPlayLabel(stats: TimingStats): string {
  const totalMin = Math.floor(stats.totalPlayMs / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`;
  if (totalMin > 0) return `${m} min`;
  return `${Math.floor(stats.totalPlayMs / 1000)} s`;
}
