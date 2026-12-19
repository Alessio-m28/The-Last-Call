/**
 * v4.6 — automatic performance governor.
 *
 * Pure, deterministic state machine used by the 3D scene. Every 2-second
 * window it receives the measured fps and decides whether to:
 *  - lower the internal render scale (0.75 .. 1.0);
 *  - switch the whole game to the automatic low-quality mode (fewer effects,
 *    lower resolution) after the scale is already at its floor;
 *  - restore high quality and raise the scale again after a long calm period.
 *
 * It never removes gameplay: only effects and resolution change.
 */

export type PerfQuality = 'high' | 'low';

export interface PerformanceGovernorOptions {
  /** 30 on phones, 60 on desktop. */
  targetFps: number;
  /** Lowest adaptive resolution multiplier. */
  minScale?: number;
  /** Consecutive slow windows before a scale step. */
  downWindows?: number;
  /** Extra slow windows at the floor before automatic low quality. */
  lowWindows?: number;
  /** Consecutive fast windows before restoring one scale step. */
  upWindows?: number;
  /** Consecutive very fast windows in auto-low before trying high again. */
  recoverWindows?: number;
}

export interface PerformanceAction {
  /** Resolution multiplier to apply to the 3D renderer. */
  scale: number;
  scaleChanged: boolean;
  /** Quality transition decided by the governor, or null. */
  qualityChange: PerfQuality | null;
  /** True while the automatic low-quality mode is active. */
  autoLow: boolean;
  /** Human-readable reason for tests and diagnostics. */
  reason: 'none' | 'downscale' | 'low-quality' | 'upscale' | 'recover-high';
}

export interface PerformanceStatus {
  targetFps: number;
  scale: number;
  autoLow: boolean;
  lowStreak: number;
  highStreak: number;
  recoverStreak: number;
  samples: number;
}

export const PERF_TARGETS = {
  mobileFps: 30,
  desktopFps: 60,
} as const;

export const PERF_DEFAULTS = {
  minScale: 0.75,
  downWindows: 2,
  lowWindows: 2,
  upWindows: 3,
  recoverWindows: 8,
  /** Below 82 % of the target the device is considered to be struggling. */
  lowRatio: 0.82,
  /** Above 97 % of the target the device has headroom. */
  highRatio: 0.97,
  /** In auto-low, only a long sustained 97 %+ period restores high quality. */
  recoverRatio: 0.97,
} as const;

export class PerformanceGovernor {
  private readonly targetFps: number;
  private readonly minScale: number;
  private readonly downWindows: number;
  private readonly lowWindows: number;
  private readonly upWindows: number;
  private readonly recoverWindows: number;
  private scale = 1;
  private lowStreak = 0;
  private highStreak = 0;
  private recoverStreak = 0;
  private autoLow = false;
  private samples = 0;

  constructor(options: PerformanceGovernorOptions) {
    const target = Number.isFinite(options.targetFps) && options.targetFps > 0 ? options.targetFps : PERF_TARGETS.mobileFps;
    this.targetFps = target;
    this.minScale = options.minScale ?? PERF_DEFAULTS.minScale;
    this.downWindows = Math.max(1, options.downWindows ?? PERF_DEFAULTS.downWindows);
    this.lowWindows = Math.max(1, options.lowWindows ?? PERF_DEFAULTS.lowWindows);
    this.upWindows = Math.max(1, options.upWindows ?? PERF_DEFAULTS.upWindows);
    this.recoverWindows = Math.max(1, options.recoverWindows ?? PERF_DEFAULTS.recoverWindows);
  }

  /** Feed one fps measurement (one 2 s window). Invalid values are ignored. */
  sample(fps: number, targetFps = this.targetFps): PerformanceAction {
    if (!Number.isFinite(fps) || fps <= 0) return this.action('none');
    const target = Number.isFinite(targetFps) && targetFps > 0 ? targetFps : this.targetFps;
    this.samples += 1;

    if (this.autoLow) {
      // Recovery from automatic low quality: demand a long, really calm run.
      if (fps >= target * PERF_DEFAULTS.recoverRatio) this.recoverStreak += 1;
      else this.recoverStreak = 0;
      if (this.recoverStreak >= this.recoverWindows) {
        this.autoLow = false;
        this.recoverStreak = 0;
        this.highStreak = 0;
        this.lowStreak = 0;
        this.scale = Math.min(1, Math.max(this.scale, 0.8));
        return this.action('recover-high', 'high');
      }
      return this.action('none');
    }

    if (fps < target * PERF_DEFAULTS.lowRatio) {
      this.highStreak = 0;
      // Resolution floor already reached: count slow windows before dropping effects too.
      if (this.scale <= this.minScale + 0.0001) {
        this.lowStreak += 1;
        if (this.lowStreak >= this.lowWindows) {
          this.autoLow = true;
          this.lowStreak = 0;
          this.recoverStreak = 0;
          return this.action('low-quality', 'low');
        }
        return this.action('none');
      }
      this.lowStreak += 1;
      if (this.lowStreak >= this.downWindows) {
        this.lowStreak = 0;
        this.scale = Math.max(this.minScale, +(this.scale * 0.9).toFixed(4));
        return this.action('downscale');
      }
      return this.action('none');
    }

    if (fps > target * PERF_DEFAULTS.highRatio) {
      this.highStreak += 1;
      this.lowStreak = 0;
      if (this.highStreak >= this.upWindows) {
        this.highStreak = 0;
        if (this.scale < 1 - 0.0001) {
          this.scale = Math.min(1, +(this.scale + 0.05).toFixed(4));
          return this.action('upscale');
        }
      }
      return this.action('none');
    }

    // In the dead band: forget transient streaks.
    this.lowStreak = 0;
    this.highStreak = 0;
    return this.action('none');
  }

  /** Current target and state (for diagnostics). */
  status(): PerformanceStatus {
    return {
      targetFps: this.targetFps,
      scale: this.scale,
      autoLow: this.autoLow,
      lowStreak: this.lowStreak,
      highStreak: this.highStreak,
      recoverStreak: this.recoverStreak,
      samples: this.samples,
    };
  }

  reset(): void {
    this.scale = 1;
    this.lowStreak = 0;
    this.highStreak = 0;
    this.recoverStreak = 0;
    this.autoLow = false;
    this.samples = 0;
  }

  private action(reason: PerformanceAction['reason'], qualityChange: PerfQuality | null = null): PerformanceAction {
    return {
      scale: this.scale,
      scaleChanged: reason === 'downscale' || reason === 'upscale' || reason === 'recover-high',
      qualityChange,
      autoLow: this.autoLow,
      reason,
    };
  }
}
