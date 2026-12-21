import type { Settings } from './types';
import { emitSoundCaption } from './a11y';
import {
  MUSIC_LOOPS,
  RING_PATTERNS,
  audioProfile,
  effectiveBusGains,
  heartbeatInterval,
  nightAudioSpec,
  ringModeForTone,
  type LoopNote,
  type MusicLoop,
  type RingMode,
} from './audio-model';
import { stopVibration, vibrate, vibrationKindForRing, type VibrationKind } from './feedback';

/**
 * Procedural audio engine. Everything is synthesised at runtime with WebAudio:
 * no external audio assets are needed, and the game works offline.
 * Voices are not recorded: dialogue uses text and subtle "voice" blips.
 * v4.2 adds a dedicated ambience bus, per-night beds, two composed loops,
 * phone line noise, entity-driven heartbeat and a reduced mobile profile.
 */

type MusicKind = 'menu' | 'night' | 'tension' | 'void' | 'warm' | 'ines' | 'sonia' | 'kessler' | 'ilya' | 'none';

function midi(n: number): number {
  return 440 * Math.pow(2, (n - 69) / 12);
}

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private ambienceBus: GainNode | null = null;
  private voiceBus: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  private reverbWet: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private settings: Settings = {
    master: 0.85,
    music: 0.55,
    sfx: 0.8,
    voice: 0.7,
    ambience: 0.65,
    muted: false,
    reducedAudio: false,
    newPlayer: true,
    vibration: true,
    textSpeed: 1,
    crt: true,
    quality: 'high',
    autoQuality: true,
    reduceMotion: false,
    textSize: 'm',
    highContrast: false,
    gore: true,
    dyslexiaFont: false,
    reduceEffects: false,
    reduceShake: false,
    reduceFlashing: false,
    untimedMode: false,
    soundSubtitles: false,
    timeTrial: true,
    locale: 'fr',
    captionSize: 'm',
  };
  private profile = audioProfile({ reducedAudio: false });
  private ambience: { stop: () => void } | null = null;
  private nightLayers: { stop: () => void }[] = [];
  private night = 0;
  private ringTimer: number | null = null;
  private ringVoice: { stop: () => void } | null = null;
  private ringMode: RingMode = 'normal';
  private holdTimer: number | null = null;
  private musicTimer: number | null = null;
  private loopTimer: number | null = null;
  private loopGain: GainNode | null = null;
  private loopNextAt = 0;
  private musicKind: MusicKind = 'none';
  private lineNoise: { stop: () => void } | null = null;
  private entityProximity = 0;
  private tension = 0;
  private fearFloor = 0;
  private lastBlip = 0;
  private ambienceKind = '';
  private rain: { stop: () => void } | null = null;
  private drone: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  private heartTimer: number | null = null;
  private heartInterval = 0;
  private sfxCount = 0;
  private blipCount = 0;
  private lastSfx = '';
  // v4.6 — mobile lifecycle: robust suspension and clean restart after lock screen / phone call.
  private ringWanted = false;
  private holdWanted = false;
  private lineNoiseWanted = false;
  private lineNoiseMode: RingMode = 'normal';
  private backgrounded = false;
  private suspendedByLifecycle = false;
  private lifecycleBound = false;
  private suspendCount = 0;
  private resumeCount = 0;
  private resumeFailures = 0;
  private lastResumeReason = '';
  // v6.2 — moteur différé : nappes par nuit, sons d'appel, réverbération de pièce, panoramique des voix.
  private v62: { setNight(n: number): void; stop(): void; sfx(name: string): boolean; panFor(speaker: string): number; debug(): Record<string, unknown> } | null = null;
  private v62Loading = false;

  private ensureV62(): void {
    if (this.v62 || this.v62Loading || !this.ctx) return;
    this.v62Loading = true;
    void import('./audio-engine-v62')
      .then((m) => {
        if (!this.ctx || !this.ambienceBus || !this.sfxBus || !this.voiceBus || !this.reverb) return;
        this.v62 = m.attachAudioV62({
          ctx: this.ctx,
          ambienceBus: this.ambienceBus,
          sfxBus: this.sfxBus,
          voiceBus: this.voiceBus,
          reverb: this.reverb,
          night: () => this.night,
          scale: () => this.profile.ambienceScale,
          reduced: () => this.profile.reduced,
          settings: () => this.settings,
        });
        if (this.night > 0) this.v62.setNight(this.night);
      })
      .catch(() => {
        this.v62Loading = false;
      });
  }

  init(settings: Settings): void {
    this.settings = settings;
    this.profile = audioProfile(settings);
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      this.applyVolumes();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = settings.muted ? 0 : settings.master;
    // Master limiter: the engine layers many noisy sources at once. Keeping a
    // compressor on the master bus prevents clipping on loud stingers.
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -14;
    this.limiter.knee.value = 12;
    this.limiter.ratio.value = 8;
    this.limiter.attack.value = 0.003;
    this.limiter.release.value = 0.25;
    this.master.connect(this.limiter);
    this.limiter.connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = settings.music * 0.6;
    this.musicBus.connect(this.master);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = settings.sfx;
    this.sfxBus.connect(this.master);

    this.ambienceBus = ctx.createGain();
    this.ambienceBus.gain.value = settings.ambience;
    this.ambienceBus.connect(this.master);

    this.voiceBus = ctx.createGain();
    this.voiceBus.gain.value = settings.voice;
    this.voiceBus.connect(this.master);

    // Generated plate-like reverb.
    const len = Math.floor(ctx.sampleRate * 2.2);
    const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = impulse.getChannelData(c);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.1);
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = this.profile.reverb ? 0.5 : 0;
    conv.connect(wet);
    wet.connect(this.master);
    this.reverb = conv;
    this.reverbWet = wet;

    const nlen = ctx.sampleRate * 2;
    const nb = ctx.createBuffer(1, nlen, ctx.sampleRate);
    const nd = nb.getChannelData(0);
    let last = 0;
    for (let i = 0; i < nlen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      nd[i] = last * 3.2;
    }
    this.noiseBuffer = nb;

    // Low tension drone. It stays silent until the stress rises.
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0;
    droneGain.connect(this.ambienceBus ?? this.master);
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 120;
    const droneA = ctx.createOscillator();
    droneA.type = 'sawtooth';
    droneA.frequency.value = 38;
    const droneB = ctx.createOscillator();
    droneB.type = 'sine';
    droneB.frequency.value = 57;
    droneA.connect(droneFilter);
    droneB.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneA.start();
    droneB.start();
    this.drone = { gain: droneGain, filter: droneFilter };

    this.bindLifecycle();
    this.applyVolumes();
    if (this.night > 0) this.buildNightLayers();
    this.ensureV62();
  }

  /** v4.6 — one lifecycle listener set: tab hidden, lock screen, app switch, phone call, bfcache. */
  private bindLifecycle(): void {
    if (this.lifecycleBound) return;
    this.lifecycleBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || document.visibilityState === 'hidden') this.suspendForBackground();
      else this.resumeFromBackground('visible');
    });
    window.addEventListener('pagehide', () => this.suspendForBackground());
    window.addEventListener('pageshow', () => {
      this.backgrounded = false;
      this.resumeFromBackground('pageshow');
    });
    window.addEventListener('focus', () => {
      if (!this.backgrounded) this.resumeFromBackground('focus');
    });
    this.ctx?.addEventListener('statechange', () => {
      // iOS may move the context to the non-standard 'interrupted' state
      // (incoming call, Siri, other audio app) and back on its own.
      if (!this.ctx) return;
      if (this.ctx.state === 'running' && !this.backgrounded) this.restartLifecycleAudio();
    });
    const gesture = (): void => {
      this.resumeFromBackground('gesture');
    };
    window.addEventListener('pointerdown', gesture, true);
    window.addEventListener('keydown', gesture, true);
    window.addEventListener('touchstart', gesture, { capture: true, passive: true });
  }

  /** Suspend WebAudio and remember every looping output that must come back. */
  private suspendForBackground(): void {
    const ctx = this.ctx;
    if (!ctx || this.backgrounded) return;
    this.backgrounded = true;
    this.suspendedByLifecycle = true;
    this.suspendCount += 1;
    if (this.ringTimer !== null) {
      this.ringWanted = true;
      window.clearInterval(this.ringTimer);
      this.ringTimer = null;
    }
    if (this.holdTimer !== null) {
      this.holdWanted = true;
      window.clearInterval(this.holdTimer);
      this.holdTimer = null;
    }
    if (this.lineNoise) {
      // Stop the public wrapper, but keep the intent so it restarts on return.
      this.lineNoiseWanted = true;
      const stop = this.lineNoise.stop;
      this.lineNoise = null;
      try {
        stop();
      } catch {
        /* ignore */
      }
    }
    stopVibration(navigator);
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') return;
    try {
      const p = ctx.suspend() as Promise<void> | undefined;
      if (p && typeof p.catch === 'function') p.catch(() => undefined);
    } catch {
      /* ignore */
    }
  }

  /**
   * Resume WebAudio after background, lock screen, phone call, bfcache or a
   * fresh user gesture. Returns true when the context is usable or resuming.
   */
  resumeFromBackground(reason = 'visible'): boolean {
    const ctx = this.ctx;
    if (!ctx) return false;
    const wasBackgrounded = this.backgrounded;
    this.backgrounded = false;
    this.lastResumeReason = reason;
    if (ctx.state === 'running') {
      if (wasBackgrounded) {
        this.resumeCount += 1;
        this.suspendedByLifecycle = false;
      }
      this.restartLifecycleAudio();
      return true;
    }
    try {
      const result = ctx.resume() as Promise<void> | undefined;
      if (result && typeof result.then === 'function') {
        result
          .then(() => {
            if (!this.ctx) return;
            this.resumeCount += 1;
            this.suspendedByLifecycle = false;
            this.applyVolumes();
            this.restartLifecycleAudio();
          })
          .catch(() => {
            this.resumeFailures += 1;
          });
      } else {
        this.resumeCount += 1;
        this.suspendedByLifecycle = false;
        this.restartLifecycleAudio();
      }
    } catch {
      this.resumeFailures += 1;
    }
    return true;
  }

  /** Restart the ring / hold / line hiss that were interrupted by the system. */
  private restartLifecycleAudio(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (this.ringWanted && this.ringTimer === null) this.startRing(this.ringMode);
    if (this.holdWanted && this.holdTimer === null) this.startHold();
    if (this.lineNoiseWanted && !this.lineNoise) this.startLineNoise(this.lineNoiseMode);
  }

  get ready(): boolean {
    return !!this.ctx;
  }

  applySettings(settings: Settings): void {
    const wasReduced = this.profile.reduced;
    this.settings = settings;
    this.profile = audioProfile(settings);
    if (this.reverbWet && this.ctx) this.reverbWet.gain.setTargetAtTime(this.profile.reverb ? 0.5 : 0, this.ctx.currentTime, 0.1);
    if (wasReduced !== this.profile.reduced && this.night > 0) this.buildNightLayers();
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const g = effectiveBusGains(this.settings);
    this.master?.gain.setTargetAtTime(g.master, t, 0.03);
    this.musicBus?.gain.setTargetAtTime(g.music, t, 0.05);
    this.sfxBus?.gain.setTargetAtTime(g.sfx, t, 0.05);
    this.ambienceBus?.gain.setTargetAtTime(g.ambience, t, 0.08);
    this.voiceBus?.gain.setTargetAtTime(g.voice, t, 0.05);
  }

  private get now(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  private noise(dur: number, gain: number, filterFreq = 1200, type: BiquadFilterType = 'lowpass', dest?: AudioNode): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    g.gain.setValueAtTime(gain, this.now);
    g.gain.exponentialRampToValueAtTime(0.0001, this.now + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest ?? this.sfxBus ?? this.master!);
    src.start();
    src.stop(this.now + dur + 0.05);
  }

  private tone(
    freq: number,
    dur: number,
    opts: { type?: OscillatorType; gain?: number; glide?: number; attack?: number; dest?: AudioNode; detune?: number; filter?: number } = {},
  ): void {
    if (!this.ctx) return;
    const { type = 'sine', gain = 0.08, glide, attack = 0.01, dest, detune = 0, filter } = opts;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    if (detune) osc.detune.value = detune;
    if (glide !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, glide), this.now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, this.now);
    g.gain.linearRampToValueAtTime(gain, this.now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, this.now + dur);
    let node: AudioNode = osc;
    if (filter) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = filter;
      node.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(dest ?? this.sfxBus ?? this.master!);
    osc.start();
    osc.stop(this.now + dur + 0.05);
  }

  // ── Ambience ───────────────────────────────────────────────────────────────

  ambience_(kind: 'lobby' | 'night' | 'deep' | 'none' | 'fire' | 'breathing' | 'cauchemar' | 'aube'): void {
    if (!this.ctx || !this.noiseBuffer) return;
    if (this.ambienceKind === kind) return;
    this.ambienceKind = kind;
    this.ambience?.stop();
    this.ambience = null;
    if (kind === 'none') return;
    // v6.1 — sous-titres sonores des deux nouvelles nappes (Cauchemar, fin parfaite).
    if (this.settings.soundSubtitles && (kind === 'cauchemar' || kind === 'aube')) {
      emitSoundCaption(kind === 'cauchemar' ? 'nappe_cauchemar' : 'nappe_aube');
    }

    const ctx = this.ctx;
    const blend = ctx.createGain();
    blend.gain.value = 0;
    const baseLevel = kind === 'deep' ? 0.2 : kind === 'fire' ? 0.18 : kind === 'breathing' ? 0.16 : kind === 'cauchemar' ? 0.21 : kind === 'aube' ? 0.17 : 0.14;
    const spec = nightAudioSpec(this.night || 1);
    const isFire = kind === 'fire';
    const isBreathing = kind === 'breathing';
    const isCauchemar = kind === 'cauchemar';
    const isAube = kind === 'aube';
    const freeBed = isFire || isBreathing || isCauchemar || isAube;
    const roomScale = freeBed ? 1 : spec.room / 0.13;
    const level = baseLevel * roomScale * (freeBed ? 1 : this.profile.ambienceScale);
    blend.gain.linearRampToValueAtTime(level, this.now + 1.6);
    blend.connect(this.ambienceBus ?? this.master!);

    // Ventilation: filtered noise.
    const air = ctx.createBufferSource();
    air.buffer = this.noiseBuffer;
    air.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = kind === 'deep' ? 220 : isFire ? 1500 : isBreathing ? 620 : isCauchemar ? 160 : isAube ? 2600 : 420;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 60;
    air.connect(lp);
    lp.connect(hp);
    hp.connect(blend);
    air.start();

    // Electrical hum.
    const hum = ctx.createOscillator();
    hum.type = 'sawtooth';
    hum.frequency.value = isAube ? 110 : isCauchemar ? 38 : 50;
    const humF = ctx.createBiquadFilter();
    humF.type = 'lowpass';
    humF.frequency.value = 180;
    const humG = ctx.createGain();
    humG.gain.value = kind === 'deep' || isCauchemar ? 0.05 : isFire ? 0.022 : isAube ? 0.006 : 0.028;
    hum.connect(humF);
    humF.connect(humG);
    humG.connect(blend);
    hum.start();

    // Slow breathing of the building.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = isBreathing ? 0.22 : isFire ? 0.15 : isCauchemar ? 0.18 : isAube ? 0.05 : 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.03;
    lfo.connect(lfoGain);
    lfoGain.connect(blend.gain);
    lfo.start();

    // v6.1 — voix propre de la nappe Cauchemar (sub pulsé) ou de l'aube (accord clair).
    const extraOscs: OscillatorNode[] = [];
    if (isCauchemar || isAube) {
      const freqs: Array<[number, number, OscillatorType, number]> = isAube
        ? [[220, 0.014, 'sine', 1800], [330, 0.011, 'sine', 1600], [440, 0.008, 'sine', 1500]]
        : [[41, 0.03, 'sawtooth', 150]];
      for (const [fr, gn, type, cutoff] of freqs) {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = fr;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = cutoff;
        const g = ctx.createGain();
        g.gain.value = gn;
        osc.connect(f);
        f.connect(g);
        g.connect(blend);
        osc.start();
        extraOscs.push(osc);
      }
    }

    // Distant keyboard / chair sounds.
    const timer = window.setInterval(
      () => {
        if (!this.ctx || document.hidden) return;
        // Reduced mobile profile keeps the beds but drops random one-shots.
        if (!this.profile.randomEvents) return;
        const r = Math.random();
        if (isFire) {
          if (r < 0.52) this.noise(0.06, 0.03, 2400, 'highpass');
          else if (r < 0.78) this.tone(70 + Math.random() * 40, 0.3, { type: 'sine', gain: 0.02 });
          else this.sfx('drip');
          return;
        }
        if (isBreathing) {
          this.sfx('breath');
          if (r < 0.16) this.sfx('whisper');
          return;
        }
        if (isCauchemar) {
          if (r < 0.45) this.tone(42 + Math.random() * 8, 0.9, { type: 'sine', gain: 0.03, glide: 32 });
          else if (r < 0.68) this.sfx('whisper');
          else if (r < 0.82) this.noise(0.3, 0.025, 220, 'lowpass');
          return;
        }
        if (isAube) {
          if (r < 0.35) this.tone(660 + Math.random() * 220, 1.4, { type: 'sine', gain: 0.012, dest: this.reverb ?? undefined });
          else if (r < 0.55) this.tone(440, 1.8, { type: 'sine', gain: 0.01, dest: this.reverb ?? undefined });
          return;
        }
        if (r < 0.32) this.noise(0.035, 0.03, 2600, 'bandpass');
        else if (r < 0.55) this.tone(90 + Math.random() * 50, 0.18, { type: 'sine', gain: 0.02 });
        else if (r < 0.62) this.noise(0.5, 0.02, 240, 'lowpass');
        else if (r < 0.66) this.farPhone();
      },
      kind === 'deep' || isCauchemar ? 5200 : isBreathing ? 4200 : isFire ? 2200 : isAube ? 6400 : 7600,
    );

    this.ambience = {
      stop: () => {
        window.clearInterval(timer);
        try {
          blend.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
          window.setTimeout(() => {
            try {
              air.stop();
              hum.stop();
              lfo.stop();
              for (const osc of extraOscs) osc.stop();
            } catch {
              /* already stopped */
            }
          }, 900);
        } catch {
          /* ignore */
        }
      },
    };
    void lfo;
  }

  /** Public horror ambience helper. `void` uses the deepest room tone. */
  ambienceHorror(kind: 'fire' | 'void' | 'deep' | 'breathing'): void {
    this.ambience_(kind === 'void' ? 'deep' : kind);
  }

  /** v4.2 — each night has its own background: neon, rain, wind, hum, silence. */
  setNight(night: number): void {
    const n = Math.max(1, Math.min(11, Math.round(night)));
    if (this.night === n && this.nightLayers.length) return;
    this.night = n;
    this.buildNightLayers();
    // Room tone level depends on the night: restart it so the new level applies.
    if (this.ambienceKind === 'night' || this.ambienceKind === 'deep') {
      const k = this.ambienceKind;
      this.ambienceKind = '';
      this.ambience_(k);
    }
    if (this.v62) this.v62.setNight(n);
    else this.ensureV62();
  }

  private stopNightLayers(): void {
    for (const layer of this.nightLayers) {
      try {
        layer.stop();
      } catch {
        /* ignore */
      }
    }
    this.nightLayers = [];
  }

  private buildNightLayers(): void {
    if (!this.ctx || !this.noiseBuffer) return;
    this.stopNightLayers();
    const ctx = this.ctx;
    const bus = this.ambienceBus ?? this.master;
    if (!bus) return;
    const spec = nightAudioSpec(this.night || 1);
    const scale = this.profile.ambienceScale;
    const reduced = this.profile.reduced;
    const stops: Array<() => void> = [];
    const add = (stop: () => void) => stops.push(stop);

    const gainTo = (level: number) => {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.gain.linearRampToValueAtTime(Math.max(0.0001, level), this.now + 1.8);
      g.connect(bus);
      return g;
    };

    // 1. Neon buzz: 100 Hz + 50 Hz through a narrow band, with a slow flicker.
    if (spec.neon > 0) {
      const g = gainTo(spec.neon * scale);
      const o1 = ctx.createOscillator();
      o1.type = 'sawtooth';
      o1.frequency.value = 100;
      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.value = 50;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 220;
      bp.Q.value = 1.4;
      const flick = ctx.createOscillator();
      flick.type = 'sine';
      flick.frequency.value = 0.37 + (this.night % 3) * 0.11;
      const flickGain = ctx.createGain();
      flickGain.gain.value = spec.neon * scale * 0.22;
      flick.connect(flickGain);
      flickGain.connect(g.gain);
      o1.connect(bp);
      o2.connect(bp);
      bp.connect(g);
      o1.start();
      o2.start();
      flick.start();
      add(() => {
        g.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
        window.setTimeout(() => {
          try {
            o1.stop();
            o2.stop();
            flick.stop();
          } catch {
            /* stopped */
          }
        }, 900);
      });
    }

    // 2. Rain bed outside the windows (reduced profile skips it).
    if (spec.rain > 0 && !reduced) {
      const g = gainTo(spec.rain * scale);
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 500;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2600;
      src.connect(hp);
      hp.connect(lp);
      lp.connect(g);
      src.start();
      add(() => {
        g.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
        window.setTimeout(() => {
          try {
            src.stop();
          } catch {
            /* stopped */
          }
        }, 900);
      });
    }

    // 3. Wind through the old ducts, with a slow filter sweep.
    if (spec.wind > 0 && !reduced) {
      const g = gainTo(spec.wind * scale);
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 320;
      bp.Q.value = 0.8;
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.06 + (this.night % 3) * 0.012;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 140;
      lfo.connect(lfoGain);
      lfoGain.connect(bp.frequency);
      src.connect(bp);
      bp.connect(g);
      src.start();
      lfo.start();
      add(() => {
        g.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
        window.setTimeout(() => {
          try {
            src.stop();
            lfo.stop();
          } catch {
            /* stopped */
          }
        }, 900);
      });
    }

    // 4. Deep electrical hum of the building.
    if (spec.hum > 0) {
      const g = gainTo(spec.hum * scale);
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = 31 + (this.night === 6 ? 4 : 0);
      const o2 = ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = 62;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 140;
      o.connect(lp);
      o2.connect(lp);
      lp.connect(g);
      o.start();
      o2.start();
      add(() => {
        g.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
        window.setTimeout(() => {
          try {
            o.stop();
            o2.stop();
          } catch {
            /* stopped */
          }
        }, 900);
      });
    }

    this.nightLayers = stops.map((stop) => ({ stop }));
  }

  /** Rain layer for rooms with windows. Independent from the room tone. */
  setRain(on: boolean): void {
    if (!this.ctx || !this.noiseBuffer) return;
    if (on && !this.rain) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 700;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 6200;
      const g = ctx.createGain();
      g.gain.value = 0;
      g.gain.linearRampToValueAtTime(this.profile.reduced ? 0.035 : 0.05, this.now + 1.4);
      src.connect(hp);
      hp.connect(lp);
      lp.connect(g);
      g.connect(this.ambienceBus ?? this.master!);
      src.start();
      this.rain = {
        stop: () => {
          try {
            g.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
            window.setTimeout(() => {
              try {
                src.stop();
              } catch {
                /* already stopped */
              }
            }, 900);
          } catch {
            /* ignore */
          }
        },
      };
    } else if (!on && this.rain) {
      this.rain.stop();
      this.rain = null;
    }
  }

  private farPhone(): void {
    if (!this.ctx) return;
    const t = this.now;
    for (let i = 0; i < 2; i++) {
      const at = t + i * 0.42;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 660;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(0.012, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.32);
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 900;
      osc.connect(f);
      f.connect(g);
      g.connect(this.musicBus!);
      osc.start(at);
      osc.stop(at + 0.4);
    }
  }

  // ── Music ──────────────────────────────────────────────────────────────────

  music(kind: MusicKind): void {
    if (!this.ctx) return;
    if (this.musicKind === kind) return;
    this.musicKind = kind;
    if (this.musicTimer) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
    if (this.loopTimer) window.clearInterval(this.loopTimer);
    this.loopTimer = null;
    const oldLoop = this.loopGain;
    if (oldLoop) {
      try {
        oldLoop.gain.setTargetAtTime(0, this.now, 0.3);
        window.setTimeout(() => oldLoop.disconnect(), 1500);
      } catch {
        /* ignore */
      }
    }
    this.loopGain = null;
    if (kind === 'none' || !this.musicBus) return;
    const out = this.ctx.createGain();
    out.gain.value = 0;
    out.gain.linearRampToValueAtTime(1, this.now + 0.8);
    out.connect(this.musicBus);
    this.loopGain = out;

    // v4.2 — two composed, deterministic loops (menu and tension).
    if (kind === 'menu' || kind === 'tension') {
      this.startLoop(MUSIC_LOOPS[kind], out);
      return;
    }

    const scales: Record<MusicKind, number[]> = {
      menu: [38, 41, 45, 46, 48, 53],
      night: [36, 41, 43, 46, 48],
      tension: [34, 35, 41, 42, 46, 47],
      void: [28, 29, 31, 36, 38],
      warm: [43, 48, 50, 52, 55, 57],
      ines: [41, 45, 48, 50, 53, 57],
      sonia: [38, 41, 44, 46, 50, 53],
      kessler: [31, 34, 38, 41, 43, 46],
      ilya: [33, 36, 40, 43, 45, 48],
      none: [],
    };
    const k = kind as MusicKind;
    const scale = scales[k];
    const period = k === 'void' ? 5200 : k === 'ines' ? 4800 : k === 'sonia' ? 4600 : k === 'kessler' ? 3800 : k === 'ilya' ? 5600 : 4200;
    const warm = k === 'warm' || k === 'ines' || k === 'ilya';
    let step = 0;
    const play = () => {
      if (!this.ctx || !this.musicBus || document.hidden) return;
      const n = scale[Math.floor(Math.random() * scale.length)];
      const dur = k === 'void' ? 6 : 4.2;
      this.pad(midi(n - 12), dur, warm ? 0.05 : 0.045);
      if (Math.random() < (k === 'kessler' ? 0.35 : 0.55)) this.pad(midi(n), dur * 0.7, 0.022, true);
      if (k !== 'warm' && k !== 'kessler' && !this.profile.reduced && Math.random() < 0.16) {
        this.tone(midi(n + 24), 1.8, { type: 'sine', gain: 0.018, dest: this.reverb ?? this.musicBus });
      }
      if (step % 6 === 0) this.subPulse(k === 'tension' ? 0.06 : 0.035);
      step++;
    };
    play();
    this.musicTimer = window.setInterval(play, period);
    void this.tension;
  }

  /** Schedule the composed loops note by note, with a small look-ahead window. */
  private startLoop(loop: MusicLoop, dest: GainNode): void {
    if (!this.ctx) return;
    const beatSec = 60 / loop.bpm;
    const playAt = (t0: number) => {
      for (const note of loop.notes) {
        if (this.profile.reduced && this.profile.musicVoices <= 2 && note.voice === 'bell') continue;
        if (this.profile.reduced && note.voice === 'pad' && note.midi % 2 !== 0) continue;
        this.loopVoice(note, t0 + note.beat * beatSec, beatSec, dest);
      }
    };
    this.loopNextAt = this.now + 0.12;
    playAt(this.loopNextAt);
    this.loopNextAt += loop.loopSeconds;
    this.loopTimer = window.setInterval(() => {
      if (!this.ctx || document.hidden) return;
      // After a tab restore, do not schedule in the past.
      if (this.loopNextAt < this.ctx.currentTime - 0.5) this.loopNextAt = this.ctx.currentTime + 0.15;
      if (this.loopNextAt - this.ctx.currentTime < 1.8) {
        playAt(this.loopNextAt);
        this.loopNextAt += loop.loopSeconds;
      }
    }, 500);
  }

  private loopVoice(note: LoopNote, when: number, beatSec: number, dest: GainNode): void {
    if (!this.ctx) return;
    const dur = Math.max(0.1, note.dur * beatSec);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const freq = midi(note.midi);
    let node: AudioNode = osc;
    if (note.voice === 'pad') {
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = (note.midi % 3) * 3 - 3;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 360;
      f.Q.value = 0.7;
      osc.connect(f);
      node = f;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(note.gain, when + Math.min(1.4, dur * 0.35));
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    } else if (note.voice === 'bass') {
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 150;
      osc.connect(f);
      node = f;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(note.gain, when + 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    } else if (note.voice === 'pulse') {
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(note.gain, when + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.2, Math.min(dur, 2.2)));
    } else {
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(note.gain, when + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    }
    node.connect(g);
    g.connect(dest);
    if (this.reverb && this.profile.reverb && note.voice !== 'pulse') {
      const send = this.ctx.createGain();
      send.gain.value = note.voice === 'bell' ? 0.6 : 0.22;
      g.connect(send);
      send.connect(this.reverb);
    }
    osc.start(when);
    osc.stop(when + dur + 0.1);
  }

  private pad(freq: number, dur: number, gain: number, high = false): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    osc.type = high ? 'triangle' : 'sawtooth';
    osc.frequency.value = freq;
    osc.detune.value = (Math.random() - 0.5) * 8;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = high ? 900 : 320;
    f.Q.value = 0.7;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, this.now);
    g.gain.linearRampToValueAtTime(gain, this.now + 1.4);
    g.gain.exponentialRampToValueAtTime(0.0001, this.now + dur);
    osc.connect(f);
    f.connect(g);
    g.connect(this.musicBus);
    if (this.reverb) g.connect(this.reverb);
    osc.start();
    osc.stop(this.now + dur + 0.1);
  }

  private subPulse(gain: number): void {
    this.tone(36, 2.4, { type: 'sine', gain, attack: 0.6, dest: this.musicBus ?? undefined });
  }

  setTension(v: number): void {
    const level = Math.max(this.fearFloor, Math.max(0, Math.min(1, v)));
    this.tension = level;
    if (!this.ctx) return;
    if (this.drone) {
      this.drone.gain.gain.setTargetAtTime(level * 0.022, this.now, 1.2);
      this.drone.filter.frequency.setTargetAtTime(80 + level * 220, this.now, 1.2);
    }
    this.syncHeart(level);
    if (!this.musicBus) return;
    const base = effectiveBusGains(this.settings).music;
    this.musicBus.gain.setTargetAtTime(base * (0.95 + level * 0.22), this.now, 1.2);
  }

  /**
   * v4.4 — peur progressive : plancher de tension (0..1) + cœur plus présent.
   * Le plancher ne redescend jamais sous la valeur du palier courant.
   */
  setFear(level: number): void {
    const floor = Math.max(0, Math.min(1, Number.isFinite(level) ? level : 0));
    if (Math.abs(floor - this.fearFloor) < 0.001) return;
    this.fearFloor = floor;
    if (this.ctx) this.syncHeart(this.tension);
  }

  /**
   * v4.2 — the pale figure approaching raises the heart rate even when stress
   * is still low. 0 = far, 1 = about to catch the player.
   */
  setEntityProximity(v: number): void {
    const next = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
    if (Math.abs(next - this.entityProximity) < 0.008) return;
    this.entityProximity = next;
    if (this.ctx) this.syncHeart(this.tension);
  }

  /**
   * Heartbeat rate rises with stress and with the approaching silhouette.
   * The interval only restarts when the target rate really changes.
   */
  private syncHeart(level: number): void {
    const target = heartbeatInterval(level, this.entityProximity);
    if (!this.ctx || target === null) {
      if (this.heartTimer !== null) {
        window.clearInterval(this.heartTimer);
        this.heartTimer = null;
      }
      this.heartInterval = 0;
      return;
    }
    if (this.heartTimer !== null && Math.abs(target - this.heartInterval) <= 70) return;
    if (this.heartTimer !== null) window.clearInterval(this.heartTimer);
    this.heartInterval = target;
    this.heartTimer = window.setInterval(() => {
      if (!this.ctx || document.hidden) return;
      this.sfx(this.entityProximity > 0.65 ? 'heartfast' : 'heart');
      if (Math.max(this.tension, this.entityProximity) > 0.82) {
        this.tone(31, 0.9, { type: 'sine', gain: 0.035, glide: 24 });
      }
    }, target);
  }

  /** A distant phone in the menu, before the player takes the post. */
  menuRing(): void {
    this.farPhone();
  }

  // ── Phone ──────────────────────────────────────────────────────────────────

  /** v4.2 — the ring pattern changes with the call tone (normal, odd, urgent, impossible). */
  startRing(mode: RingMode | boolean = 'normal'): void {
    const m: RingMode = typeof mode === 'boolean' ? (mode ? 'urgent' : 'normal') : mode;
    if (this.settings.soundSubtitles) emitSoundCaption('ring');
    if (!this.ctx) return;
    this.stopRing();
    const pat = RING_PATTERNS[m];
    this.ringMode = m;
    this.ringWanted = true;
    const ringOnce = () => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const t = this.now;
      for (let p = 0; p < pat.pulses; p++) {
        const at = t + p * (pat.dur + pat.gap);
        for (let i = 0; i < 2; i++) {
          const osc = this.ctx.createOscillator();
          osc.type = m === 'urgent' ? 'square' : m === 'normal' ? 'square' : 'triangle';
          osc.frequency.value = i === 0 ? pat.freqA : pat.freqB;
          if (m === 'impossible') osc.detune.value = i === 0 ? -24 : 18;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.0001, at);
          g.gain.linearRampToValueAtTime(pat.gain, at + 0.015);
          g.gain.setValueAtTime(pat.gain, at + Math.max(0.03, pat.dur - 0.05));
          g.gain.exponentialRampToValueAtTime(0.0001, at + pat.dur);
          const f = this.ctx.createBiquadFilter();
          f.type = 'bandpass';
          f.frequency.value = pat.filter;
          f.Q.value = m === 'impossible' ? 2.2 : 1.1;
          osc.connect(f);
          f.connect(g);
          g.connect(this.sfxBus!);
          osc.start(at);
          osc.stop(at + pat.dur + 0.03);
        }
        if (m === 'impossible') {
          // A low, slightly late answer under the ring: the line is not alone.
          const sub = this.ctx.createOscillator();
          sub.type = 'sine';
          sub.frequency.value = pat.freqA / 2;
          const sg = this.ctx.createGain();
          sg.gain.setValueAtTime(0.0001, at + 0.06);
          sg.gain.linearRampToValueAtTime(pat.gain * 0.35, at + 0.1);
          sg.gain.exponentialRampToValueAtTime(0.0001, at + pat.dur);
          sub.connect(sg);
          sg.connect(this.sfxBus!);
          sub.start(at + 0.06);
          sub.stop(at + pat.dur + 0.03);
        }
      }
      vibrate(navigator, vibrationKindForRing(m), this.settings.vibration);
    };
    if (this.ctx.state === 'running') ringOnce();
    this.ringTimer = window.setInterval(ringOnce, pat.intervalMs);
  }

  stopRing(): void {
    this.ringWanted = false;
    if (this.ringTimer) window.clearInterval(this.ringTimer);
    this.ringTimer = null;
    stopVibration(navigator);
    this.ringVoice?.stop();
    this.ringVoice = null;
  }

  /** v4.2 — quiet line hiss and crackles while a call is in progress. */
  startLineNoise(mode: RingMode | string = 'normal'): void {
    if (!this.ctx || !this.noiseBuffer) return;
    this.stopLineNoise();
    const ctx = this.ctx;
    const m: RingMode = mode === 'odd' || mode === 'urgent' || mode === 'impossible' ? mode : ringModeForTone(mode);
    this.lineNoiseMode = m;
    this.lineNoiseWanted = true;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = m === 'urgent' ? 1500 : m === 'impossible' ? 520 : 900;
    bp.Q.value = 0.9;
    const g = ctx.createGain();
    const level = (m === 'odd' ? 0.014 : m === 'impossible' ? 0.016 : 0.011) * (this.profile.reduced ? 0.7 : 1);
    g.gain.value = 0;
    g.gain.linearRampToValueAtTime(level, this.now + 0.25);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxBus ?? this.master!);
    src.start();
    let crackle: number | null = null;
    if (this.profile.randomEvents) {
      crackle = window.setInterval(() => {
        if (!this.ctx || this.ctx.state !== 'running' || document.hidden) return;
        this.noise(0.03, m === 'odd' ? 0.022 : 0.012, 2600, 'bandpass');
      }, m === 'odd' ? 1400 : 2600);
    }
    this.lineNoise = {
      stop: () => {
        if (crackle !== null) window.clearInterval(crackle);
        try {
          g.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
          window.setTimeout(() => {
            try {
              src.stop();
            } catch {
              /* stopped */
            }
          }, 350);
        } catch {
          /* ignore */
        }
      },
    };
  }

  stopLineNoise(): void {
    this.lineNoiseWanted = false;
    this.lineNoise?.stop();
    this.lineNoise = null;
  }

  /** Optional phone/UI vibration, gated by the setting and API support. */
  haptic(kind: VibrationKind): void {
    vibrate(navigator, kind, this.settings.vibration);
  }

  /** Console key and confirmation bleeps, distinct from the phone ring. */
  consoleBeep(kind: 'line' | 'ok' | 'alert' | 'key' = 'ok'): void {
    if (!this.ctx) return;
    if (kind === 'line') {
      this.tone(660, 0.07, { type: 'sine', gain: 0.035 });
      window.setTimeout(() => this.tone(880, 0.09, { type: 'sine', gain: 0.03 }), 70);
    } else if (kind === 'ok') {
      this.tone(560, 0.06, { type: 'triangle', gain: 0.03 });
      window.setTimeout(() => this.tone(760, 0.09, { type: 'triangle', gain: 0.025 }), 60);
    } else if (kind === 'alert') {
      this.tone(220, 0.12, { type: 'square', gain: 0.035 });
      window.setTimeout(() => this.tone(180, 0.16, { type: 'square', gain: 0.03 }), 110);
    } else {
      this.noise(0.025, 0.035, 3200, 'bandpass');
    }
  }

  /** Soft two-tone hold pattern: a caller waits on the line. */
  startHold(): void {
    if (!this.ctx) return;
    this.stopHold();
    this.holdWanted = true;
    const play = () => {
      if (!this.ctx || this.ctx.state !== 'running' || document.hidden) return;
      this.tone(392, 0.55, { type: 'sine', gain: 0.011, attack: 0.08, filter: 900 });
      this.tone(494, 0.55, { type: 'sine', gain: 0.008, attack: 0.08, filter: 900, detune: 6 });
    };
    if (this.ctx.state === 'running') play();
    this.holdTimer = window.setInterval(play, 2400);
  }

  stopHold(): void {
    this.holdWanted = false;
    if (this.holdTimer !== null) window.clearInterval(this.holdTimer);
    this.holdTimer = null;
  }

  sfx(name: string): void {
    // v5.0 — les sous-titres sonores décrivent les sons importants même sans contexte audio.
    if (this.settings.soundSubtitles) emitSoundCaption(name);
    if (!this.ctx) return;
    this.sfxCount += 1;
    this.lastSfx = name;
    // v6.2 — sons d'appel enrichis (décrocher, raccrocher, tonalités, grésillement, respiration).
    if (this.v62?.sfx(name)) return;
    switch (name) {
      case 'console_beep':
        this.consoleBeep('key');
        break;
      case 'drawer':
        // Wooden slide, then a small thunk against the stop.
        this.noise(0.24, 0.05, 520, 'bandpass');
        this.tone(118, 0.2, { type: 'triangle', gain: 0.024, glide: 82 });
        window.setTimeout(() => this.noise(0.055, 0.055, 900, 'bandpass'), 230);
        window.setTimeout(() => this.tone(72, 0.09, { type: 'sine', gain: 0.03, glide: 50 }), 230);
        break;
      case 'click':
        this.noise(0.04, 0.06, 2800, 'bandpass');
        this.tone(880, 0.03, { type: 'square', gain: 0.012 });
        break;
      case 'hover':
        this.tone(1200, 0.02, { type: 'sine', gain: 0.006 });
        break;
      case 'open':
        this.tone(320, 0.16, { type: 'sine', gain: 0.03, glide: 520 });
        break;
      case 'close':
        this.tone(420, 0.14, { type: 'sine', gain: 0.025, glide: 240 });
        break;
      case 'pickup':
        this.noise(0.05, 0.1, 3000, 'highpass');
        this.tone(140, 0.12, { type: 'triangle', gain: 0.05, glide: 90 });
        this.consoleBeep('ok');
        this.haptic('pickup');
        break;
      case 'hangup':
        this.stopLineNoise();
        this.noise(0.06, 0.06, 2200, 'bandpass');
        this.tone(90, 0.2, { type: 'triangle', gain: 0.05, glide: 60 });
        this.haptic('hangup');
        break;
      case 'type':
        this.noise(0.02, 0.03, 4000, 'bandpass');
        break;
      case 'step':
        this.noise(0.07, 0.045, 380, 'lowpass');
        this.tone(92, 0.045, { type: 'sine', gain: 0.012, glide: 70 });
        break;
      case 'step_carpet':
        // Soft felted thud, almost no high end.
        this.noise(0.075, 0.022, 240, 'lowpass');
        this.noise(0.04, 0.011, 720, 'bandpass');
        break;
      case 'step_tile':
        // Hard heel click and a short ceramic ring.
        this.noise(0.045, 0.04, 1400, 'bandpass');
        this.tone(210, 0.035, { type: 'triangle', gain: 0.012 });
        window.setTimeout(() => this.noise(0.025, 0.018, 2200, 'highpass'), 18);
        break;
      case 'step_concrete':
        // Dry grit and low weight.
        this.noise(0.075, 0.048, 520, 'lowpass');
        this.tone(88, 0.055, { type: 'sine', gain: 0.018, glide: 68 });
        break;
      case 'step_wood':
        // Hollow plank with a creak tail.
        this.noise(0.08, 0.036, 760, 'bandpass');
        this.tone(130, 0.09, { type: 'triangle', gain: 0.02, glide: 92 });
        window.setTimeout(() => this.noise(0.04, 0.016, 420, 'bandpass'), 65);
        break;
      case 'thunder':
        this.noise(2.4, 0.12, 180, 'lowpass');
        this.tone(42, 2.8, { type: 'sine', gain: 0.06, glide: 28 });
        break;
      case 'door':
        // Latch click, hinge creak, then the frame settling.
        this.noise(0.045, 0.055, 1900, 'bandpass');
        this.tone(76, 0.58, { type: 'sawtooth', gain: 0.028, glide: 48, filter: 250 });
        this.noise(0.44, 0.045, 560, 'bandpass');
        window.setTimeout(() => this.noise(0.06, 0.04, 1100, 'bandpass'), 400);
        window.setTimeout(() => this.tone(58, 0.16, { type: 'sine', gain: 0.028, glide: 40 }), 440);
        break;
      case 'paper':
        this.noise(0.22, 0.045, 3200, 'highpass');
        break;
      case 'static':
        this.noise(0.5, 0.09, 1800, 'bandpass');
        break;
      case 'burst':
        this.noise(0.35, 0.16, 900, 'lowpass');
        break;
      case 'alarm':
        for (let i = 0; i < 4; i++) {
          const at = this.now + i * 0.32;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.0001, at);
          g.gain.linearRampToValueAtTime(0.05, at + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
          const o = this.ctx.createOscillator();
          o.type = 'square';
          o.frequency.value = i % 2 ? 620 : 820;
          o.connect(g);
          g.connect(this.sfxBus!);
          o.start(at);
          o.stop(at + 0.24);
        }
        break;
      case 'heart':
        this.tone(52, 0.28, { type: 'sine', gain: 0.11, glide: 38 });
        window.setTimeout(() => this.tone(46, 0.4, { type: 'sine', gain: 0.08, glide: 34 }), 240);
        break;
      case 'heartfast':
        this.tone(58, 0.2, { type: 'sine', gain: 0.1, glide: 40 });
        window.setTimeout(() => this.tone(50, 0.26, { type: 'sine', gain: 0.075, glide: 32 }), 170);
        break;
      case 'breath':
        this.noise(0.55, 0.032, 700, 'bandpass');
        window.setTimeout(() => this.noise(0.42, 0.022, 520, 'bandpass'), 380);
        window.setTimeout(() => this.noise(0.7, 0.02, 860, 'bandpass'), 760);
        break;
      case 'scare':
        this.noise(0.35, 0.13, 2400, 'highpass');
        this.noise(0.7, 0.09, 700, 'bandpass');
        this.tone(760, 0.5, { type: 'sawtooth', gain: 0.05, glide: 70, filter: 1600 });
        this.tone(38, 0.9, { type: 'sine', gain: 0.1, glide: 24 });
        break;
      case 'whisper':
        if (!this.noiseBuffer) break;
        {
          const src = this.ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          src.loop = true;
          const bp = this.ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(1700, this.now);
          bp.frequency.linearRampToValueAtTime(850, this.now + 0.45);
          bp.frequency.linearRampToValueAtTime(2200, this.now + 0.95);
          bp.Q.value = 7;
          const bp2 = this.ctx.createBiquadFilter();
          bp2.type = 'bandpass';
          bp2.frequency.setValueAtTime(620, this.now);
          bp2.frequency.linearRampToValueAtTime(1300, this.now + 0.6);
          bp2.Q.value = 3.5;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.0001, this.now);
          g.gain.linearRampToValueAtTime(0.028, this.now + 0.09);
          g.gain.exponentialRampToValueAtTime(0.0001, this.now + 1.15);
          src.connect(bp);
          src.connect(bp2);
          bp.connect(g);
          bp2.connect(g);
          g.connect(this.sfxBus!);
          if (this.reverb) g.connect(this.reverb);
          src.start();
          src.stop(this.now + 1.2);
        }
        break;
      case 'fire':
        this.noise(1.4, 0.05, 900, 'bandpass');
        this.tone(58, 1.2, { type: 'sine', gain: 0.028, glide: 40 });
        for (let i = 0; i < 4; i++) {
          window.setTimeout(() => this.noise(0.05, 0.03, 2500, 'highpass'), 80 + i * 190);
        }
        break;
      case 'drip':
        this.tone(1100, 0.14, { type: 'sine', gain: 0.03, glide: 240, dest: this.reverb ?? this.sfxBus ?? undefined });
        this.noise(0.04, 0.02, 3200, 'highpass');
        break;
      case 'bone':
        this.noise(0.035, 0.09, 1900, 'highpass');
        this.tone(110, 0.09, { type: 'triangle', gain: 0.04, glide: 60 });
        break;
      case 'child':
        this.tone(880, 1.4, { type: 'triangle', gain: 0.022, detune: -8, dest: this.reverb ?? undefined });
        window.setTimeout(() => this.tone(1174, 1.2, { type: 'triangle', gain: 0.018, detune: 6 }), 180);
        window.setTimeout(() => this.tone(988, 1.6, { type: 'triangle', gain: 0.016, detune: -14 }), 420);
        window.setTimeout(() => this.tone(784, 2.2, { type: 'triangle', gain: 0.014, detune: 10 }), 760);
        break;
      case 'scream':
        if (!this.ctx) break;
        {
          const osc = this.ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(760, this.now);
          osc.frequency.exponentialRampToValueAtTime(290, this.now + 0.55);
          const shaper = this.ctx.createWaveShaper();
          const curve = new Float32Array(256);
          for (let i = 0; i < curve.length; i++) {
            const x = (i / (curve.length - 1)) * 2 - 1;
            curve[i] = Math.tanh(x * 3.5) * 0.6;
          }
          shaper.curve = curve;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.0001, this.now);
          g.gain.linearRampToValueAtTime(0.035, this.now + 0.04);
          g.gain.exponentialRampToValueAtTime(0.0001, this.now + 0.62);
          osc.connect(shaper);
          shaper.connect(g);
          g.connect(this.sfxBus!);
          if (this.reverb) g.connect(this.reverb);
          osc.start();
          osc.stop(this.now + 0.66);
          this.noise(0.45, 0.035, 2400, 'bandpass');
        }
        break;
      case 'metal':
        this.noise(0.55, 0.05, 2600, 'bandpass');
        this.tone(1850, 0.4, { type: 'triangle', gain: 0.02, glide: 320 });
        this.tone(90, 0.5, { type: 'sawtooth', gain: 0.025, glide: 60, filter: 500 });
        break;
      case 'stinger':
        // Fear stinger: minor-second cluster falling into a sub drop.
        this.tone(120, 1.6, { type: 'sawtooth', gain: 0.045, glide: 42, filter: 320 });
        this.tone(127, 1.3, { type: 'sawtooth', gain: 0.028, glide: 47, filter: 380, detune: 14 });
        this.tone(980, 0.5, { type: 'triangle', gain: 0.014, glide: 420 });
        this.noise(1.2, 0.05, 500, 'lowpass');
        break;
      case 'error':
        this.tone(190, 0.18, { type: 'square', gain: 0.03 });
        window.setTimeout(() => this.tone(150, 0.3, { type: 'square', gain: 0.03 }), 160);
        break;
      case 'chime':
        this.tone(880, 0.9, { type: 'sine', gain: 0.03, dest: this.reverb ?? undefined });
        this.tone(1320, 1.2, { type: 'sine', gain: 0.018, dest: this.reverb ?? undefined });
        break;
      case 'lineon':
        this.tone(500, 0.09, { type: 'sine', gain: 0.03 });
        this.noise(0.2, 0.02, 1200, 'bandpass');
        break;
      case 'hold':
        this.noise(0.05, 0.05, 2400, 'bandpass');
        this.tone(330, 0.16, { type: 'sine', gain: 0.035, glide: 260 });
        break;
      case 'ringback':
        this.tone(440, 0.35, { type: 'sine', gain: 0.028, filter: 1200 });
        window.setTimeout(() => this.tone(480, 0.35, { type: 'sine', gain: 0.028, filter: 1200 }), 450);
        break;
      case 'switch':
        this.noise(0.03, 0.05, 2000, 'bandpass');
        this.tone(2400, 0.02, { type: 'square', gain: 0.01 });
        break;
      case 'unplug':
        this.noise(0.12, 0.08, 1400, 'bandpass');
        this.tone(200, 0.5, { type: 'sawtooth', gain: 0.03, glide: 40 });
        break;
      case 'ending':
        this.pad(midi(43), 7, 0.05);
        this.pad(midi(50), 6, 0.035, true);
        break;
      case 'nightmare':
        // v6.1 — cor d'ouverture du Cauchemar : sub grave, souffle, deux tons mineurs.
        this.tone(46, 2.2, { type: 'sawtooth', gain: 0.05, glide: 32, filter: 260 });
        this.tone(52, 1.8, { type: 'sine', gain: 0.035, glide: 38 });
        this.noise(1.4, 0.05, 300, 'lowpass');
        break;
      case 'dawn':
        // v6.1 — accord clair de la fin parfaite « Aube claire ».
        this.pad(midi(52), 6, 0.04);
        this.pad(midi(59), 6, 0.03, true);
        this.pad(midi(64), 5.5, 0.025, true);
        this.tone(880, 1.2, { type: 'sine', gain: 0.02, dest: this.reverb ?? undefined });
        break;
      default:
        this.noise(0.05, 0.03, 1500, 'bandpass');
    }
  }

  blip(speaker: string): void {
    if (!this.ctx || this.ctx.currentTime - this.lastBlip < 0.045) return;
    this.lastBlip = this.ctx.currentTime;
    const base =
      speaker === 'vous'
        ? 210
        : speaker === 'appelant' || speaker === 'inconnu'
          ? 160
          : speaker === 'ines'
            ? 300
            : speaker === 'sonia'
              ? 250
              : speaker === 'kessler'
                ? 130
                : speaker === 'ilya'
                  ? 118
                  : speaker === 'systeme'
                    ? 900
                    : 185;
    const jitter = 0.86 + Math.random() * 0.22;
    this.blipCount += 1;
    // v6.2 — panoramique stéréo des voix (gauche/droite selon le personnage).
    const voiceOut: AudioNode | undefined = this.voiceBus ?? undefined;
    let out = voiceOut;
    if (voiceOut && this.v62 && typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = this.v62.panFor(speaker);
      p.connect(voiceOut);
      out = p;
    }
    // Two formants make the blip sound like a phone voice, not a beep.
    this.tone(base * jitter, 0.055, { type: 'triangle', gain: 0.018, dest: out, filter: 1400 });
    this.tone(base * jitter * 2.02, 0.04, { type: 'sine', gain: 0.007, dest: out, filter: 2200 });
    if ((speaker === 'appelant' || speaker === 'inconnu') && Math.random() < 0.18) {
      this.noise(0.028, 0.012, 2400, 'bandpass', out);
    }
  }

  /** Diagnostics for the browser test: counts and current audio states. */
  debugState(): Record<string, unknown> {
    return {
      ready: !!this.ctx,
      state: this.ctx?.state ?? 'none',
      night: this.night,
      musicKind: this.musicKind,
      ambienceKind: this.ambienceKind,
      ringMode: this.ringMode,
      ringing: this.ringTimer !== null,
      lineNoise: this.lineNoise !== null,
      heartActive: this.heartTimer !== null,
      heartInterval: this.heartInterval,
      tension: +this.tension.toFixed(3),
      entityProximity: +this.entityProximity.toFixed(3),
      reducedAudio: this.profile.reduced,
      muted: this.settings.muted,
      sfxCount: this.sfxCount,
      blipCount: this.blipCount,
      lastSfx: this.lastSfx,
      gains: effectiveBusGains(this.settings),
      nightLayers: this.nightLayers.length,
      // v4.6 — lifecycle diagnostics (used by the cut/resume browser test).
      backgrounded: this.backgrounded,
      suspendedByLifecycle: this.suspendedByLifecycle,
      suspendCount: this.suspendCount,
      resumeCount: this.resumeCount,
      resumeFailures: this.resumeFailures,
      lastResumeReason: this.lastResumeReason,
      ringWanted: this.ringWanted,
      holdWanted: this.holdWanted,
      lineNoiseWanted: this.lineNoiseWanted,
      lineNoiseMode: this.lineNoiseMode,
      // v6.2 — état du moteur différé (nappe par nuit, réverbération de pièce, sons d'appel).
      v62: this.v62?.debug() ?? null,
    };
  }

  /** A short filtered noise used for cinematic scene changes. */
  swell(): void {
    this.noise(2.2, 0.055, 420, 'lowpass', this.musicBus ?? undefined);
    this.tone(60, 2.6, { type: 'sine', gain: 0.04, attack: 0.8, dest: this.musicBus ?? undefined });
  }

  stopAll(): void {
    this.stopRing();
    this.stopHold();
    this.stopLineNoise();
    this.entityProximity = 0;
    this.setTension(0);
    if (this.heartTimer !== null) {
      window.clearInterval(this.heartTimer);
      this.heartTimer = null;
      this.heartInterval = 0;
    }
    this.setRain(false);
    this.ambience?.stop();
    this.ambience = null;
    this.ambienceKind = '';
    this.stopNightLayers();
    this.v62?.stop();
    this.night = 0;
    if (this.musicTimer) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
    if (this.loopTimer) window.clearInterval(this.loopTimer);
    this.loopTimer = null;
    this.loopGain?.disconnect();
    this.loopGain = null;
    this.musicKind = 'none';
  }
}

export const Audio = new AudioEngine();
