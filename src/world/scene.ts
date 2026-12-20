/**
 * First-person 3D world controller.
 *
 * Replaces the old top-down Phaser scene: mouse-look, WASD/ZQSD movement with
 * sprint and crouch, smooth acceleration, circle-vs-geometry collisions,
 * crosshair interactions, objective compass, touch controls, gamepad support
 * and all the horror beats (entity, blackouts, lightning, bloody floor).
 */
import { Audio } from '../core/audio';
import { PERFORMANCE_TARGETS, stepSoundFor } from '../core/audio-model';
import { PerformanceGovernor } from '../core/performance';
import type { GameState } from '../core/types';
import { h, isTouch } from '../core/util';
import { getLocale, t } from '../core/i18n';
import { ROOMS, type RoomDef } from './rooms';
import { buildMarkerMesh, buildRoom, type BuiltRoom, type DoorRuntime, type HotspotRuntime, type RoomLightDef } from './rooms3d';
import { Renderer3D, type FrameParams, type RenderLight, type SkinnedDraw } from './renderer3d';
import { CHAR_BONES, createCharState, poseCharacter, type CharAnimState } from './characters3d';

export type ScareKind = 'entity' | 'blackout' | 'blood';

export interface WorldCallbacks {
  onAction: (action: string) => void;
  onMessage: (text: string) => void;
  onRoom: (roomId: string) => void;
  onNear: (label: string | null) => void;
  /** Optional horror hook. Older hosts can ignore it. */
  onScare?: (kind: ScareKind) => void;
  /** v4.6 — automatic quality governor asks the host to lower/restore effects. */
  onAutoQuality?: (quality: 'low' | 'high') => void;
}

const PLAYER_R = 0.27;
const EYE_STAND = 1.64;
const EYE_CROUCH = 1.06;
const WALK_SPEED = 2.55;
const RUN_SPEED = 4.3;
const CROUCH_SPEED = 1.35;
const BASE_FOV = (68 * Math.PI) / 180;
const MAX_PITCH = 1.36;
/** Pale figure gait: one quick lunge, then a frozen pause, repeated. */
const ENT_CYCLE = 0.9;
const ENT_LUNGE = 0.36;
const ENT_SPEED = 3.4;
const ENT_START_DELAY = 0.45;
const ENT_SCARE_DIST = 5.2;

/** v4.0 — one atmosphere per night: fog, density, exposure, bloom and flashlight tint. */
interface NightMood {
  fog: [number, number, number];
  density: number;
  ambient: number;
  exposure: number;
  bloom: number;
  flash: [number, number, number];
  stressLift: number;
}
const NIGHT_MOODS: Record<number, NightMood> = {
  1: { fog: [0.006, 0.01, 0.014], density: 0.026, ambient: 1.06, exposure: 1.3, bloom: 0.62, flash: [1.0, 0.92, 0.8], stressLift: 0.6 },
  2: { fog: [0.005, 0.011, 0.017], density: 0.03, ambient: 1.0, exposure: 1.28, bloom: 0.62, flash: [0.95, 0.93, 0.86], stressLift: 0.65 },
  3: { fog: [0.009, 0.011, 0.009], density: 0.034, ambient: 0.96, exposure: 1.24, bloom: 0.58, flash: [0.98, 0.95, 0.82], stressLift: 0.72 },
  4: { fog: [0.015, 0.009, 0.007], density: 0.037, ambient: 0.9, exposure: 1.22, bloom: 0.62, flash: [1.0, 0.88, 0.74], stressLift: 0.8 },
  5: { fog: [0.01, 0.007, 0.013], density: 0.044, ambient: 0.82, exposure: 1.18, bloom: 0.68, flash: [0.9, 0.9, 0.98], stressLift: 0.9 },
  6: { fog: [0.018, 0.006, 0.006], density: 0.052, ambient: 0.76, exposure: 1.16, bloom: 0.72, flash: [1.0, 0.82, 0.78], stressLift: 1.0 },
};
function nightMood(night: number): NightMood {
  return NIGHT_MOODS[Math.max(1, Math.min(6, night))] ?? NIGHT_MOODS[1];
}

interface Focus {
  kind: 'hotspot' | 'door';
  label: string;
  action?: string;
  door?: DoorRuntime;
  x: number;
  z: number;
}

function rrange(a: number, b: number): number {
  return a + Math.random() * (b - a);
}

function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function blockedSelector(): Element | null {
  return document.querySelector('.ending, #finale, .nightcard, .dlg-layer, .modal-layer, .cine, .prologue, .screen');
}

export class WorldController {
  private renderer: Renderer3D | null = null;
  private state: GameState | null = null;
  private roomId = 'salle';
  private room!: RoomDef;
  private built!: BuiltRoom;
  private builtSig = '';
  private visible = false;
  private running = false;
  private disposed = false;
  private raf = 0;
  private lastTs = 0;
  private now = 0;
  // v4.2 — lightweight performance governor and diagnostics.
  private renderScale = 1;
  private perfWindow = 0;
  private perfFrames = 0;
  private perfAccum = 0;
  private perfFps = 60;
  private governor: PerformanceGovernor;

  // DOM overlay
  private canvas!: HTMLCanvasElement;
  private promptEl!: HTMLElement;
  private promptLabel!: HTMLElement;
  private promptKey!: HTMLElement;
  private crosshairEl!: HTMLElement;
  private compassEl!: HTMLElement;
  private compassPip!: HTMLElement;
  private compassDist!: HTMLElement;
  private lockHintEl!: HTMLElement;
  private fadeEl!: HTMLElement;
  private touchEl!: HTMLElement;
  private lookEl!: HTMLElement;
  /** v4.4 — apparition non bloquante de la silhouette entre deux pièces. */
  private presenceEl!: HTMLElement;
  private presenceTextEl!: HTMLElement;
  private presenceTimer = 0;
  private stickEl!: HTMLElement;
  private stickKnob!: HTMLElement;
  private runBtn!: HTMLElement;
  private lightBtn!: HTMLElement;
  private useBtn!: HTMLElement;
  private touchMode = false;

  // Player state
  private px = 13;
  private pz = 8;
  private yaw = 0;
  private pitch = 0;
  private velX = 0;
  private velZ = 0;
  private eyeY = EYE_STAND;
  private crouchAmt = 0;
  private bobPhase = 0;
  private bobAmp = 0;
  private fovCur = BASE_FOV;
  private rollCur = 0;
  private stepAccum = 0;
  private movingSpeed = 0;
  private sprinting = false;
  private shakeUntil = 0;
  private shakeDur = 1;
  private shakeAmp = 0;

  // Input
  private keys = new Set<string>();
  /** Printed letters of the keys held down (lowercase). Covers QWERTZ, where Z sits on the QWERTY Y slot. */
  private letters = new Set<string>();
  private locked = false;
  private dragging = false;
  private dragMoved = 0;
  private dragStart = 0;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private touchRun = false;
  private flashOn = true;
  private stickActive = false;
  private stickPointer = -1;
  private stickX = 0;
  private stickY = 0;
  private lookPointer = -1;
  private lookX = 0;
  private lookY = 0;
  private padInteractPrev = false;
  private padSprintPrev = false;
  private interactBlockedUntil = 0;

  // Simulation
  private focus: Focus | null = null;
  private lastNear: string | null = null;
  private transitioning = false;
  private blockStart = 0;
  private lastBlocked = false;
  private objectiveId: string | null = null;
  private marker: { x: number; y: number; z: number } | null = null;

  // Timers (ms, performance.now()).
  private nextBlackoutAt = Infinity;
  private blackoutUntil = 0;
  /** v4.3 — short light flare when an ambient cue lights a room by itself. */
  private ambientFlashUntil = 0;
  private nextLightningAt = Infinity;
  private lightningUntil = 0;
  /** v5.1 — lissé 0..1 de la proximité de la silhouette (post-traitement de peur). */
  private fearProx = 0;
  private nextEntityAt = Infinity;
  private entityActive = false;
  private entitySeenOnce = false;
  private entX = 0;
  private entZ = 0;
  private entYaw = 0;
  private entGait = 0;
  private entT = 0;

  // Character animation runtime (skinning matrices + smoothed look/talk state).
  private charStates = new Map<string, CharAnimState>();
  private charBones = new Map<string, Float32Array>();
  private talkTarget: string | null = null;

  private resizeObs: ResizeObserver | null = null;
  private dtCur = 0.016;
  private flashYaw = 0;
  private flashPitch = 0;

  constructor(
    private container: HTMLElement,
    private callbacks: WorldCallbacks,
  ) {
    this.touchMode = isTouch();
    this.governor = new PerformanceGovernor({
      targetFps: this.touchMode ? PERFORMANCE_TARGETS.mobileFps : PERFORMANCE_TARGETS.desktopFps,
    });
    this.buildDom();
    try {
      this.renderer = new Renderer3D(this.canvas);
      this.canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.callbacks.onMessage(t('Le rendu 3D a été interrompu par le navigateur.', 'The browser interrupted 3D rendering.'));
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : t('WebGL 2 indisponible', 'WebGL 2 unavailable');
      this.showFatal(message);
    }
    this.bindEvents();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObs = new ResizeObserver(() => this.resize());
      this.resizeObs.observe(this.container);
    }
    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__TLC_WORLD__ = this;
    }
  }

  // ── DOM ──────────────────────────────────────────────────────────────────

  private buildDom(): void {
    this.container.innerHTML = '';
    this.canvas = h('canvas', { class: 'w3d-canvas', tabindex: '0' }) as HTMLCanvasElement;
    this.canvas.setAttribute('role', 'application');
    this.canvas.setAttribute('aria-label', t('Monde du jeu en 3D. Utilisez ZQSD ou WASD pour marcher, la souris pour regarder et E pour interagir.', '3D game world. Use WASD or ZQSD to walk, the mouse to look and E to interact.'));
    this.lookEl = h('div', { class: 'w3d-look hidden', 'aria-hidden': 'true' });
    this.crosshairEl = h('div', { class: 'w3d-crosshair', 'aria-hidden': 'true' });
    this.promptKey = h('kbd', { text: this.touchMode ? t('UTILISER', 'USE') : 'E' });
    this.promptLabel = h('span', { class: 'w3d-prompt__label' });
    this.promptEl = h('div', { class: 'w3d-prompt hidden' }, [this.promptKey, this.promptLabel]);
    this.compassPip = h('b', { class: 'w3d-compass__pip' });
    this.compassDist = h('span', { class: 'w3d-compass__dist' });
    this.compassEl = h('div', { class: 'w3d-compass hidden', 'aria-hidden': 'true' }, [
      h('i', { class: 'w3d-compass__track' }),
      this.compassPip,
      this.compassDist,
    ]);
    this.lockHintEl = h('div', { class: 'w3d-lockhint hidden', text: t('Cliquez pour regarder autour de vous', 'Click to look around') });
    const ui = h('div', { class: 'w3d-ui' }, [this.compassEl, this.crosshairEl, this.promptEl, this.lockHintEl]);

    this.stickKnob = h('i', { class: 'w3d-stick__knob' });
    this.stickEl = h('div', { class: 'w3d-stick', 'aria-label': t('Se déplacer', 'Move') }, [this.stickKnob]);
    this.lightBtn = h('button', { class: 'w3d-round w3d-round--light', type: 'button', 'aria-label': t('Lampe torche', 'Flashlight'), text: t('LAMPE', 'LIGHT') });
    this.runBtn = h('button', { class: 'w3d-round w3d-round--run', type: 'button', 'aria-label': t('Courir', 'Run'), text: t('COURIR', 'RUN') });
    this.useBtn = h('button', { class: 'w3d-use', type: 'button', 'aria-label': t('Interagir', 'Interact'), text: t('UTILISER', 'USE') });
    this.touchEl = h('div', { class: 'w3d-touch hidden' }, [
      this.stickEl,
      h('div', { class: 'w3d-touchbtns' }, [this.lightBtn, this.runBtn, this.useBtn]),
    ]);
    this.fadeEl = h('div', { class: 'w3d-fade', 'aria-hidden': 'true' });
    this.presenceTextEl = h('span', { class: 'presence-apparition__label' });
    this.presenceEl = h('div', { class: 'presence-apparition hidden', 'aria-hidden': 'true' }, [
      h('img', { class: 'presence-apparition__img', src: `${import.meta.env.BASE_URL}art/v3-entity.jpg`, alt: '' }),
      this.presenceTextEl,
    ]);

    this.container.append(this.canvas, this.lookEl, ui, this.touchEl, this.presenceEl, this.fadeEl);
    if (this.touchMode) {
      this.touchEl.classList.remove('hidden');
      this.lookEl.classList.remove('hidden');
    }
  }

  private showFatal(message: string): void {
    const el = h('div', { class: 'w3d-error', role: 'alert' }, [
      h('strong', { text: t('Rendu 3D indisponible', '3D rendering unavailable') }),
      h('span', { text: t(`Ce navigateur n'a pas pu démarrer WebGL 2 (${message}). Mettez à jour le navigateur ou activez l'accélération matérielle.`, `This browser could not start WebGL 2 (${message}). Update the browser or enable hardware acceleration.`) }),
    ]);
    this.container.appendChild(el);
  }

  // ── lifecycle ────────────────────────────────────────────────────────────

  start(state: GameState, roomId: string): void {
    this.state = state;
    this.roomId = ROOMS[roomId] ? roomId : 'salle';
    this.visible = true;
    if (!this.renderer) return;
    this.resize();
    this.rebuild(null, true);
    this.running = true;
    this.lastTs = 0;
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.frame);
  }

  updateState(state: GameState): void {
    const prevNight = this.state?.night;
    this.state = state;
    if (!this.renderer || !this.built) return;
    const sig = this.stateSignature();
    if (sig !== this.builtSig) {
      // Room rules changed (new night, unlocked door, gore setting…): rebuild
      // without moving the player unless the night itself changed.
      const keep = prevNight === state.night && this.visible;
      this.rebuild(null, keep);
    }
    if (state.flags.quality === 'low' || prevNight !== state.night) this.resize();
  }

  setObjective(id: string | null): void {
    this.objectiveId = id;
    this.updateMarker();
  }

  enter(roomId: string): void {
    if (!this.renderer) return;
    this.transitionTo(ROOMS[roomId] ? roomId : 'salle', null);
  }

  respawn(roomId: string, spawn: { x: number; y: number } | null): void {
    if (!this.renderer) return;
    const id = ROOMS[roomId] ? roomId : 'salle';
    if (!this.visible) {
      this.roomId = id;
      this.rebuild(spawn ? { x: spawn.x, z: spawn.y } : null, false);
      return;
    }
    this.transitionTo(id, spawn ? { x: spawn.x, z: spawn.y } : null, false);
  }

  /** v4.3 — rebuild the current room at the same position (e.g. a post-it just appeared). */
  refreshRoom(): void {
    if (!this.renderer || !this.built) return;
    this.rebuild(null, true);
  }

  /** v4.3 — visual side of a deterministic ambient event (light flare, door slam shake). */
  ambientCue(kind: 'door' | 'postit' | 'light' | 'phone'): void {
    if (!this.renderer || !this.visible) return;
    if (kind === 'light') {
      this.ambientFlashUntil = performance.now() + 1700;
    } else if (kind === 'door') {
      this.shakeUntil = performance.now() + 420;
      this.shakeDur = 0.42;
      this.shakeAmp = 0.04;
    }
  }

  /** v4.4 — cue visuel d'un signe laissé par la silhouette (lumière, froid, pas). */
  presenceCue(kind: 'trace' | 'cold' | 'light' | 'sound'): void {
    if (!this.renderer || !this.visible) return;
    const now = performance.now();
    if (kind === 'light') {
      this.ambientFlashUntil = now + 1900;
    } else if (kind === 'sound' || kind === 'trace') {
      this.shakeUntil = now + 380;
      this.shakeDur = 0.38;
      this.shakeAmp = kind === 'sound' ? 0.032 : 0.018;
    }
  }

  /** v4.4 — apparition brève et non bloquante de la silhouette (DOM + lueur). */
  presenceAppear(label: string, here: boolean): void {
    if (!this.renderer || !this.visible) return;
    this.presenceTextEl.textContent = getLocale() === 'en' ? (here ? `She is in the room — ${label}` : `She has just come in — ${label}`) : (here ? `Elle est dans la pièce — ${label}` : `Elle vient d’entrer — ${label}`);
    this.presenceEl.classList.toggle('here', here);
    this.presenceEl.classList.remove('hidden', 'show');
    void this.presenceEl.offsetWidth;
    this.presenceEl.classList.add('show');
    this.ambientFlashUntil = performance.now() + 1200;
    window.clearTimeout(this.presenceTimer);
    this.presenceTimer = window.setTimeout(() => {
      this.presenceEl.classList.remove('show');
      this.presenceEl.classList.add('hidden');
    }, 2100);
  }

  setVisible(visible: boolean): void {
    if (this.visible === visible) return;
    this.visible = visible;
    if (!visible) {
      this.releaseLock();
      this.clearInput();
      this.setPrompt(null);
      this.callbacks.onNear(null);
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      Audio.setEntityProximity(0);
      this.audioSuspend(false);
      return;
    }
    this.audioSuspend(true);
    this.lastTs = 0;
    this.blockStart = 0;
    if (this.running && !this.raf) this.raf = requestAnimationFrame(this.frame);
    this.resize();
  }

  private audioSuspend(on: boolean): void {
    if (on) Audio.setRain(this.built?.rain ?? false);
    else Audio.setRain(false);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.releaseLock();
    this.unbindEvents();
    this.resizeObs?.disconnect();
    this.resizeObs = null;
    this.renderer?.dispose();
    this.renderer = null;
    this.container.innerHTML = '';
  }

  private stateSignature(): string {
    const s = this.state;
    if (!s) return '';
    return [
      s.night,
      s.flags.after_incident ? 1 : 0,
      s.flags['unlock:repos'] ? 1 : 0,
      s.flags['unlock:technique'] ? 1 : 0,
      s.flags[`presence_sign:${this.roomId}`] ?? '',
      s.flags[`presence_sign_night:${this.roomId}`] ?? '',
      s.flags.presence_comprise ? 1 : 0,
      document.body.classList.contains('gore-off') ? 1 : 0,
    ].join('|');
  }

  private resize(): void {
    if (!this.renderer) return;
    const w = this.container.clientWidth || window.innerWidth;
    const hgt = this.container.clientHeight || window.innerHeight;
    if (w < 2 || hgt < 2) return;
    const low = this.state?.flags.quality === 'low';
    // Normal mode keeps the full look; mobile caps the internal resolution and
    // the adaptive governor only lowers it when the device cannot keep up.
    const touch = this.touchMode;
    const dprCap = low ? 0.66 : touch ? 1.25 : 1.5;
    const baseScale = Math.min(window.devicePixelRatio || 1, dprCap);
    const adaptive = low ? 1 : Math.min(1, Math.max(0.75, this.renderScale));
    const scale = baseScale * adaptive;
    let pw = w * scale;
    let ph = hgt * scale;
    const maxPixels = low ? 0.7e6 : touch ? 1.45e6 : 2.4e6;
    if (pw * ph > maxPixels) {
      const k = Math.sqrt(maxPixels / (pw * ph));
      pw *= k;
      ph *= k;
    }
    this.renderer.setSize(pw, ph);
  }

  /** v4.6 — feed one fps window to the pure governor and apply its decision. */
  private applyPerfSample(fps: number): void {
    const target = this.touchMode ? PERFORMANCE_TARGETS.mobileFps : PERFORMANCE_TARGETS.desktopFps;
    const action = this.governor.sample(fps, target);
    if (action.scaleChanged) {
      this.renderScale = action.scale;
      this.resize();
    }
    if (action.qualityChange && this.callbacks.onAutoQuality) {
      this.callbacks.onAutoQuality(action.qualityChange);
    }
  }

  /** v4.2 — measure real frame time; v4.6 delegates decisions to the governor. */
  private trackPerformance(frameMs: number): void {
    if (frameMs <= 0 || frameMs > 250) return;
    if (!this.perfWindow) this.perfWindow = this.now;
    this.perfFrames += 1;
    this.perfAccum += frameMs;
    if (this.now - this.perfWindow < 2000) return;
    const fps = 1000 / (this.perfAccum / Math.max(1, this.perfFrames));
    this.perfFps = fps;
    this.perfWindow = this.now;
    this.perfFrames = 0;
    this.perfAccum = 0;
    this.applyPerfSample(fps);
  }

  /** v4.6 — deterministic hook for browser tests and the dev console. */
  debugPerfSample(fps: number): Record<string, unknown> {
    this.applyPerfSample(fps);
    return this.perfStats();
  }

  /** v4.6 — reset the governor (tests switching the automatic quality off/on). */
  resetPerf(): void {
    this.governor.reset();
    this.renderScale = 1;
    this.resize();
  }

  perfStats(): Record<string, unknown> {
    const w = this.container.clientWidth || window.innerWidth;
    const hgt = this.container.clientHeight || window.innerHeight;
    const r = this.renderer;
    const gov = this.governor.status();
    return {
      fps: +this.perfFps.toFixed(1),
      targetFps: this.touchMode ? PERFORMANCE_TARGETS.mobileFps : PERFORMANCE_TARGETS.desktopFps,
      renderWidth: r?.pixelWidth ?? 0,
      renderHeight: r?.pixelHeight ?? 0,
      cssWidth: w,
      cssHeight: hgt,
      dpr: +(window.devicePixelRatio || 1).toFixed(2),
      adaptiveScale: +this.renderScale.toFixed(2),
      touch: this.touchMode,
      lowQuality: this.state?.flags.quality === 'low',
      hdr: !!r?.hdr,
      lowAtlas: !!r?.lowAtlas,
      governor: gov,
      autoLow: gov.autoLow,
    };
  }

  private transitionTo(roomId: string, spawn: { x: number; z: number } | null, fade = true): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.releaseLock();
    this.clearInput();
    this.setPrompt(null);
    const finish = () => {
      this.roomId = roomId;
      this.rebuild(spawn, false);
      requestAnimationFrame(() => {
        this.fadeEl.style.opacity = '0';
        window.setTimeout(() => {
          this.transitioning = false;
        }, 250);
      });
    };
    if (!fade || !this.visible) {
      finish();
      return;
    }
    this.fadeEl.style.transition = 'opacity 0.22s linear';
    this.fadeEl.style.opacity = '1';
    window.setTimeout(finish, 230);
  }

  private rebuild(spawn: { x: number; z: number } | null, keepPos: boolean): void {
    const st = this.state;
    if (!st || !this.renderer) return;
    const prevX = this.px;
    const prevZ = this.pz;
    const prevYaw = this.yaw;
    const prevBuilt = this.built;
    this.room = ROOMS[this.roomId] ?? ROOMS.salle;
    this.built = buildRoom(this.room, st, st.night);
    this.builtSig = this.stateSignature();
    this.renderer.setGeometry(this.built.staticMesh, this.built.decalMesh);
    this.renderer.setCharacters(this.built.characters);
    this.renderer.setSize(this.renderer.pixelWidth, this.renderer.pixelHeight);
    for (const key of [...this.charStates.keys()]) {
      if (!this.built.characters.some((c) => c.key === key)) {
        this.charStates.delete(key);
        this.charBones.delete(key);
      }
    }
    this.talkTarget = null;

    let sx = spawn ? spawn.x : this.room.spawn.x;
    let sz = spawn ? spawn.z : this.room.spawn.y;
    if (keepPos && prevBuilt) {
      sx = prevX;
      sz = prevZ;
    }
    this.px = sx;
    this.pz = sz;
    if (this.collides(this.px, this.pz)) {
      const free = this.findFreeSpot(sx, sz);
      this.px = free.x;
      this.pz = free.z;
    }
    if (keepPos && prevBuilt) {
      this.yaw = prevYaw;
    } else {
      const dx = this.built.centroid.x - this.px;
      const dz = this.built.centroid.z - this.pz;
      this.yaw = Math.atan2(dx, -dz);
      this.pitch = 0;
      this.velX = 0;
      this.velZ = 0;
      this.bobAmp = 0;
      this.bobPhase = 0;
      this.fovCur = BASE_FOV;
      this.rollCur = 0;
      this.crouchAmt = 0;
    }
    // Reset transient room state.
    this.focus = null;
    this.lastNear = null;
    this.bloodSpotsSeen = new Set();
    const now = performance.now();
    this.now = now;
    this.nextBlackoutAt = st.night >= 4 ? now + rrange(26000, 44000) : Infinity;
    this.blackoutUntil = 0;
    this.nextLightningAt = this.built.weather === 2 ? now + rrange(7000, 14000) : Infinity;
    this.fearProx = 0;
    this.lightningUntil = 0;
    this.entityActive = false;
    this.entitySeenOnce = false;
    this.nextEntityAt = this.built.entitySpawn ? now + rrange(9000, 16000) : Infinity;
    this.entX = this.built.entitySpawn?.x ?? 0;
    this.entZ = this.built.entitySpawn?.z ?? 0;
    this.entYaw = this.built.entitySpawn?.yaw ?? 0;
    this.entGait = 0;
    this.entT = 0;
    this.blockStart = 0;
    this.lastBlocked = false;
    this.marker = null;
    Audio.setEntityProximity(0);
    this.updateMarker();
    Audio.ambience_(this.room.ambience);
    Audio.setRain(this.built.rain);
    this.callbacks.onRoom(this.roomId);
  }

  private bloodSpotsSeen = new Set<number>();

  private updateMarker(): void {
    if (!this.renderer) return;
    let spot: { x: number; y: number; z: number } | null = null;
    const id = this.objectiveId;
    if (id && this.built) {
      const hs = this.built.hotspots.find((x) => x.id === id || x.action === id || x.action.endsWith(`:${id}`));
      if (hs) spot = { x: hs.x, y: Math.min(2.25, Math.max(1.85, hs.y + 0.55)), z: hs.z };
      if (!spot) {
        const door = this.built.doors.find((d) => d.to === id);
        if (door) spot = { x: door.x + door.nx * 0.45, y: 2.22, z: door.z + door.nz * 0.45 };
      }
      if (!spot) {
        const os = this.room.objectiveSpots?.[id];
        if (os) spot = { x: os.x, y: 2.0, z: os.y };
      }
      if (!spot) {
        const npc = this.room.npcs.find((n) => n.id === id);
        if (npc) spot = { x: npc.x, y: 2.1, z: npc.y };
      }
      if (!spot && ROOMS[id] && id !== this.roomId) {
        // Goal is another room: point to the first door on the shortest path.
        const nextHop = this.nextDoorToward(id);
        const door = nextHop ? this.built.doors.find((d) => d.to === nextHop && !d.sealed) : null;
        if (door) spot = { x: door.x + door.nx * 0.45, y: 2.22, z: door.z + door.nz * 0.45 };
      }
    }
    this.marker = spot;
    if (spot) this.renderer.setMarker(buildMarkerMesh(spot.x, spot.y, spot.z));
    else this.renderer.setMarker(null);
    if (this.compassEl) this.compassEl.classList.toggle('hidden', !spot);
  }

  /** First room to go through from the current room to reach `dest`. */
  private nextDoorToward(dest: string): string | null {
    const allowed = new Set<string>(this.state?.rooms ?? []);
    allowed.add(this.roomId);
    allowed.add(dest);
    const prev = new Map<string, string>();
    const queue: string[] = [this.roomId];
    const seen = new Set<string>([this.roomId]);
    const night = this.state?.night ?? 1;
    while (queue.length) {
      const cur = queue.shift()!;
      if (cur === dest) break;
      for (const d of ROOMS[cur]?.doors ?? []) {
        if (d.night5Sealed && night >= 5) continue;
        if (!allowed.has(d.to) || seen.has(d.to)) continue;
        seen.add(d.to);
        prev.set(d.to, cur);
        queue.push(d.to);
      }
    }
    if (!seen.has(dest)) return null;
    let cur = dest;
    let guard = 0;
    while (prev.get(cur) && prev.get(cur) !== this.roomId && guard++ < 16) cur = prev.get(cur)!;
    return cur === this.roomId ? null : cur;
  }

  // ── collision ────────────────────────────────────────────────────────────

  private collides(x: number, z: number): boolean {
    const b = this.built;
    if (!b) return false;
    const r = PLAYER_R;
    // Grid walls: circle against blocked tiles near the player.
    const tx0 = Math.floor(x - r);
    const tx1 = Math.floor(x + r);
    const tz0 = Math.floor(z - r);
    const tz1 = Math.floor(z + r);
    for (let tz = tz0; tz <= tz1; tz++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        if (tx < 0 || tz < 0 || tx >= 26 || tz >= 15 || !b.wallGrid[tz]?.[tx]) continue;
        const cx = clamp(x, tx, tx + 1);
        const cz = clamp(z, tz, tz + 1);
        const dx = x - cx;
        const dz = z - cz;
        if (dx * dx + dz * dz < r * r) return true;
      }
    }
    for (const box of b.boxes) {
      const cx = clamp(x, box.x0, box.x1);
      const cz = clamp(z, box.z0, box.z1);
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < r * r) return true;
    }
    for (const c of b.circles) {
      const dx = x - c.x;
      const dz = z - c.z;
      const rr = r + c.r;
      if (dx * dx + dz * dz < rr * rr) return true;
    }
    return false;
  }

  private findFreeSpot(x: number, z: number): { x: number; z: number } {
    if (!this.collides(x, z)) return { x, z };
    for (let rad = 0.3; rad <= 5; rad += 0.3) {
      const steps = Math.max(8, Math.ceil(rad * 12));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const nx = x + Math.cos(a) * rad;
        const nz = z + Math.sin(a) * rad;
        if (nx < 1 || nz < 1 || nx > 25 || nz > 14) continue;
        if (!this.collides(nx, nz)) return { x: nx, z: nz };
      }
    }
    const c = this.built?.centroid ?? { x: this.room.spawn.x, z: this.room.spawn.y };
    return c;
  }

  private moveWithCollisions(dx: number, dz: number): number {
    const dist = Math.hypot(dx, dz);
    if (dist < 1e-6) return 0;
    const steps = Math.max(1, Math.ceil(dist / 0.12));
    const sx = dx / steps;
    const sz = dz / steps;
    let moved = 0;
    for (let i = 0; i < steps; i++) {
      if (!this.collides(this.px + sx, this.pz + sz)) {
        this.px += sx;
        this.pz += sz;
        moved += Math.hypot(sx, sz);
      } else if (!this.collides(this.px + sx, this.pz)) {
        this.px += sx;
        moved += Math.abs(sx);
      } else if (!this.collides(this.px, this.pz + sz)) {
        this.pz += sz;
        moved += Math.abs(sz);
      }
    }
    return moved;
  }

  // ── input ────────────────────────────────────────────────────────────────

  private onKeyDown = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    if (!this.visible) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      if (!this.uiBlocked()) e.preventDefault();
    }
    this.keys.add(e.code);
    const ch = e.key.length === 1 ? e.key.toLowerCase() : '';
    if (ch >= 'a' && ch <= 'z') this.letters.add(ch);
    if (e.repeat) return;
    if (e.code === 'KeyE' || e.code === 'Enter' || ch === 'e') {
      if (!this.uiBlocked()) this.tryInteract();
    } else if (e.code === 'KeyF' || ch === 'f') {
      if (!this.uiBlocked()) this.toggleFlashlight();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.key.length === 1) this.letters.delete(e.key.toLowerCase());
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.letters.clear();
    this.dragging = false;
    this.resetStick();
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.touchMode || e.button !== 0 || !this.visible) return;
    if (this.uiBlocked() || this.transitioning) return;
    if (this.locked) {
      this.tryInteract();
      return;
    }
    this.dragging = true;
    this.dragMoved = 0;
    this.dragStart = performance.now();
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.visible || this.uiBlocked()) return;
    if (this.locked) {
      const dx = e.movementX ?? 0;
      const dy = e.movementY ?? 0;
      this.applyLook(dx, dy, 0.00215);
    } else if (this.dragging) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.dragMoved += Math.abs(dx) + Math.abs(dy);
      this.applyLook(dx, dy, 0.0032);
    }
  };

  private onMouseUp = (): void => {
    if (!this.dragging) return;
    this.dragging = false;
    const elapsed = performance.now() - this.dragStart;
    if (this.dragMoved < 4 && elapsed < 320 && this.visible && !this.uiBlocked() && !this.locked) {
      this.requestLock();
    }
  };

  private onPointerLockChange = (): void => {
    this.locked = document.pointerLockElement === this.canvas;
    if (this.locked) this.dragging = false;
    this.updateLockHint();
  };

  private onContextMenu = (e: Event): void => {
    e.preventDefault();
  };

  private applyLook(dx: number, dy: number, sens: number): void {
    this.yaw += dx * sens;
    this.pitch = clamp(this.pitch - dy * sens, -MAX_PITCH, MAX_PITCH);
  }

  private requestLock(): void {
    const el = this.canvas as HTMLCanvasElement & { requestPointerLock?: () => unknown };
    if (typeof el.requestPointerLock !== 'function') {
      this.tryInteract();
      return;
    }
    try {
      const res = el.requestPointerLock();
      if (res && typeof (res as Promise<void>).catch === 'function') {
        (res as Promise<void>).catch(() => {
          /* pointer lock refusé : le glisser-souris reste disponible */
        });
      }
    } catch {
      /* ignore */
    }
  }

  private releaseLock(): void {
    if (document.pointerLockElement === this.canvas && document.exitPointerLock) {
      try {
        document.exitPointerLock();
      } catch {
        /* ignore */
      }
    }
    this.locked = false;
  }

  private bindTouch(): void {
    // Look area.
    this.lookEl.addEventListener('pointerdown', (e) => {
      if (this.uiBlocked()) return;
      if (this.lookPointer !== -1) return;
      this.lookPointer = e.pointerId;
      this.lookX = e.clientX;
      this.lookY = e.clientY;
      try {
        this.lookEl.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      e.preventDefault();
    });
    this.lookEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.lookPointer) return;
      const dx = e.clientX - this.lookX;
      const dy = e.clientY - this.lookY;
      this.lookX = e.clientX;
      this.lookY = e.clientY;
      if (!this.uiBlocked()) this.applyLook(dx, dy, 0.0034);
      e.preventDefault();
    });
    const endLook = (e: PointerEvent) => {
      if (e.pointerId === this.lookPointer) this.lookPointer = -1;
    };
    this.lookEl.addEventListener('pointerup', endLook);
    this.lookEl.addEventListener('pointercancel', endLook);

    // Joystick.
    const updateStick = (e: PointerEvent) => {
      const rect = this.stickEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const max = rect.width * 0.36;
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const len = Math.hypot(dx, dy);
      if (len > max) {
        dx = (dx / len) * max;
        dy = (dy / len) * max;
      }
      this.stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.stickX = dx / max;
      this.stickY = -dy / max;
    };
    this.stickEl.addEventListener('pointerdown', (e) => {
      if (this.stickActive) return;
      this.stickActive = true;
      this.stickPointer = e.pointerId;
      try {
        this.stickEl.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      updateStick(e);
      e.preventDefault();
    });
    this.stickEl.addEventListener('pointermove', (e) => {
      if (!this.stickActive || e.pointerId !== this.stickPointer) return;
      updateStick(e);
      e.preventDefault();
    });
    const endStick = (e: PointerEvent) => {
      if (e.pointerId === this.stickPointer) this.resetStick();
    };
    this.stickEl.addEventListener('pointerup', endStick);
    this.stickEl.addEventListener('pointercancel', endStick);

    this.runBtn.addEventListener('click', () => {
      this.touchRun = !this.touchRun;
      this.runBtn.classList.toggle('on', this.touchRun);
    });
    this.lightBtn.addEventListener('click', () => this.toggleFlashlight());
    this.useBtn.addEventListener('click', () => this.tryInteract());
  }

  private resetStick(): void {
    this.stickActive = false;
    this.stickPointer = -1;
    this.stickX = 0;
    this.stickY = 0;
    this.stickKnob.style.transform = 'translate(0px, 0px)';
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('mouseup', this.onMouseUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('visibilitychange', this.onVisibility);
    if (this.touchMode) this.bindTouch();
  }

  private unbindEvents(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('mouseup', this.onMouseUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  private onVisibility = (): void => {
    if (document.hidden) {
      // v4.6 — a locked phone or incoming call must not leave the joystick stuck.
      this.keys.clear();
      this.letters.clear();
      this.releaseLock();
      this.lookPointer = -1;
      this.resetStick();
    }
  };

  private clearInput(): void {
    this.keys.clear();
    this.letters.clear();
    this.velX = 0;
    this.velZ = 0;
    this.dragging = false;
    this.resetStick();
  }

  private toggleFlashlight(): void {
    this.flashOn = !this.flashOn;
    this.lightBtn.classList.toggle('off', !this.flashOn);
  }

  private uiBlocked(): boolean {
    const ae = document.activeElement as HTMLElement | null;
    if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT')) return true;
    return !!blockedSelector();
  }

  private updateLockHint(): void {
    const show = this.visible && !this.touchMode && !this.locked && !this.uiBlocked() && !this.transitioning;
    this.lockHintEl.classList.toggle('hidden', !show);
  }

  // ── interaction ──────────────────────────────────────────────────────────

  private computeFocus(): void {
    if (!this.built) return;
    const fx = Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    let best: { focus: Focus; score: number } | null = null;
    const consider = (x: number, z: number, reach: number, make: () => Focus) => {
      const dx = x - this.px;
      const dz = z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist > reach) return;
      let dot = 1;
      if (dist > 0.55) dot = (dx * fx + dz * fz) / dist;
      if (dot < 0.18 && dist > 0.85) return;
      const score = dist + (1 - dot) * 2.4;
      if (!best || score < best.score) best = { focus: make(), score };
    };
    for (const hs of this.built.hotspots) {
      consider(hs.x, hs.z, hs.reach, () => this.focusFromHotspot(hs));
    }
    for (const d of this.built.doors) {
      consider(d.x, d.z, 3.05, () => ({
        kind: 'door' as const,
        label: getLocale() === 'en' ? (d.sealed ? `${d.label} — sealed` : `Open — ${d.label}`) : (d.sealed ? `${d.label} — scellée` : `Ouvrir — ${d.label}`),
        door: d,
        x: d.x,
        z: d.z,
      }));
    }
    const next = best ? (best as { focus: Focus; score: number }).focus : null;
    const label = next?.label ?? null;
    if (label !== this.lastNear) {
      this.lastNear = label;
      this.callbacks.onNear(label);
      this.setPrompt(label);
    }
    this.focus = next;
    this.crosshairEl.classList.toggle('active', !!next);
    if (this.touchMode) {
      this.useBtn.classList.toggle('ready', !!next);
      this.useBtn.classList.toggle('dim', !next);
    }
  }

  private focusFromHotspot(hs: HotspotRuntime): Focus {
    return { kind: 'hotspot', label: hs.label, action: hs.action, x: hs.x, z: hs.z };
  }

  private setPrompt(label: string | null): void {
    if (!this.promptEl) return;
    if (!label) {
      this.promptEl.classList.add('hidden');
      return;
    }
    this.promptLabel.textContent = label;
    this.promptKey.textContent = this.touchMode ? t('UTILISER', 'USE') : 'E';
    this.promptEl.classList.remove('hidden');
  }

  private tryInteract(): void {
    if (!this.visible || this.transitioning || this.uiBlocked()) return;
    const now = performance.now();
    if (now < this.interactBlockedUntil) return;
    const f = this.focus;
    if (!f) return;
    this.interactBlockedUntil = now + 280;
    if (f.kind === 'door' && f.door) {
      const d = f.door;
      if (d.sealed) {
        Audio.sfx('error');
        this.callbacks.onMessage(getLocale() === 'en' ? `Sealed door — ${d.label.toLowerCase()}.` : `Porte scellée — ${d.label.toLowerCase()}.`);
        this.shake(0.0018, 150);
        return;
      }
      Audio.sfx('door');
      this.shake(0.0014, 170);
      this.transitionTo(d.to, { x: d.spawnX, z: d.spawnY });
      return;
    }
    if (f.action) {
      this.releaseLock();
      this.velX = 0;
      this.velZ = 0;
      this.keys.clear();
      this.talkTarget = f.action.startsWith('talk:') ? f.action.slice(5) : null;
      this.callbacks.onAction(f.action);
    }
  }

  private shake(amp: number, dur: number): void {
    if (document.body.classList.contains('reduce-motion')) return;
    this.shakeAmp = Math.max(this.shakeAmp * 0.4, amp);
    this.shakeDur = Math.max(0.05, dur / 1000);
    this.shakeUntil = performance.now() + dur;
  }

  // ── update ───────────────────────────────────────────────────────────────

  private frame = (ts: number): void => {
    if (!this.running || this.disposed) return;
    this.raf = requestAnimationFrame(this.frame);
    if (!this.visible || !this.renderer) return;
    const perf = performance.now();
    if (!this.lastTs) this.lastTs = ts;
    const frameMs = ts - this.lastTs;
    const dt = clamp(frameMs / 1000, 0, 0.05) || 0.016;
    this.dtCur = dt;
    this.lastTs = ts;
    this.now = perf;

    const blocked = this.uiBlocked();
    if (blocked) {
      if (!this.lastBlocked) {
        this.releaseLock();
        this.velX = 0;
        this.velZ = 0;
        this.keys.clear();
        this.setPrompt(null);
        this.crosshairEl.classList.remove('active');
        if (this.lastNear !== null) {
          this.lastNear = null;
          this.callbacks.onNear(null);
        }
        if (this.blockStart === 0) this.blockStart = perf;
      }
    } else if (this.lastBlocked && this.blockStart > 0) {
      const paused = perf - this.blockStart;
      this.blockStart = 0;
      this.shiftTimers(paused);
    }
    this.lastBlocked = blocked;

    if (!blocked && !this.transitioning) {
      this.update(dt);
    } else {
      this.computeFocus();
      if (blocked) this.setPrompt(null);
    }
    if (!blocked) this.trackPerformance(frameMs);
    this.renderFrame(ts / 1000);
  };

  private shiftTimers(ms: number): void {
    if (!Number.isFinite(ms) || ms <= 0) return;
    if (Number.isFinite(this.nextBlackoutAt)) this.nextBlackoutAt += ms;
    if (this.blackoutUntil > 0) this.blackoutUntil += ms;
    if (Number.isFinite(this.nextLightningAt)) this.nextLightningAt += ms;
    if (this.lightningUntil > 0) this.lightningUntil += ms;
    if (Number.isFinite(this.nextEntityAt)) this.nextEntityAt += ms;
    if (this.shakeUntil > 0) this.shakeUntil += ms;
  }

  private update(dt: number): void {
    const st = this.state;
    if (!st) return;
    const now = this.now;
    const reduceMotion = document.body.classList.contains('reduce-motion');

    // ── movement input ──
    // Read the physical key and the printed letter. This keeps WASD working on
    // QWERTY, AZERTY and QWERTZ, and lets ZQSD work on QWERTZ (Z forward, Q left).
    const k = this.keys;
    const l = this.letters;
    const held = (code: string, ...chars: string[]): boolean => k.has(code) || chars.some((c) => l.has(c));
    let ix = (held('KeyD', 'd') || k.has('ArrowRight') ? 1 : 0) - (held('KeyA', 'a', 'q') || k.has('ArrowLeft') ? 1 : 0);
    let iy = (held('KeyW', 'w', 'z') || k.has('ArrowUp') ? 1 : 0) - (held('KeyS', 's') || k.has('ArrowDown') ? 1 : 0);
    let padSprint = false;

    // Gamepad.
    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    let pad: Gamepad | null = null;
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p && p.connected) {
        pad = p;
        break;
      }
    }
    if (pad) {
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      const mag = Math.hypot(ax, ay);
      if (mag > 0.16) {
        const cl = Math.min(1, mag) / mag;
        ix = ax * cl;
        iy = -ay * cl;
      }
      const rx = pad.axes[2] ?? 0;
      const ry = pad.axes[3] ?? 0;
      if (Math.abs(rx) > 0.16) this.yaw += rx * 2.4 * dt;
      if (Math.abs(ry) > 0.16) this.pitch = clamp(this.pitch - ry * 1.8 * dt, -MAX_PITCH, MAX_PITCH);
      const btnA = !!pad.buttons[0]?.pressed;
      if (btnA && !this.padInteractPrev) this.tryInteract();
      this.padInteractPrev = btnA;
      padSprint = !!(pad.buttons[7]?.pressed || pad.buttons[10]?.pressed || pad.buttons[5]?.pressed);
    }

    if (this.touchMode && this.stickActive) {
      ix = this.stickX;
      iy = this.stickY;
      const m = Math.hypot(ix, iy);
      if (m > 1) {
        ix /= m;
        iy /= m;
      }
    }

    const keySprint = k.has('ShiftLeft') || k.has('ShiftRight');
    this.sprinting = (keySprint || this.touchRun || padSprint) && (Math.abs(ix) + Math.abs(iy) > 0.05);
    const crouching = k.has('ControlLeft') || k.has('ControlRight') || held('KeyC', 'c');
    const crouchTarget = crouching ? 1 : 0;
    this.crouchAmt = lerp(this.crouchAmt, crouchTarget, 1 - Math.exp(-dt * 9));
    if (this.crouchAmt < 0.01) this.crouchAmt = 0;

    let inLen = Math.hypot(ix, iy);
    if (inLen > 1) {
      ix /= inLen;
      iy /= inLen;
      inLen = 1;
    }
    const maxSpeed = crouching ? CROUCH_SPEED : this.sprinting ? RUN_SPEED : WALK_SPEED;
    const fx = Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const rxv = Math.cos(this.yaw);
    const rzv = Math.sin(this.yaw);
    const desiredX = (fx * iy + rxv * ix) * maxSpeed;
    const desiredZ = (fz * iy + rzv * ix) * maxSpeed;
    const resp = inLen > 0.02 ? 1 - Math.exp(-dt * 11) : 1 - Math.exp(-dt * 13);
    this.velX = lerp(this.velX, desiredX, resp);
    this.velZ = lerp(this.velZ, desiredZ, resp);
    if (Math.abs(this.velX) < 0.01) this.velX = 0;
    if (Math.abs(this.velZ) < 0.01) this.velZ = 0;
    const moved = this.moveWithCollisions(this.velX * dt, this.velZ * dt);
    const speedNow = dt > 0 ? moved / dt : 0;
    this.movingSpeed = lerp(this.movingSpeed, speedNow, 1 - Math.exp(-dt * 10));

    // Head bob, footsteps, breathing.
    if (moved > 0.0001) {
      const stride = this.sprinting ? 1.05 : crouching ? 0.5 : 0.72;
      this.stepAccum += moved;
      this.bobPhase += moved * (this.sprinting ? 4.5 : 5.9);
      if (this.stepAccum >= stride) {
        this.stepAccum = 0;
        Audio.sfx(stepSoundFor(this.built.floor));
        if (this.sprinting) this.shake(0.0012, 90);
      }
    } else {
      this.stepAccum = Math.min(this.stepAccum, 0.3);
    }
    const movingK = clamp(this.movingSpeed / RUN_SPEED, 0, 1);
    const bobTarget = reduceMotion ? 0 : moved > 0.0001 ? (this.sprinting ? 0.052 : 0.028) * (1 - this.crouchAmt * 0.45) : 0;
    this.bobAmp = lerp(this.bobAmp, bobTarget, 1 - Math.exp(-dt * 9));
    this.eyeY = lerp(this.eyeY, lerp(EYE_STAND, EYE_CROUCH, this.crouchAmt), 1 - Math.exp(-dt * 12));

    // FOV kick and strafe roll.
    const fovTarget = BASE_FOV + (this.sprinting ? (5.2 * Math.PI) / 180 : 0) - (this.crouchAmt * 1.5 * Math.PI) / 180;
    this.fovCur = lerp(this.fovCur, fovTarget, 1 - Math.exp(-dt * 7));
    const strafe = ix;
    const rollTarget = reduceMotion ? 0 : Math.sin(this.bobPhase) * 0.0075 * movingK - strafe * 0.012;
    this.rollCur = lerp(this.rollCur, rollTarget, 1 - Math.exp(-dt * 10));

    // ── world events ──
    // Blackout cycle (night 4+).
    if (st.night >= 4 && now >= this.nextBlackoutAt) {
      this.nextBlackoutAt = now + rrange(50000, 88000);
      if (!this.transitioning) {
        this.blackoutUntil = now + 1500;
        Audio.sfx('unplug');
        this.callbacks.onScare?.('blackout');
        this.shake(0.0012, 140);
      }
    }
    // Lightning on the storm night only (night 4), synced with window glass + thunder.
    if (this.built.weather === 2 && now >= this.nextLightningAt) {
      this.nextLightningAt = now + rrange(7000, 14000);
      this.lightningUntil = now + 240;
      Audio.sfx('thunder');
      this.shake(0.0022, 220);
    }
    // Pale figure in the corridor: it advances toward the player by jerky lunges.
    if (this.built.entitySpawn) {
      if (!this.entitySeenOnce && !this.entityActive && now >= this.nextEntityAt) {
        const es = this.built.entitySpawn;
        this.entityActive = true;
        this.entT = 0;
        this.entX = es.x;
        this.entZ = es.z;
        this.entYaw = es.yaw;
        this.entGait = -ENT_START_DELAY;
      } else if (this.entityActive) {
        this.entT += dt;
        this.entGait += dt;
        const dx = this.px - this.entX;
        const dz = this.pz - this.entZ;
        const d = Math.hypot(dx, dz);
        // It always turns to face the player, slowly.
        if (d > 0.05) {
          let diff = Math.atan2(dx, dz) - this.entYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.entYaw += diff * (1 - Math.exp(-dt * 4.5));
        }
        // Staccato gait: a quick lunge, then a frozen pause.
        const g = Math.max(0, this.entGait);
        const f = g % ENT_CYCLE;
        if (f < ENT_LUNGE && d > 0.05) {
          const p = f / ENT_LUNGE;
          const w = Math.pow(Math.sin(Math.PI * p), 0.65);
          const step = ENT_SPEED * w * dt;
          const nx = this.entX + (dx / d) * step;
          const nz = this.entZ + (dz / d) * step;
          if (!this.collides(nx, nz)) {
            this.entX = nx;
            this.entZ = nz;
          } else if (!this.collides(nx, this.entZ)) {
            this.entX = nx;
          } else if (!this.collides(this.entX, nz)) {
            this.entZ = nz;
          }
        }
        const d2 = Math.hypot(this.px - this.entX, this.pz - this.entZ);
        // v4.2 — the closer the pale figure, the faster the heart beats.
        Audio.setEntityProximity(clamp(1 - (d2 - ENT_SCARE_DIST) / 6.5, 0, 1));
        if (d2 < ENT_SCARE_DIST) {
          this.entityActive = false;
          this.entitySeenOnce = true;
          Audio.setEntityProximity(1);
          Audio.sfx('stinger');
          Audio.sfx('breath');
          this.shake(0.0045, 260);
          st.stress = Math.min(100, st.stress + 6);
          this.callbacks.onScare?.('entity');
          this.callbacks.onMessage(t('La silhouette était à quelques mètres. Il n’y a plus personne.', 'The figure was a few metres away. There is nobody left.'));
          window.setTimeout(() => {
            if (!this.entityActive) Audio.setEntityProximity(0);
          }, 700);
        } else if (this.entT >= 8.5) {
          this.entityActive = false;
          Audio.setEntityProximity(0);
          this.nextEntityAt = now + rrange(20000, 34000);
        }
      }
    }
    // Blood stains (night 4+).
    if (st.night >= 4 && this.built.bloodSpots.length) {
      for (let i = 0; i < this.built.bloodSpots.length; i++) {
        if (this.bloodSpotsSeen.has(i)) continue;
        const spot = this.built.bloodSpots[i];
        if (Math.hypot(spot.x - this.px, spot.z - this.pz) < 0.72) {
          this.bloodSpotsSeen.add(i);
          st.stress = Math.min(100, st.stress + 2);
          Audio.sfx('step_concrete');
          this.callbacks.onScare?.('blood');
          this.callbacks.onMessage(t('Le sol est poisseux. Ce n’est pas du café.', 'The floor is sticky. It is not coffee.'));
        }
      }
    }

    this.computeFocus();
    this.updateCompass();
    this.updateLockHint();
  }

  private updateCompass(): void {
    if (!this.marker) {
      this.compassEl.classList.add('hidden');
      return;
    }
    this.compassEl.classList.remove('hidden');
    const dx = this.marker.x - this.px;
    const dz = this.marker.z - this.pz;
    const dist = Math.hypot(dx, dz);
    const fx = Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = Math.sin(this.yaw);
    const along = dx * fx + dz * fz;
    const right = dx * rx + dz * rz;
    const angle = Math.atan2(right, along);
    const p = clamp(angle / (Math.PI * 0.75), -1, 1);
    this.compassPip.style.left = `${(50 + p * 46).toFixed(1)}%`;
    this.compassDist.textContent = `${Math.round(dist)} m`;
  }

  // ── render ───────────────────────────────────────────────────────────────

  private renderFrame(timeSec: number): void {
    const renderer = this.renderer;
    const st = this.state;
    if (!renderer || !st || !this.built) return;
    const now = this.now;
    const low = st.flags.quality === 'low';
    const reduceMotion = document.body.classList.contains('reduce-motion');
    const t = timeSec;

    // Lights with slow flicker and blackout.
    const blackout = now < this.blackoutUntil;
    const lights: RenderLight[] = [];
    const src: RoomLightDef[] = this.built.lights;
    for (let i = 0; i < src.length && i < 22; i++) {
      const l = src[i];
      let f = 1;
      if (l.flicker > 0) {
        const s = Math.sin(t * (1.0 + l.flicker * 2.2) + l.phase);
        const fast = 0.5 + 0.5 * Math.sin(t * 7.1 + l.phase * 3.7);
        if (s > 0.84 - l.flicker * 0.14) f = 0.38 + fast * 0.28;
        f *= 0.94 + Math.sin(t * 0.42 + l.phase) * 0.06;
      }
      if (blackout) {
        // Emergency red lights stay dim; everything else goes dark.
        const isRed = l.r > l.g * 2.2 && l.r > l.b * 2.2;
        f = isRed ? 0.22 : 0;
      }
      // v4.3 — a room light wakes up alone for a moment.
      if (now < this.ambientFlashUntil) f = Math.max(f, i === 0 ? 1.55 : 1.08);
      lights.push({ x: l.x, y: l.y, z: l.z, r: l.r * f, g: l.g * f, b: l.b * f, range: l.range });
    }

    // Lightning decay.
    const sky = this.lightningUntil > now ? clamp((this.lightningUntil - now) / 200, 0, 1) : 0;

    // Flashlight.
    let flashK = 1;
    if (this.flashOn) {
      if (st.stress > 78) {
        const flick = Math.sin(t * 31.0) * Math.sin(t * 17.3 + 0.7);
        if (flick > 0.86) flashK = 0.55;
      }
      if (blackout) flashK *= 1.05;
    }

    // Camera.
    const eyeBob = reduceMotion ? 0 : Math.sin(this.bobPhase * 2) * this.bobAmp;
    const bobSide = reduceMotion ? 0 : Math.cos(this.bobPhase) * this.bobAmp * 0.55;
    const breathe = reduceMotion ? 0 : Math.sin(t * 1.35) * 0.006;
    const rx = Math.cos(this.yaw);
    const rz = Math.sin(this.yaw);
    let roll = this.rollCur;
    let yaw = this.yaw;
    let pitch = this.pitch;
    if (!reduceMotion && now < this.shakeUntil) {
      const k = clamp((this.shakeUntil - now) / (this.shakeDur * 1000), 0, 1);
      const amp = this.shakeAmp * k;
      yaw += (Math.random() - 0.5) * amp * 2.2;
      pitch += (Math.random() - 0.5) * amp * 2.2;
      roll += (Math.random() - 0.5) * amp * 2.6;
    }
    const camX = this.px + rx * bobSide;
    const camZ = this.pz + rz * bobSide;
    const camY = this.eyeY + eyeBob + breathe;

    // v5.1 — peur de proximité : la silhouette qui approche tord l’image.
    const entD = this.entityActive ? Math.hypot(camX - this.entX, camZ - this.entZ) : 99;
    const proxTarget = this.entityActive ? clamp(1 - (entD - ENT_SCARE_DIST) / 8.5, 0, 1) : 0;
    this.fearProx += (proxTarget - this.fearProx) * (1 - Math.exp(-Math.max(0.001, this.dtCur) * 5.5));

    const night = st.night;
    const mood = nightMood(night);
    const ambient = mood.ambient * (1 - clamp(st.stress / 320, 0, 0.3));
    const fogColor: [number, number, number] = mood.fog;
    const flashColor: [number, number, number] = this.flashOn
      ? [mood.flash[0] * flashK, mood.flash[1] * flashK, mood.flash[2] * flashK]
      : [0, 0, 0];

    // Flashlight beam trails slightly behind fast camera turns.
    const lagK = reduceMotion ? 1 : 1 - Math.exp(-this.dtCur * 10);
    this.flashYaw += (yaw - this.flashYaw) * lagK;
    this.flashPitch += (pitch - this.flashPitch) * lagK;

    // Character poses (NPCs and the pale figure).
    const dlgOpen = !!document.querySelector('.dlg-layer');
    if (!dlgOpen) this.talkTarget = null;
    const talkingTo = dlgOpen ? this.talkTarget : null;
    const characters: SkinnedDraw[] = [];
    for (const ch of this.built.characters) {
      let cs = this.charStates.get(ch.key);
      if (!cs) {
        cs = createCharState(ch.seed);
        this.charStates.set(ch.key, cs);
      }
      let bones = this.charBones.get(ch.key);
      if (!bones) {
        bones = new Float32Array(CHAR_BONES * 16);
        this.charBones.set(ch.key, bones);
      }
      const isEntity = ch.key === 'entity';
      let ex = ch.x;
      let ez = ch.z;
      let eyaw = ch.yaw;
      let stride = 0;
      let stepP = 0;
      let lead = 1;
      if (isEntity) {
        ex = this.entX;
        ez = this.entZ;
        eyaw = this.entYaw;
        const g = Math.max(0, this.entGait);
        const cyc = Math.floor(g / ENT_CYCLE);
        const f = g % ENT_CYCLE;
        if (f < ENT_LUNGE) {
          stepP = f / ENT_LUNGE;
          stride = Math.pow(Math.sin(Math.PI * stepP), 0.65);
        }
        lead = cyc % 2 === 0 ? 1 : -1;
      }
      poseCharacter(ch.kind, ch.pose, cs, bones, { x: ex, z: ez, yaw: eyaw }, {
        time: t,
        dt: this.dtCur,
        player: { x: camX, y: camY, z: camZ },
        talking: !!talkingTo && talkingTo === ch.kind,
        reduceMotion,
        stride: isEntity ? stride : 0,
        step: stepP,
        lead,
      });
      characters.push({ key: ch.key, bones, visible: isEntity ? this.entityActive && !this.transitioning : true });
    }

    const params: FrameParams = {
      time: t,
      lights,
      flashOn: this.flashOn,
      flashColor,
      flashRange: 17,
      fogColor,
      fogDensity: mood.density,
      ambient,
      exposure: mood.exposure,
      flashSky: sky,
      lowQuality: low,
      reduceMotion,
      characters,
      markerVisible: !!this.marker,
      bloomStrength: mood.bloom,
      stress: clamp((st.stress - 50) / 50, 0, 1) * mood.stressLift,
      night,
      flashYawLag: this.flashYaw - yaw,
      flashPitchLag: this.flashPitch - pitch,
      weather: this.built.weather,
      fearProx: reduceMotion ? 0 : this.fearProx,
    };
    renderer.render(
      {
        x: camX,
        y: camY,
        z: camZ,
        yaw,
        pitch,
        roll,
        fov: this.fovCur,
      },
      params,
    );
  }

  // ── debug helpers (used by tests and the dev console) ────────────────────

  debugState(): Record<string, unknown> {
    return {
      perf: this.perfStats(),
      room: this.roomId,
      x: this.px,
      z: this.pz,
      yaw: this.yaw,
      pitch: this.pitch,
      focus: this.focus?.label ?? null,
      locked: this.locked,
      flashOn: this.flashOn,
      visible: this.visible,
      transitioning: this.transitioning,
      lights: this.built?.lights.length ?? 0,
      hotspots: this.built?.hotspots.map((hsp) => ({ id: hsp.id, x: hsp.x, z: hsp.z, label: hsp.label })) ?? [],
      doors: this.built?.doors.map((d) => ({ to: d.to, label: d.label, sealed: d.sealed, x: d.x, z: d.z })) ?? [],
      marker: this.marker,
      characters: this.built?.characters.map((c) => ({ key: c.key, kind: c.kind, x: c.x, z: c.z, yaw: c.yaw })) ?? [],
      entityActive: this.entityActive,
      fearProx: this.fearProx,
      weather: this.built?.weather ?? 0,
      rain: this.built?.rain ?? false,
      entity: this.built?.entitySpawn ? { x: this.entX, z: this.entZ, yaw: this.entYaw, gait: this.entGait, t: this.entT } : null,
      presenceAppear: this.presenceEl?.classList.contains('show') ?? false,
    };
  }

  debugTeleport(x: number, z: number, yaw?: number): void {
    this.px = x;
    this.pz = z;
    if (typeof yaw === 'number') this.yaw = yaw;
    this.velX = 0;
    this.velZ = 0;
  }

  debugInteract(): void {
    this.tryInteract();
  }

  debugResize(): void {
    this.resize();
  }
}

/** Kept for compatibility with older hosts/tests that referenced the 2D bridge. */
export const WorldBridge: {
  state: GameState | null;
  roomId: string;
  spawn: { x: number; y: number } | null;
  objective: string | null;
  callbacks: WorldCallbacks;
} = {
  state: null,
  roomId: 'salle',
  spawn: null,
  objective: null,
  callbacks: {
    onAction: () => {},
    onMessage: () => {},
    onRoom: () => {},
    onNear: () => {},
  },
};
