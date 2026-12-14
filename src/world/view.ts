import Phaser from 'phaser';
import type { GameState } from '../core/types';
import { TILE } from './art';
import { WorldBridge, WorldScene, type WorldCallbacks } from './scene';

export class WorldView {
  private game: Phaser.Game | null = null;

  constructor(
    private container: HTMLElement,
    private callbacks: WorldCallbacks,
  ) {
    window.addEventListener('resize', this.onResize);
  }

  /**
   * Phaser's FIT mode can keep the old display scale after a viewport change
   * (orientation, fullscreen, devtools). Recompute the canvas bounds so touch
   * and mouse coordinates keep matching the world.
   */
  private onResize = (): void => {
    if (!this.game) return;
    const sm = this.game.scale;
    sm.getParentBounds();
    sm.updateScale();
    sm.updateBounds();
    const b = sm.canvasBounds;
    if (b.width > 0 && b.height > 0) {
      sm.displayScale.set(sm.baseSize.width / b.width, sm.baseSize.height / b.height);
    }
  };

  start(state: GameState, roomId: string): void {
    WorldBridge.state = state;
    WorldBridge.roomId = roomId;
    WorldBridge.spawn = null;
    WorldBridge.callbacks = this.callbacks;
    if (this.game) {
      this.enter(roomId);
      return;
    }
    this.container.classList.remove('hidden');
    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: this.container,
      width: 26 * TILE,
      height: 15 * TILE,
      backgroundColor: '#04070a',
      pixelArt: false,
      roundPixels: false,
      antialias: false,
      banner: false,
      disableContextMenu: true,
      audio: { noAudio: true },
      input: { gamepad: true },
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: 26 * TILE,
        height: 15 * TILE,
      },
      render: {
        pixelArt: false,
        antialias: false,
        antialiasGL: false,
        roundPixels: false,
        powerPreference: 'high-performance',
      },
      scene: [WorldScene],
    });
    this.game.canvas.setAttribute('aria-label', 'Monde du jeu. Touchez le sol pour marcher, les objets et les personnes pour interagir.');
    this.game.canvas.setAttribute('role', 'application');
  }

  updateState(state: GameState): void {
    WorldBridge.state = state;
    const scene = this.game?.scene.getScene('world') as WorldScene | undefined;
    if (scene) scene.setObjective(this.objective);
  }

  private objective: string | null = null;

  setRoomObjective(state: GameState, objective: string | null): void {
    this.objective = objective;
    WorldBridge.state = state;
    const scene = this.game?.scene.getScene('world') as WorldScene | undefined;
    if (scene) scene.setObjective(objective);
  }

  enter(roomId: string): void {
    WorldBridge.roomId = roomId;
    WorldBridge.spawn = null;
    const scene = this.game?.scene.getScene('world') as WorldScene | undefined;
    if (!scene) return;
    this.container.classList.remove('hidden');
    scene.scene.restart();
  }

  /** Restart the current room at an explicit spawn (used after loading a save). */
  respawn(roomId: string, spawn: { x: number; y: number } | null): void {
    WorldBridge.roomId = roomId;
    WorldBridge.spawn = spawn;
    const scene = this.game?.scene.getScene('world') as WorldScene | undefined;
    if (scene) scene.scene.restart();
  }

  setVisible(visible: boolean): void {
    // Keep the container in layout while it is hidden: display:none during
    // Phaser's boot leaves the scale manager stuck at 0 × 0.
    // Never hide the canvas with display/visibility: the WebGL surface can
    // stall the compositor when it is shown again. Overlays cover it instead.
    this.container.style.pointerEvents = visible ? 'auto' : 'none';
    if (!this.game) return;
    if (visible) {
      requestAnimationFrame(() => this.game?.loop.wake());
    } else {
      this.game.loop.sleep();
    }
  }

  destroy(): void {
    window.removeEventListener('resize', this.onResize);
    this.game?.destroy(true);
    this.game = null;
    this.container.innerHTML = '';
  }
}
