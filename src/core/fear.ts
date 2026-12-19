/**
 * v4.4 — LA PRÉSENCE : peur progressive par palier.
 *
 * La peur monte avec les nuits (1–2 calme, 3–4 tendu, 5–6 panique) et avec
 * l'emprise de la silhouette. Elle ne bloque jamais une action : elle change
 * l'ambiance visuelle, le plancher sonore et la vitesse de frappe.
 */
import type { GameState } from './types';

export type FearTier = 'calme' | 'tendu' | 'panique';

export interface FearState {
  night: number;
  emprise: number;
  /** 0 = calme, 1 = tendu, 2 = panique. */
  score: number;
  tier: FearTier;
  /** Uppercase label for the HUD. */
  label: string;
  /** Multiplier applied to Typewriter / call line speed. */
  typingSpeed: number;
  /** Minimum tension fed to Audio.setTension (0..1). */
  tensionFloor: number;
  /** CSS class suffix: calm | tense | panic. */
  visual: 'calm' | 'tense' | 'panic';
}

export const FEAR_TIERS: Record<FearTier, { label: string; typingSpeed: number; tensionFloor: number; visual: FearState['visual'] }> = {
  calme: { label: 'CALME', typingSpeed: 1, tensionFloor: 0.12, visual: 'calm' },
  tendu: { label: 'TENDU', typingSpeed: 1.12, tensionFloor: 0.34, visual: 'tense' },
  panique: { label: 'PANIQUE', typingSpeed: 1.26, tensionFloor: 0.58, visual: 'panic' },
};

const TIER_NAMES: FearTier[] = ['calme', 'tendu', 'panique'];

function empriseOf(state: GameState): number {
  const raw = state.flags.presence_emprise;
  return typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, raw) : 0;
}

/** Night sets the base tier; emprise >= 2 then >= 4 can raise it earlier. */
export function fearScore(night: number, emprise = 0): number {
  const n = Math.min(6, Math.max(1, Math.floor(night)));
  const nightScore = n <= 2 ? 0 : n <= 4 ? 1 : 2;
  const empriseScore = emprise >= 4 ? 2 : emprise >= 2 ? 1 : 0;
  return Math.max(nightScore, empriseScore);
}

export function fearState(night: number, emprise = 0): FearState {
  const score = fearScore(night, emprise);
  const tier = TIER_NAMES[score];
  const def = FEAR_TIERS[tier];
  return {
    night,
    emprise,
    score,
    tier,
    label: def.label,
    typingSpeed: def.typingSpeed,
    tensionFloor: def.tensionFloor,
    visual: def.visual,
  };
}

export function fearForState(state: GameState): FearState {
  return fearState(state.night, empriseOf(state));
}

/** Typewriter / dialogue / desktop text speed with the fear multiplier. */
export function fearTypingSpeed(baseSpeed: number, state: GameState | null | undefined): number {
  const base = Number.isFinite(baseSpeed) ? Math.max(0.5, baseSpeed) : 1;
  if (!state) return base;
  const mult = fearForState(state).typingSpeed;
  return Math.min(8, +(base * mult).toFixed(4));
}
