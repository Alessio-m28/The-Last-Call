import Phaser from 'phaser';
import { Audio } from '../core/audio';
import type { GameState } from '../core/types';
import { buildTextures, propTexture, TILE, type Dir } from './art';
import { unlockedRooms } from '../core/state';
import { isTouch } from '../core/util';
import { PROP_ALIASES, ROOMS, type HotspotDef, type RoomDef } from './rooms';

export type ScareKind = 'entity' | 'blackout' | 'blood';

export interface WorldCallbacks {
  onAction: (action: string) => void;
  onMessage: (text: string) => void;
  onRoom: (roomId: string) => void;
  onNear: (label: string | null) => void;
  /** Optional horror hook. Older hosts can ignore it. */
  onScare?: (kind: ScareKind) => void;
}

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

const GAME_W = 26 * TILE;
const GAME_H = 15 * TILE;
/** Art design unit: 16 design units per tile. */
const U = TILE / 16;
const SPEED = 54 * U;
const RUN_SPEED = 88 * U;
const LIGHT_STEPS = [18, 24, 30, 36, 42, 52, 62, 74, 90, 110];

interface WalkPath {
  points: { x: number; y: number }[];
  action?: string;
  hotspot?: HotspotDef;
  doorTo?: string;
}

export class WorldScene extends Phaser.Scene {
  private room!: RoomDef;
  private player!: Phaser.GameObjects.Sprite;
  private px = 208;
  private py = 180;
  private dir: Dir = 'up';
  private blocked: boolean[][] = [];
  private path: WalkPath | null = null;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private walking = false;
  private walkClock = 0;
  private walkFrame = 0;
  private idleClock = 0;
  private moveMarker: Phaser.GameObjects.Container | null = null;
  private darkness: Phaser.GameObjects.RenderTexture | null = null;
  private night = 1;
  private hotspots: { def: HotspotDef; x: number; y: number; w: number; h: number }[] = [];
  private doors: {
    x: number;
    y: number;
    w: number;
    h: number;
    to: string;
    label: string;
    sealed: boolean;
    spawnX: number;
    spawnY: number;
  }[] = [];
  private markers: Phaser.GameObjects.GameObject[] = [];
  private npcSprites: Phaser.GameObjects.Sprite[] = [];
  private lastNear: string | null = null;
  private lightClock = 0;
  private changingRoom = false;
  private objectiveMarker: Phaser.GameObjects.Image | null = null;
  private dustClock = 0;
  private dust: Phaser.GameObjects.Image[] = [];
  private transitioning = false;
  private doorLights: { x: number; y: number; r: number }[] = [];
  private skin = '';
  private prompt: Phaser.GameObjects.Container | null = null;
  private promptText: Phaser.GameObjects.Text | null = null;
  private promptBg: Phaser.GameObjects.Graphics | null = null;
  private rainLayers: Phaser.GameObjects.TileSprite[] = [];
  private scanLayers: Phaser.GameObjects.TileSprite[] = [];
  private lightningTimer: Phaser.Time.TimerEvent | null = null;
  private entity: Phaser.GameObjects.Sprite | null = null;
  private entityTimer: Phaser.Time.TimerEvent | null = null;
  private entityFrameClock = 0;
  private entitySeenOnce = false;
  private bloodSpots: { x: number; y: number; seen: boolean }[] = [];
  private blackoutUntil = 0;
  private fearTimer: Phaser.Time.TimerEvent | null = null;
  private redPulse: Phaser.GameObjects.Image | null = null;

  constructor() {
    super('world');
  }

  init(): void {
    this.night = WorldBridge.state?.night ?? 1;
    this.room = ROOMS[WorldBridge.roomId] ?? ROOMS.salle;
    this.path = null;
    this.walking = false;
    this.walkClock = 0;
    this.walkFrame = 0;
    this.idleClock = 0;
    this.moveMarker = null;
    this.hotspots = [];
    this.doors = [];
    this.markers = [];
    this.npcSprites = [];
    this.objectiveMarker = null;
    this.lastNear = null;
    this.skin = '';
    this.dust = [];
    this.doorLights = [];
    this.prompt = null;
    this.promptText = null;
    this.promptBg = null;
    this.rainLayers = [];
    this.scanLayers = [];
    this.lightningTimer = null;
    this.entity = null;
    this.entityTimer = null;
    this.entityFrameClock = 0;
    this.entitySeenOnce = false;
    this.bloodSpots = [];
    this.blackoutUntil = 0;
    this.fearTimer = null;
    this.redPulse = null;
    this.changingRoom = false;
    this.transitioning = false;
  }

  create(): void {
    buildTextures(this);
    const state = WorldBridge.state!;
    this.cameras.main.setBackgroundColor('#04070a');
    this.cameras.main.setZoom(1);
    this.cameras.main.fadeIn(320, 2, 4, 5);

    this.buildFloor();
    this.buildProps(state);
    this.buildBlockers();
    this.buildHotspots(state);
    this.buildNpcs(state);
    this.buildPlayer();
    this.buildLights(state);
    this.buildAtmosphere(state);
    this.buildGore(state);
    this.buildEntity(state);
    this.buildFear(state);
    this.buildWeather(state);
    this.buildObjective();
    this.buildPrompt();
    this.bindInput();

    this.nearHint(true);
    Audio.ambience_(this.room.ambience);
    this.events.once('shutdown', () => Audio.setRain(false));
    WorldBridge.callbacks.onRoom(this.room.id);
  }

  // ── construction ─────────────────────────────────────────────────────────

  private buildFloor(): void {
    const floorKey =
      this.room.floor === 'carpet'
        ? 'floor_carpet'
        : this.room.floor === 'tile'
          ? 'floor_tile'
          : this.room.floor === 'wood'
            ? 'floor_wood'
            : 'floor_concrete';
    const bg = this.add.tileSprite(0, 0, GAME_W, GAME_H, floorKey).setOrigin(0, 0).setDepth(-100);
    bg.setTint(this.night >= 5 ? 0x9d8f8b : 0xffffff);

    const wallKey = this.night >= 5 ? 'wall_old' : 'wall';
    this.add.tileSprite(0, 0, GAME_W, 3 * TILE, wallKey).setOrigin(0, 0).setDepth(-90);
    this.add.tileSprite(0, 14 * TILE, GAME_W, TILE, 'wall_base').setOrigin(0, 0).setDepth(-90);
    const sideTop = this.add.tileSprite(0, 0, TILE, GAME_H, 'wall_side').setOrigin(0, 0).setDepth(-88);
    const sideBot = this.add.tileSprite(25 * TILE, 0, TILE, GAME_H, 'wall_side').setOrigin(0, 0).setDepth(-88);
    // Soft contact shadow where the floor meets the walls.
    this.add.rectangle(0, 3 * TILE, GAME_W, 18, 0x000000, 0.22).setOrigin(0, 0).setDepth(-86);
    this.add.rectangle(0, 14 * TILE - 14, GAME_W, 14, 0x000000, 0.2).setOrigin(0, 0).setDepth(-86);
    if (this.night >= 5) {
      sideTop.setTint(0xa08f8b);
      sideBot.setTint(0xa08f8b);
    }

    // Night 5: the back wall of the main room is covered with taped paper.
    if (this.night >= 5 && this.room.id === 'salle') {
      for (let i = 0; i < 9; i++) {
        const x = (24 + i * 38) * U;
        this.add
          .image(x, (18 + (i % 3) * 6) * U, 'papers2')
          .setDepth(-80)
          .setAlpha(0.75)
          .setRotation((i % 2 ? 1 : -1) * 0.03);
      }
    }
  }

  private addProp(kind: string, x: number, y: number, flip = false): void {
    const key = propTexture(PROP_ALIASES[kind] ?? kind);
    if (!this.textures.exists(key)) return;
    const img = this.add.image(x * TILE, y * TILE, key).setOrigin(0.5, 1);
    img.setDepth(Math.round(y * TILE));
    if (flip) img.setFlipX(true);
    if (this.night >= 5) img.setTint(0xc6b7b2);
  }

  private buildProps(state: GameState): void {
    for (const p of this.room.props) {
      this.addProp(p.kind, p.x, p.y, p.flip);
      if (this.room.id === 'salle' && p.kind === 'desk') {
        // Screen glow above the desk monitors.
        const glow = this.add.image(p.x * TILE, (p.y - 1.4) * TILE, 'glow').setDepth(2000);
        glow.setDisplaySize(70 * U, 46 * U).setBlendMode(Phaser.BlendModes.ADD).setAlpha(this.night >= 5 ? 0.16 : 0.42);
        glow.setTint(this.night >= 5 ? 0x7d2b26 : 0x9fd0c4);
        if (state.flags.quality !== 'low') {
          const scan = this.add
            .tileSprite(p.x * TILE, (p.y - 1.05) * TILE, 30 * U, 18 * U, 'scan')
            .setOrigin(0.5, 1)
            .setDepth(Math.round(p.y * TILE) + 1)
            .setAlpha(0.24)
            .setTint(0x9fd0c4)
            .setBlendMode(Phaser.BlendModes.ADD);
          this.scanLayers.push(scan);
        }
      }
    }

    // Extra disorder appears as nights go on.
    if (state.night >= 5) {
      if (this.room.id === 'salle') {
        this.addProp('boxes', 13, 9.6);
        this.addProp('chair', 20, 10.2);
      }
      if (this.room.id === 'couloir') {
        this.addProp('boxes', 9.4, 9.8);
        this.addProp('papers2', 12, 7.6);
      }
      if (this.room.id === 'bureau') {
        this.addProp('papers2', 14, 7.2);
      }
      if (this.room.id === 'repos') {
        this.addProp('papers2', 10, 9.6);
      }
    }
    if (state.night >= 6 && this.room.id === 'salle') {
      this.addProp('candle', 5.6, 8.4);
      this.addProp('papers2', 9, 10.4);
    }
  }

  private buildBlockers(): void {
    this.blocked = [];
    for (let y = 0; y < 15; y++) {
      const row: boolean[] = [];
      for (let x = 0; x < 26; x++) {
        row.push(this.room.grid[y]?.[x] === '#' || this.room.grid[y]?.[x] === undefined);
      }
      this.blocked.push(row);
    }
    for (const p of this.room.props) {
      if (!p.solid) continue;
      const x0 = Math.round(p.x - p.solid.w / 2);
      const y0 = Math.round(p.y - p.solid.h);
      for (let dy = 0; dy < p.solid.h; dy++) {
        for (let dx = 0; dx < p.solid.w; dx++) {
          const gx = x0 + dx;
          const gy = y0 + dy;
          if (this.blocked[gy]?.[gx] !== undefined) this.blocked[gy][gx] = true;
        }
      }
    }
  }

  private hotspotRect(def: HotspotDef): { x: number; y: number; w: number; h: number } {
    return {
      x: def.x * TILE,
      y: def.y * TILE,
      w: (def.w ?? 1.6) * TILE,
      h: (def.h ?? 1.6) * TILE,
    };
  }

  private buildHotspots(state: GameState): void {
    const allowed = unlockedRooms(state.night);
    for (const def of this.room.hotspots) {
      if (def.nights && !def.nights.includes(state.night)) continue;
      if (def.requiresFlag && !state.flags[def.requiresFlag]) continue;
      if (def.hiddenByFlag && state.flags[def.hiddenByFlag]) continue;
      this.hotspots.push({ def, ...this.hotspotRect(def) });
    }
    for (const d of this.room.doors) {
      const sealed = !allowed.includes(d.to) || (this.night >= 5 && d.night5Sealed === true && !state.flags[`unlock:${d.to}`]);
      const x = d.x * TILE;
      const y = d.bottom ? (d.y - 0.7) * TILE : (d.y + 0.4) * TILE;
      this.doors.push({
        x,
        y,
        w: TILE * 2.1,
        h: TILE * 2.6,
        to: d.to,
        label: d.label,
        sealed,
        spawnX: d.spawnX,
        spawnY: d.spawnY,
      });
      this.addProp(sealed ? 'door_plain' : 'door', d.x, d.bottom ? d.y - 0.2 : d.y + 0.9);
      const frame = this.add.graphics().setDepth(2150);
      frame.lineStyle(U, sealed ? 0x552925 : 0x27322f, 0.9);
      frame.strokeRect(x - 13 * U, y - 26 * U, 26 * U, 32 * U);
      const glow = this.add
        .image(x, y - 8 * U, 'glow')
        .setDepth(2000)
        .setDisplaySize(38 * U, 34 * U)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(sealed ? 0.08 : 0.18)
        .setTint(sealed ? 0x8c3a33 : 0xe0ac69);
      if (sealed) glow.setAlpha(0.06);
      this.doorLights.push({ x, y: y - 4 * U, r: 20 * U });
      const short: Record<string, string> = {
        accueil: 'ACCUEIL',
        salle: 'SALLE',
        bureau: 'BUREAU',
        repos: 'REPOS',
        sanitaires: 'WC',
        surveillance: 'SURV.',
        archives: 'ARCH.',
        technique: 'TECH.',
      };
      this.add
        .text(x, y - 28 * U, short[d.to] ?? d.label.split(' ')[0], {
          fontFamily: 'monospace',
          fontSize: `${Math.round(6 * U)}px`,
          color: sealed ? '#a35a50' : '#cdbb98',
        })
        .setOrigin(0.5, 1)
        .setDepth(3200)
        .setAlpha(0.8);
      if (sealed) {
        const lock = this.add.graphics().setDepth(3400);
        lock.lineStyle(1.5 * U, 0x9c463c, 0.9);
        lock.strokeRect(x - 4 * U, y - 2 * U, 8 * U, 6 * U);
        lock.beginPath();
        lock.arc(x, y - 2 * U, 3 * U, Math.PI, 0);
        lock.strokePath();
      }
    }
  }

  private buildNpcs(state: GameState): void {
    for (const npc of this.room.npcs) {
      if (npc.nights && !npc.nights.includes(state.night)) continue;
      if (npc.requiresFlag && !state.flags[npc.requiresFlag]) continue;
      if (npc.hiddenByFlag && state.flags[npc.hiddenByFlag]) continue;
      if (npc.id !== 'ilya' && (state.night >= 5 || state.flags.after_incident)) continue;
      const key = `ch_${npc.id}_${npc.dir}_0`;
      if (!this.textures.exists(key)) continue;
      const spr = this.add.sprite(npc.x * TILE, npc.y * TILE, key).setOrigin(0.5, 1).setScale(1.12);
      spr.setDepth(Math.round(npc.y * TILE));
      this.npcSprites.push(spr);
      const h: HotspotDef = {
        id: `npc_${npc.id}`,
        label: `Parler à ${npc.name}`,
        x: npc.x,
        y: npc.y - 0.4,
        w: 1.8,
        h: 2,
        action: npc.action,
      };
      this.hotspots.push({ def: h, ...this.hotspotRect(h) });
      // Slow idle frames.
      this.time.addEvent({
        delay: 1400 + Math.random() * 900,
        loop: true,
        callback: () => {
          if (!spr.active) return;
          const f = spr.texture.key.endsWith('_0') ? 2 : 0;
          spr.setTexture(`ch_${npc.id}_${npc.dir}_${f}`);
          if (npc.dir === 'down' && this.room.id === 'technique') {
            spr.setRotation(f === 2 ? 0.012 : 0);
          }
        },
      });
    }
  }

  private buildPlayer(): void {
    const spawn = WorldBridge.spawn ?? this.room.spawn;
    this.px = spawn.x * TILE;
    this.py = spawn.y * TILE;
    this.dir = 'up';
    const key = `ch_leo_${this.dir}_0`;
    this.player = this.add.sprite(this.px, this.py, key).setOrigin(0.5, 1).setScale(1.12);
    this.skin = key;
    this.player.setDepth(Math.round(this.py));
    if (WorldBridge.state && WorldBridge.state.stress > 65) this.player.setTint(0xd8c8c2);
    // Subtle breathing.
    this.tweens.add({
      targets: this.player,
      scaleY: 1.12 * 1.012,
      duration: 1900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private lightTexture(radius: number): string {
    const r = LIGHT_STEPS.reduce((a, b) => (Math.abs(b - radius) < Math.abs(a - radius) ? b : a), LIGHT_STEPS[0]);
    const key = `lgt_${r}`;
    if (!this.textures.exists(key)) {
      const tex = this.textures.createCanvas(key, r * 2, r * 2);
      if (tex) {
        const c = tex.getContext();
        const g = c.createRadialGradient(r, r, 2, r, r, r);
        g.addColorStop(0, 'rgba(255,255,255,1)');
        g.addColorStop(0.3, 'rgba(255,255,255,0.85)');
        g.addColorStop(0.65, 'rgba(255,255,255,0.35)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.fillRect(0, 0, r * 2, r * 2);
        tex.refresh();
      }
    }
    return key;
  }

  private buildLights(state: GameState): void {
    // Low-resolution darkness layer, scaled up: soft pools of light at a
    // fraction of the fill cost of a full 1248 × 720 render texture.
    const rt = this.add
      .renderTexture(0, 0, GAME_W / U, GAME_H / U)
      .setOrigin(0, 0)
      .setScale(U)
      .setDepth(3000);
    this.darkness = rt;
    this.redrawLights();
    // A faint wash keeps the back wall readable above the darkness layer.
    this.add
      .rectangle(0, 0, GAME_W, 3 * TILE, 0x8aa39c, 0.1)
      .setOrigin(0, 0)
      .setDepth(3100)
      .setBlendMode(Phaser.BlendModes.ADD);
    // Colored glows sit under the darkness.
    for (const l of this.room.lights) {
      const g = this.add
        .image(l.x * TILE, l.y * TILE, 'glow')
        .setDepth(2000)
        .setDisplaySize(l.r * 2.4 * U, l.r * 2.4 * U)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setAlpha(l.red ? 0.22 : l.warm ? 0.42 : 0.16);
      g.setTint(l.red ? 0xb33a2e : l.warm ? 0xe0ac69 : 0xa8d0cf);
      if (l.flicker) {
        this.tweens.add({
          targets: g,
          alpha: { from: l.red ? 0.12 : 0.18, to: l.red ? 0.34 : 0.4 },
          duration: 900 + Math.random() * 2400,
          yoyo: true,
          repeat: -1,
          repeatDelay: 600 + Math.random() * 2600,
          ease: 'Sine.easeInOut',
        });
      }
      if (state.flags.quality !== 'low' && !l.red) {
        const shaft = this.add
          .image(l.x * TILE, l.y * TILE, 'shaft')
          .setOrigin(0.5, 0)
          .setDepth(2050)
          .setDisplaySize(l.r * 1.15 * U, 6 * TILE)
          .setAlpha(0.14)
          .setTint(l.warm ? 0xe0ac69 : 0xa8d0cf)
          .setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({
          targets: shaft,
          alpha: { from: 0.08, to: 0.2 },
          duration: 4200 + Math.random() * 2600,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }
    if (state.night >= 5) {
      this.add
        .rectangle(0, 0, GAME_W, GAME_H, 0x2a0806)
        .setOrigin(0, 0)
        .setDepth(2900)
        .setAlpha(0.16)
        .setBlendMode(Phaser.BlendModes.ADD);
    }
  }

  private redrawLights(): void {
    const rt = this.darkness;
    if (!rt) return;
    const state = WorldBridge.state;
    const baseDark = Math.min(
      0.62,
      this.room.dark * 0.65 + (state && state.night >= 5 ? 0.05 : 0) + (state ? state.stress / 1400 : 0),
    );
    rt.setDepth(3000);
    const blackout = this.time.now < this.blackoutUntil;
    rt.setAlpha(blackout ? 0.95 : baseDark);
    rt.fill(0x020506);
    // Slow, breathing flicker instead of a per-frame strobe: each lamp has
    // its own phase, so the room never pulses in unison.
    const t = this.time.now / 1000;
    for (const l of this.room.lights) {
      const flicker = l.flicker ?? 0;
      const phase = Math.sin(t * (0.9 + flicker * 1.6) + l.x * 3.1 + l.y * 1.7);
      const dip = flicker > 0 && phase > 0.86 - flicker * 0.12 ? 0.55 : 1;
      const slow = 0.94 + Math.sin(t * 0.35 + l.x) * 0.06;
      const r = Math.max(14, l.r * dip * slow * 1.1);
      rt.erase(this.lightTexture(r), (l.x * TILE) / U - r, (l.y * TILE) / U - r);
    }
    for (const l of this.doorLights) {
      rt.erase(this.lightTexture(l.r), l.x / U - l.r, l.y / U - l.r);
    }
    // Player carries a little light (phone screen).
    rt.erase(this.lightTexture(34), this.px / U - 34, this.py / U - 40);
    // Lights are drawn from a rough rectangle so the scene edges stay dark.
    if (this.room.id === 'technique') {
      rt.fill(0x220705, 0.08);
    }
  }

  private buildAtmosphere(state: GameState): void {
    // Dust motes near the ceiling lights.
    if (state.flags.quality === 'low') return;
    for (let i = 0; i < 10; i++) {
      const light = this.room.lights[i % this.room.lights.length];
      if (!light) break;
      const d = this.add
        .image(
          light.x * TILE + Phaser.Math.Between(-40, 40) * U,
          light.y * TILE + Phaser.Math.Between(10, 90) * U,
          'dust',
        )
        .setDepth(2100)
        .setAlpha(Phaser.Math.FloatBetween(0.06, 0.22))
        .setScale(Phaser.Math.FloatBetween(0.5, 0.95));
      this.dust.push(d);
      this.tweens.add({
        targets: d,
        y: d.y - Phaser.Math.Between(20, 50),
        x: d.x + Phaser.Math.Between(-12, 12),
        alpha: 0,
        duration: Phaser.Math.Between(7000, 16000),
        repeat: -1,
        yoyo: false,
        delay: Phaser.Math.Between(0, 5000),
        onRepeat: () => {
          d.y = light.y * TILE + Phaser.Math.Between(20, 100) * U;
          d.alpha = Phaser.Math.FloatBetween(0.05, 0.2);
        },
      });
    }
  }

  private buildWeather(state: GameState): void {
    if (!this.room.rain) {
      Audio.setRain(false);
      return;
    }
    Audio.setRain(true);
    for (const p of this.room.props) {
      if (p.kind !== 'window') continue;
      const rain = this.add
        .tileSprite(p.x * TILE, p.y * TILE, 48 * U, 36 * U, 'rain')
        .setOrigin(0.5, 1)
        .setDepth(Math.round(p.y * TILE) + 1)
        .setAlpha(0.4)
        .setTint(0xa8d0cf)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.rainLayers.push(rain);
    }
    if (state.flags.quality === 'low') return;
    this.lightningTimer = this.time.addEvent({
      delay: Phaser.Math.Between(9000, 17000),
      loop: true,
      callback: () => this.flashLightning(),
    });
  }

  private flashLightning(): void {
    if (WorldBridge.state?.flags.quality === 'low') return;
    const flash = this.add
      .rectangle(0, 0, GAME_W, GAME_H, 0xdfe9e6, 0.13)
      .setOrigin(0, 0)
      .setDepth(3200)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: flash, alpha: 0, duration: 240, onComplete: () => flash.destroy() });
    Audio.sfx('thunder');
    this.shake(0.002, 200);
  }

  // ── v3: gore, presence, blackouts ────────────────────────────────────────

  private addFloorImage(
    key: string,
    x: number,
    y: number,
    opts: { scale?: number; rotate?: number; alpha?: number; depth?: number } = {},
  ): Phaser.GameObjects.Image | null {
    if (!this.textures.exists(key)) return null;
    return this.add
      .image(x * TILE, y * TILE, key)
      .setOrigin(0.5, 0.5)
      .setScale(opts.scale ?? 1)
      .setRotation(opts.rotate ?? 0)
      .setAlpha(opts.alpha ?? 1)
      .setDepth(opts.depth ?? 2);
  }

  private buildGore(state: GameState): void {
    const night = state.night;
    const low = state.flags.quality === 'low';
    if (night < 4) return;

    if (this.room.id === 'couloir') {
      this.addFloorImage('blood_decal', 9.4, 8.8, { scale: 1.35, rotate: 0.32 });
      this.addFloorImage('blood_decal', 19.6, 7.1, { scale: 0.9, rotate: -1.2, alpha: 0.78 });
      this.bloodSpots.push({ x: 9.4 * TILE, y: 8.8 * TILE, seen: false });
      // Handprint on the wall, as if someone was dragged past it.
      this.addFloorImage('blood_hand', 6.9, 4.15, { scale: 0.95, rotate: -0.1, alpha: 0.85, depth: Math.round(4.15 * TILE) });
      this.addFloorImage('blood_hand', 7.4, 4.7, { scale: 0.7, rotate: 2.6, alpha: 0.55, depth: Math.round(4.7 * TILE) });
      if (night >= 5) {
        this.addFloorImage('wall_scrawl', 14.4, 3.45, { scale: 1.1, alpha: 0.9, depth: Math.round(3.45 * TILE) });
        if (!low) this.addFloorImage('blood_pool', 23.2, 8.6, { scale: 0.8, alpha: 0.7 });
      }
    }

    if (this.room.id === 'salle') {
      this.addFloorImage('blood_hand', 5.9, 8.55, { scale: 0.62, rotate: 0.5, alpha: 0.9, depth: Math.round(9.4 * TILE) + 6 });
      this.addFloorImage('blood_decal', 7.3, 10.4, { scale: 0.85, rotate: -0.6, alpha: 0.8 });
      this.addFloorImage('blood_decal', 14.8, 6.8, { scale: 0.55, rotate: 1.4, alpha: 0.6 });
      this.bloodSpots.push({ x: 7.3 * TILE, y: 10.4 * TILE, seen: false });
    }

    if (this.room.id === 'technique') {
      if (night >= 5) {
        this.addFloorImage('blood_pool', 17.5, 8.7, { scale: 1.05, rotate: 0.1, alpha: 0.95 });
        this.addFloorImage('blood_decal', 14.6, 9.6, { scale: 0.8, rotate: 1.8, alpha: 0.7 });
        this.addFloorImage('blood_hand', 16.5, 7.05, { scale: 0.9, rotate: 0.2, alpha: 0.9, depth: Math.round(7.2 * TILE) + 8 });
        this.bloodSpots.push({ x: 17.5 * TILE, y: 8.7 * TILE, seen: false });
        this.addFloorImage('tape', 18, 7.15, { scale: 1, rotate: -0.18, alpha: 0.9, depth: Math.round(7.15 * TILE) + 6 });
      }
      if (night >= 6) {
        // Nora's body: a hallucination the central keeps warm.
        const corpse = this.add
          .image(21.2 * TILE, 8.6 * TILE, 'p_corpse')
          .setOrigin(0.5, 1)
          .setDepth(Math.round(8.6 * TILE))
          .setAlpha(0.96);
        corpse.setRotation(-0.03);
        this.addFloorImage('blood_pool', 21.2, 8.6, { scale: 0.9, alpha: 0.75 });
      }
    }

    if (this.room.id === 'archives' && night >= 5 && !low) {
      this.addFloorImage('wall_scrawl', 10.6, 3.5, { scale: 1, alpha: 0.85, depth: Math.round(3.5 * TILE) });
      this.addFloorImage('blood_hand', 12.6, 7.5, { scale: 0.8, rotate: 0.15, alpha: 0.8, depth: Math.round(7.5 * TILE) + 4 });
      this.addFloorImage('blood_decal', 15.4, 9.9, { scale: 0.9, rotate: 0.9, alpha: 0.65 });
    }
  }

  private buildEntity(state: GameState): void {
    if (state.night < 5 || this.room.id !== 'couloir') return;
    this.scheduleEntity(Phaser.Math.Between(9000, 16000));
  }

  private scheduleEntity(delay: number): void {
    if (this.entitySeenOnce) return;
    this.entityTimer = this.time.delayedCall(delay, () => {
      if (this.transitioning || this.entity || this.entitySeenOnce) return;
      const x = 22.7 * TILE;
      const y = 5.6 * TILE;
      const e = this.add.sprite(x, y, 'entity_idle_0').setOrigin(0.5, 1).setScale(1.2).setDepth(Math.round(y)).setAlpha(0);
      this.entity = e;
      this.tweens.add({ targets: e, alpha: 0.88, duration: 900, ease: 'Sine.easeOut' });
      this.tweens.add({
        targets: e,
        x: x - 16 * U,
        duration: 2800,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      // If the player never comes close, it simply is not there any more.
      this.time.delayedCall(8000, () => {
        if (this.entity !== e) return;
        this.entity = null;
        this.tweens.killTweensOf(e);
        e.destroy();
        this.scheduleEntity(Phaser.Math.Between(20000, 34000));
      });
    });
  }

  private entitySeen(): void {
    if (!this.entity) return;
    const e = this.entity;
    this.entity = null;
    this.entitySeenOnce = true;
    if (this.entityTimer) this.entityTimer.remove(false);
    this.entityTimer = null;
    this.tweens.killTweensOf(e);
    e.destroy();
    Audio.sfx('stinger');
    Audio.sfx('breath');
    this.shake(0.0045, 240);
    if (WorldBridge.state) WorldBridge.state.stress = Math.min(100, WorldBridge.state.stress + 6);
    WorldBridge.callbacks.onScare?.('entity');
    WorldBridge.callbacks.onMessage('La silhouette était à quelques mètres. Il n’y a plus personne.');
  }

  private buildFear(state: GameState): void {
    if (state.night < 4) return;
    // First blackout, then a slow random cycle. It is only a light change, so
    // it also runs in low quality mode.
    this.fearTimer = this.time.delayedCall(Phaser.Math.Between(26000, 44000), () => this.cycleBlackout());
    if (state.flags.quality !== 'low' && !document.body.classList.contains('reduce-motion')) {
      this.redPulse = this.add
        .image(GAME_W / 2, GAME_H / 2, 'fire_glow')
        .setDisplaySize(GAME_W * 0.9, GAME_H * 0.9)
        .setDepth(3050)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(0x9c2a1c)
        .setAlpha(0);
      this.tweens.add({
        targets: this.redPulse,
        alpha: { from: state.night >= 5 ? 0.025 : 0.015, to: state.night >= 5 ? 0.085 : 0.05 },
        duration: 5200 + Math.random() * 2600,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      // Very slow camera breathing. The zoom hides the world edge.
      this.tweens.add({
        targets: this.cameras.main,
        zoom: 1.018,
        duration: 12000,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private cycleBlackout(): void {
    if (this.transitioning) {
      this.fearTimer = this.time.delayedCall(12000, () => this.cycleBlackout());
      return;
    }
    this.blackoutUntil = this.time.now + 1500;
    Audio.sfx('unplug');
    WorldBridge.callbacks.onScare?.('blackout');
    this.shake(0.0015, 120);
    this.time.delayedCall(1700, () => {
      this.blackoutUntil = 0;
      this.redrawLights();
      this.fearTimer = this.time.delayedCall(Phaser.Math.Between(50000, 88000), () => this.cycleBlackout());
    });
  }

  private buildPrompt(): void {
    const bg = this.add.graphics();
    const text = this.add
      .text(0, 0, '', { fontFamily: 'monospace', fontSize: `${Math.round(6.5 * U)}px`, color: '#e8e1d0' })
      .setOrigin(0.5, 0.5);
    this.prompt = this.add.container(0, 0, [bg, text]).setDepth(3500).setAlpha(0);
    this.promptBg = bg;
    this.promptText = text;
  }

  private updatePrompt(label: string | null): void {
    if (!this.prompt || !this.promptText || !this.promptBg) return;
    if (!label) {
      this.prompt.setAlpha(0);
      return;
    }
    this.promptText.setText(isTouch() ? 'TOUCHER' : 'E');
    const w = this.promptText.width + 10 * U;
    const h = this.promptText.height + 6 * U;
    this.promptBg.clear();
    this.promptBg.fillStyle(0x04080a, 0.9).fillRoundedRect(-w / 2, -h / 2, w, h, 3 * U);
    this.promptBg.lineStyle(1 * U, 0x8d9c97, 0.45).strokeRoundedRect(-w / 2, -h / 2, w, h, 3 * U);
    this.prompt.setPosition(Math.round(this.px), Math.round(this.py - 46 * U));
    this.prompt.setAlpha(1);
  }

  private buildObjective(): void {
    const obj = WorldBridge.objective;
    for (const m of this.markers) m.destroy();
    this.markers = [];
    if (!obj) return;
    const spot = this.findObjectiveSpot(obj);
    if (!spot) return;
    const marker = this.add.image(spot.x, spot.y, 'marker').setDepth(3300);
    this.objectiveMarker = marker;
    this.tweens.add({
      targets: marker,
      y: spot.y - 6,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.markers.push(marker);
  }

  private findObjectiveSpot(id: string): { x: number; y: number } | null {
    for (const h of this.hotspots) {
      if (h.def.id === id || h.def.action === id || h.def.action.endsWith(`:${id}`)) {
        return { x: h.x, y: h.y - 20 };
      }
    }
    for (const d of this.doors) if (d.to === id) return { x: d.x, y: d.y - 26 * U };
    for (const n of this.room.npcs) if (n.id === id) return { x: n.x * TILE, y: n.y * TILE - 34 * U };
    const spot = this.room.objectiveSpots?.[id];
    if (spot) return { x: spot.x * TILE, y: spot.y * TILE - 18 * U };
    return null;
  }

  // ── input ────────────────────────────────────────────────────────────────

  private bindInput(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    this.cursors = kb.createCursorKeys();
    this.keys = kb.addKeys('W,A,S,D,E,SPACE,SHIFT') as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.gamepad?.on('connected', () => WorldBridge.callbacks.onMessage('Manette connectée.'));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.transitioning) return;
      this.clearMoveMarker();
      const wx = p.worldX;
      const wy = p.worldY;
      // hotspots first
      for (const h of this.hotspots) {
        if (wx >= h.x - h.w / 2 && wx <= h.x + h.w / 2 && wy >= h.y - h.h && wy <= h.y + h.h / 2) {
          this.walkToHotspot(h.def);
          return;
        }
      }
      for (const d of this.doors) {
        if (wx >= d.x - d.w / 2 && wx <= d.x + d.w / 2 && wy >= d.y - d.h && wy <= d.y + d.h / 2) {
          this.useDoor(d);
          return;
        }
      }
      const tx = Math.floor(wx / TILE);
      const ty = Math.floor(wy / TILE);
      this.walkToTile(tx, ty);
    });
  }

  private isWalkable(tx: number, ty: number): boolean {
    return !!this.blocked[ty] && this.blocked[ty][tx] === false;
  }

  private nearestWalkable(tx: number, ty: number): { x: number; y: number } | null {
    if (this.isWalkable(tx, ty)) return { x: tx, y: ty };
    let best: { x: number; y: number; d: number } | null = null;
    for (let r = 1; r <= 4; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const nx = tx + dx;
          const ny = ty + dy;
          if (!this.isWalkable(nx, ny)) continue;
          const d = Math.abs(dx) + Math.abs(dy);
          if (!best || d < best.d) best = { x: nx, y: ny, d };
        }
      }
      const found = best as { x: number; y: number; d: number } | null;
      if (found) return { x: found.x, y: found.y };
    }
    return null;
  }

  private findPath(fromX: number, fromY: number, toX: number, toY: number): { x: number; y: number }[] | null {
    const sx = Math.floor(fromX / TILE);
    const sy = Math.floor(fromY / TILE);
    if (!this.isWalkable(toX, toY)) return null;
    const w = 26;
    const h = 15;
    const key = (x: number, y: number) => y * w + x;
    const open: { x: number; y: number; g: number; f: number }[] = [];
    const came = new Map<number, number>();
    const gScore = new Map<number, number>();
    const start = key(sx, sy);
    open.push({ x: sx, y: sy, g: 0, f: Math.abs(toX - sx) + Math.abs(toY - sy) });
    gScore.set(start, 0);
    const closed = new Set<number>();
    let guard = 0;
    while (open.length && guard++ < 900) {
      open.sort((a, b) => a.f - b.f);
      const cur = open.shift()!;
      const ck = key(cur.x, cur.y);
      if (cur.x === toX && cur.y === toY) {
        const path: { x: number; y: number }[] = [];
        let k: number | undefined = ck;
        while (k !== undefined) {
          path.push({ x: (k % w) * TILE + TILE / 2, y: Math.floor(k / w) * TILE + TILE / 2 });
          k = came.get(k);
        }
        path.reverse();
        path.shift();
        return path;
      }
      if (closed.has(ck)) continue;
      closed.add(ck);
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      for (const [dx, dy] of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (!this.isWalkable(nx, ny)) continue;
        const nk = key(nx, ny);
        if (closed.has(nk)) continue;
        const ng = cur.g + 1;
        if (ng < (gScore.get(nk) ?? Infinity)) {
          gScore.set(nk, ng);
          came.set(nk, ck);
          open.push({ x: nx, y: ny, g: ng, f: ng + Math.abs(toX - nx) + Math.abs(toY - ny) });
        }
      }
    }
    return null;
  }

  private walkToTile(tx: number, ty: number): void {
    this.path = null;
    const target = this.nearestWalkable(tx, ty);
    if (!target) return;
    const pts = this.findPath(this.px, this.py, target.x, target.y);
    if (!pts || !pts.length) return;
    this.path = { points: this.smoothPath(pts) };
    this.showMoveMarker(target.x * TILE + TILE / 2, target.y * TILE + TILE / 2);
  }

  private walkToHotspot(def: HotspotDef): void {
    const near = this.hotspots.find((x) => x.def.id === def.id);
    if (!near) return;
    if (this.nearHotspot(near)) {
      WorldBridge.callbacks.onAction(def.action);
      return;
    }
    let best: { tx: number; ty: number; d: number } | null = null;
    for (let dy = -2.5; dy <= 1.5; dy += 0.5) {
      for (let dx = -3; dx <= 3; dx += 0.5) {
        const tx = Math.floor((def.x + dx) * 1);
        const ty = Math.floor((def.y + dy) * 1);
        if (!this.isWalkable(tx, ty)) continue;
        const px = (def.x + dx) * TILE;
        const py = (def.y + dy) * TILE;
        const d = Math.hypot(px - def.x * TILE, py - def.y * TILE);
        if (!best || d < best.d) best = { tx, ty, d };
      }
    }
    if (!best) {
      WorldBridge.callbacks.onAction(def.action);
      return;
    }
    const pts = this.findPath(this.px, this.py, best.tx, best.ty);
    if (!pts || pts.length === 0) {
      WorldBridge.callbacks.onMessage('Vous ne pouvez pas vous approcher.');
      return;
    }
    this.path = { points: this.smoothPath(pts), action: def.action, hotspot: def };
    this.showMoveMarker(best.tx * TILE + TILE / 2, best.ty * TILE + TILE / 2);
  }

  /** Cut the grid zigzags when the straight line is clear. */
  private smoothPath(points: { x: number; y: number }[]): { x: number; y: number }[] {
    if (points.length < 2) return points;
    const out: { x: number; y: number }[] = [];
    let anchorX = this.px;
    let anchorY = this.py;
    let i = 0;
    while (i < points.length) {
      let far = i;
      for (let j = points.length - 1; j > i; j--) {
        if (this.canWalkLine(anchorX, anchorY, points[j].x, points[j].y)) {
          far = j;
          break;
        }
      }
      out.push(points[far]);
      anchorX = points[far].x;
      anchorY = points[far].y;
      i = far + 1;
    }
    return out;
  }

  private canWalkLine(x1: number, y1: number, x2: number, y2: number): boolean {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(1, Math.ceil(dist / (TILE * 0.3)));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!this.canStand(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return false;
    }
    return true;
  }

  private showMoveMarker(x: number, y: number): void {
    this.clearMoveMarker();
    const ring = this.add.graphics();
    ring.lineStyle(2 * U, 0xe0ac69, 0.95);
    ring.strokeCircle(0, 0, 9 * U);
    ring.lineStyle(1 * U, 0xe0ac69, 0.45);
    ring.strokeCircle(0, 0, 13 * U);
    const dot = this.add.graphics();
    dot.fillStyle(0xe0ac69, 1);
    dot.fillCircle(0, 0, 2 * U);
    dot.lineStyle(1.5 * U, 0xe0ac69, 0.8);
    dot.beginPath();
    dot.moveTo(0, -4 * U);
    dot.lineTo(0, -10 * U);
    dot.strokePath();
    const marker = this.add.container(x, y, [ring, dot]).setDepth(3400).setAlpha(0.95);
    this.moveMarker = marker;
    this.tweens.add({
      targets: marker,
      scale: { from: 1, to: 1.16 },
      alpha: { from: 0.95, to: 0.55 },
      duration: 720,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private clearMoveMarker(): void {
    if (!this.moveMarker) return;
    this.tweens.killTweensOf(this.moveMarker);
    this.moveMarker.destroy();
    this.moveMarker = null;
  }

  private useDoor(d: { to: string; label: string; sealed: boolean; spawnX: number; spawnY: number }): void {
    if (d.sealed) {
      Audio.sfx('error');
      WorldBridge.callbacks.onMessage(`Porte scellée — ${d.label.toLowerCase()}.`);
      return;
    }
    if (this.transitioning) return;
    this.clearMoveMarker();
    this.transitioning = true;
    Audio.sfx('door');
    this.shake(0.0015, 180);
    this.cameras.main.fadeOut(280, 2, 4, 5);
    this.time.delayedCall(300, () => {
      WorldBridge.roomId = d.to;
      // Each door carries the arrival tile in the destination room, so the
      // player comes out next to the matching door instead of the room spawn.
      WorldBridge.spawn = { x: d.spawnX, y: d.spawnY };
      this.scene.restart();
    });
  }

  private nearHotspot(h: { x: number; y: number; w: number; h: number } | undefined): boolean {
    if (!h) return false;
    const cx = h.x;
    const cy = h.y - h.h / 2;
    return Math.hypot(cx - this.px, cy - (this.py - 8 * U)) < 34 * U;
  }

  private nearestHotspot(): { def: HotspotDef; x: number; y: number; w: number; h: number } | null {
    let best: { h: { def: HotspotDef; x: number; y: number; w: number; h: number }; d: number } | null = null;
    for (const h of this.hotspots) {
      const d = Math.hypot(h.x - this.px, h.y - h.h / 2 - (this.py - 8 * U));
      if (d < 40 * U && (!best || d < best.d)) best = { h, d };
    }
    return best?.h ?? null;
  }

  // ── update ───────────────────────────────────────────────────────────────

  update(_time: number, delta: number): void {
    if (this.transitioning) return;
    const dt = Math.min(delta, 50) / 1000;
    let moved = false;
    const keyDown = this.keys;
    let vx = (this.cursors?.right.isDown || keyDown?.D.isDown ? 1 : 0) - (this.cursors?.left.isDown || keyDown?.A.isDown ? 1 : 0);
    let vy = (this.cursors?.down.isDown || keyDown?.S.isDown ? 1 : 0) - (this.cursors?.up.isDown || keyDown?.W.isDown ? 1 : 0);
    const pad = this.input.gamepad?.pad1;
    if (pad) {
      const ax = pad.axes[0]?.getValue() ?? 0;
      const ay = pad.axes[1]?.getValue() ?? 0;
      if (Math.abs(ax) > 0.28) vx = ax > 0 ? 1 : -1;
      if (Math.abs(ay) > 0.28) vy = ay > 0 ? 1 : -1;
      if (pad.A && !this.padA) {
        const near = this.nearestHotspot();
        if (near) WorldBridge.callbacks.onAction(near.def.action);
      }
      this.padA = !!pad.A;
    }

    const sprint = !!this.keys?.SHIFT?.isDown;
    const speed = sprint ? RUN_SPEED : SPEED;
    if (vx !== 0 || vy !== 0) {
      if (this.path) {
        this.path = null;
        this.clearMoveMarker();
      }
      // Normalise diagonals: without this, diagonal movement is 41 % faster.
      const len = Math.hypot(vx, vy);
      vx /= len;
      vy /= len;
      moved = this.tryMove(vx * speed * dt, vy * speed * dt);
      this.dir = Math.abs(vx) > Math.abs(vy) ? (vx > 0 ? 'right' : 'left') : vy > 0 ? 'down' : 'up';
    } else if (this.path && this.path.points.length) {
      const pt = this.path.points[0];
      const dx = pt.x - this.px;
      const dy = pt.y - this.py;
      const dist = Math.hypot(dx, dy);
      if (dist < 2.5) {
        this.path.points.shift();
        if (!this.path.points.length) {
          const finished = this.path;
          this.path = null;
          this.clearMoveMarker();
          if (finished.action) {
            WorldBridge.callbacks.onAction(finished.action);
          }
        }
      } else {
        const step = Math.min(SPEED * dt, dist);
        const nx = this.px + (dx / dist) * step;
        const ny = this.py + (dy / dist) * step;
        if (this.canStand(nx, this.py)) this.px = nx;
        if (this.canStand(this.px, ny)) this.py = ny;
        this.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
        moved = true;
      }
    }

    if (this.keys?.E?.isDown || this.keys?.SPACE?.isDown) {
      const near = this.nearestHotspot();
      if (near && !this.justPressedE) {
        this.justPressedE = true;
        WorldBridge.callbacks.onAction(near.def.action);
      }
    } else this.justPressedE = false;

    if (moved) {
      this.idleClock = 0;
      if (!this.walking) {
        this.walking = true;
        this.walkClock = 0;
        this.walkFrame = 0;
      }
      this.walkClock += dt;
      const stepInterval = sprint ? 0.095 : 0.145;
      if (this.walkClock > stepInterval) {
        this.walkClock = 0;
        this.walkFrame = (this.walkFrame + 1) % 4;
        const frame = [1, 0, 3, 0][this.walkFrame];
        this.setSkin(`ch_leo_${this.dir}_${frame}`);
        if (this.walkFrame === 1 || this.walkFrame === 3) {
          Audio.sfx(`step_${this.room.floor}`);
          this.spawnStepDust(sprint);
        }
      }
    } else {
      this.idleClock += dt;
      if (this.walking) {
        this.walking = false;
        this.setSkin(`ch_leo_${this.dir}_0`);
      }
      if (this.idleClock > 4.2) {
        this.idleClock = 0;
        this.setSkin(`ch_leo_${this.dir}_2`);
        this.time.delayedCall(220, () => {
          if (this.player.active && !this.walking) this.setSkin(`ch_leo_${this.dir}_0`);
        });
      }
    }
    const bob = moved ? (this.walkFrame === 1 ? -1 : this.walkFrame === 3 ? 0.5 : 0) : 0;
    this.player.setPosition(Math.round(this.px), Math.round(this.py + bob));
    this.player.setDepth(Math.round(this.py));
    if (this.prompt && this.prompt.alpha > 0) this.prompt.setPosition(Math.round(this.px), Math.round(this.py - 46 * U));
    for (const r of this.rainLayers) r.tilePositionY -= dt * 90;
    for (const s of this.scanLayers) s.tilePositionY += dt * 14;

    this.lightClock += dt;
    if (this.lightClock > 0.16) {
      this.lightClock = 0;
      this.redrawLights();
    }

    // The pale figure only exists while the player is not looking closely.
    if (this.entity) {
      const d = Math.hypot(this.entity.x - this.px, this.entity.y - this.py);
      if (d < 5.2 * TILE) {
        this.entitySeen();
      } else {
        this.entityFrameClock += dt;
        if (this.entityFrameClock > 0.85) {
          this.entityFrameClock = 0;
          this.entity.setTexture(this.entity.texture.key.endsWith('_0') ? 'entity_idle_1' : 'entity_idle_0');
        }
      }
    }

    // Stepping in blood is a quiet, physical scare. It fires once per stain.
    const st = WorldBridge.state;
    if (st && st.night >= 4) {
      for (const spot of this.bloodSpots) {
        if (spot.seen) continue;
        if (Math.hypot(spot.x - this.px, spot.y - this.py) < 62) {
          spot.seen = true;
          st.stress = Math.min(100, st.stress + 2);
          Audio.sfx('step_concrete');
          WorldBridge.callbacks.onScare?.('blood');
          WorldBridge.callbacks.onMessage('Le sol est poisseux. Ce n’est pas du café.');
        }
      }
    }
    this.nearHint();
  }

  private shake(strength = 0.002, duration = 140): void {
    if (document.body.classList.contains('reduce-motion')) return;
    this.cameras.main.shake(duration, strength);
  }

  private spawnStepDust(running = false): void {
    if (WorldBridge.state?.flags.quality === 'low') return;
    const d = this.add
      .image(this.px + Phaser.Math.Between(-3, 3) * U, this.py - 1 * U, 'dust')
      .setDepth(Math.round(this.py) - 1)
      .setAlpha(running ? 0.4 : 0.28)
      .setScale(running ? 1.8 : 1.35);
    this.tweens.add({
      targets: d,
      y: d.y - 5 * U,
      alpha: 0,
      scale: 2.4,
      duration: 480,
      onComplete: () => d.destroy(),
    });
  }

  private padA = false;
  private justPressedE = false;

  /** Avoid a texture upload every frame while the player is idle. */
  private setSkin(key: string): void {
    if (this.skin === key) return;
    this.skin = key;
    this.player.setTexture(key);
  }

  private canStand(x: number, y: number): boolean {
    const r = 3 * U;
    const pts = [
      [x - r, y - 2 * U],
      [x + r, y - 2 * U],
      [x - r, y - 0.5 * U],
      [x + r, y - 0.5 * U],
    ];
    for (const [px, py] of pts) {
      const tx = Math.floor(px / TILE);
      const ty = Math.floor(py / TILE);
      if (!this.isWalkable(tx, ty)) return false;
    }
    return true;
  }

  private tryMove(dx: number, dy: number): boolean {
    let moved = false;
    if (this.canStand(this.px + dx, this.py)) {
      this.px += dx;
      moved = moved || dx !== 0;
    }
    if (this.canStand(this.px, this.py + dy)) {
      this.py += dy;
      moved = moved || dy !== 0;
    }
    return moved;
  }

  private nearHint(force = false): void {
    const h = this.nearestHotspot();
    const label = h?.def.label ?? null;
    if (force || label !== this.lastNear) {
      this.lastNear = label;
      WorldBridge.callbacks.onNear(label);
      this.updatePrompt(label);
    }
    // objective pulse
    if (this.objectiveMarker) {
      this.objectiveMarker.setAlpha(0.65 + Math.sin(this.time.now / 300) * 0.35);
    }
  }

  setObjective(id: string | null): void {
    WorldBridge.objective = id;
    if (this.scene.isActive()) this.buildObjective();
  }

  showMessage(text: string): void {
    WorldBridge.callbacks.onMessage(text);
  }
}

// Prevent unused import warnings for types used only in annotations.
export type { RoomDef };
