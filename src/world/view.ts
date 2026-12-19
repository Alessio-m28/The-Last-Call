import type { GameState } from '../core/types';
import { WorldController, type WorldCallbacks } from './scene';

/**
 * Thin wrapper around the 3D world controller, kept compatible with the
 * previous Phaser-backed WorldView API used by App.
 */
export class WorldView {
  private controller: WorldController | null = null;

  constructor(
    private container: HTMLElement,
    private callbacks: WorldCallbacks,
  ) {}

  start(state: GameState, roomId: string): void {
    this.container.classList.remove('hidden');
    if (this.controller) {
      this.controller.updateState(state);
      this.controller.enter(roomId);
      return;
    }
    this.controller = new WorldController(this.container, this.callbacks);
    this.controller.start(state, roomId);
  }

  updateState(state: GameState): void {
    this.controller?.updateState(state);
  }

  setRoomObjective(state: GameState, objective: string | null): void {
    this.controller?.updateState(state);
    this.controller?.setObjective(objective);
  }

  enter(roomId: string): void {
    this.container.classList.remove('hidden');
    this.controller?.enter(roomId);
  }

  /** Restart the current room at an explicit spawn (used after loading a save). */
  respawn(roomId: string, spawn: { x: number; y: number } | null): void {
    this.controller?.respawn(roomId, spawn);
  }

  /** v4.3 — rebuild the room in place (conditional props/hotspots such as the post-it). */
  refreshRoom(): void {
    this.controller?.refreshRoom();
  }

  /** v4.3 — non-blocking visual cue for a deterministic ambient event. */
  ambientCue(kind: 'door' | 'postit' | 'light' | 'phone'): void {
    this.controller?.ambientCue(kind);
  }

  /** v4.4 — cue visuel d'un signe de la silhouette (trace, froid, lumière, pas). */
  presenceCue(kind: 'trace' | 'cold' | 'light' | 'sound'): void {
    this.controller?.presenceCue(kind);
  }

  /** v4.4 — apparition brève de la silhouette dans la pièce ou à l'écran. */
  presenceAppear(label: string, here: boolean): void {
    this.controller?.presenceAppear(label, here);
  }

  /** v4.6 — deterministic performance hooks for browser tests and diagnostics. */
  debugPerfSample(fps: number): Record<string, unknown> | null {
    return this.controller ? this.controller.debugPerfSample(fps) : null;
  }

  perfStats(): Record<string, unknown> | null {
    return this.controller ? this.controller.perfStats() : null;
  }

  resetPerf(): void {
    this.controller?.resetPerf();
  }

  setVisible(visible: boolean): void {
    this.container.style.pointerEvents = visible ? 'auto' : 'none';
    this.controller?.setVisible(visible);
  }

  destroy(): void {
    this.controller?.dispose();
    this.controller = null;
    this.container.innerHTML = '';
  }
}
