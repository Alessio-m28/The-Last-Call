/**
 * Haptic feedback helpers (v4.2). `navigator.vibrate` does not exist on most
 * desktop browsers: every call checks the API and the player's setting first.
 */

export const VIBRATION_PATTERNS = {
  ring_normal: [220, 120, 220],
  ring_odd: [120, 180, 120],
  ring_urgent: [60, 70, 60, 70, 160],
  ring_impossible: [300, 80, 60, 80, 300],
  pickup: [25],
  hangup: [18],
  scare: [40, 60, 30],
  report: [30, 40, 30],
} as const;

export type VibrationKind = keyof typeof VIBRATION_PATTERNS;

export interface VibrationNavigator {
  vibrate?: (pattern: number | number[]) => boolean;
}

export function vibrationSupported(nav: VibrationNavigator | undefined = typeof navigator === 'undefined' ? undefined : (navigator as VibrationNavigator)): boolean {
  return !!nav && typeof nav.vibrate === 'function';
}

/** Returns true only when the device really accepted the vibration call. */
export function vibrate(nav: VibrationNavigator | undefined, kind: VibrationKind, enabled: boolean): boolean {
  if (!enabled || !nav || typeof nav.vibrate !== 'function') return false;
  try {
    return nav.vibrate([...VIBRATION_PATTERNS[kind]]) !== false;
  } catch {
    return false;
  }
}

export function stopVibration(nav: VibrationNavigator | undefined): void {
  if (!nav || typeof nav.vibrate !== 'function') return;
  try {
    nav.vibrate(0);
  } catch {
    /* ignore */
  }
}

export function vibrationKindForRing(mode: string): VibrationKind {
  if (mode === 'odd') return 'ring_odd';
  if (mode === 'urgent') return 'ring_urgent';
  if (mode === 'impossible') return 'ring_impossible';
  return 'ring_normal';
}
