import type { Settings } from './types';

/**
 * Procedural audio engine. Everything is synthesised at runtime with WebAudio:
 * no external audio assets are needed, and the game works offline.
 * Voices are not recorded: dialogue uses text and subtle "voice" blips.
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
  private voiceBus: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private settings: Settings = {
    master: 0.85,
    music: 0.55,
    sfx: 0.8,
    voice: 0.7,
    textSpeed: 1,
    crt: true,
    quality: 'high',
    reduceMotion: false,
    textSize: 'm',
    highContrast: false,
    gore: true,
  };
  private ambience: { stop: () => void } | null = null;
  private ringTimer: number | null = null;
  private ringVoice: { stop: () => void } | null = null;
  private holdTimer: number | null = null;
  private musicTimer: number | null = null;
  private musicKind: MusicKind = 'none';
  private tension = 0;
  private lastBlip = 0;
  private ambienceKind = '';
  private rain: { stop: () => void } | null = null;
  private drone: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  private heartTimer: number | null = null;
  private heartInterval = 0;

  init(settings: Settings): void {
    this.settings = settings;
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
    this.master.gain.value = settings.master;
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
    wet.gain.value = 0.5;
    conv.connect(wet);
    wet.connect(this.master);
    this.reverb = conv;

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
    droneGain.connect(this.master);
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

    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend();
      else void this.ctx.resume();
    });
  }

  get ready(): boolean {
    return !!this.ctx;
  }

  applySettings(settings: Settings): void {
    this.settings = settings;
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master?.gain.setTargetAtTime(this.settings.master, t, 0.05);
    this.musicBus?.gain.setTargetAtTime(this.settings.music * 0.6, t, 0.05);
    this.sfxBus?.gain.setTargetAtTime(this.settings.sfx, t, 0.05);
    this.voiceBus?.gain.setTargetAtTime(this.settings.voice, t, 0.05);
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

  ambience_(kind: 'lobby' | 'night' | 'deep' | 'none' | 'fire' | 'breathing'): void {
    if (!this.ctx || !this.noiseBuffer) return;
    if (this.ambienceKind === kind) return;
    this.ambienceKind = kind;
    this.ambience?.stop();
    this.ambience = null;
    if (kind === 'none') return;

    const ctx = this.ctx;
    const blend = ctx.createGain();
    blend.gain.value = 0;
    const level = kind === 'deep' ? 0.2 : kind === 'fire' ? 0.18 : kind === 'breathing' ? 0.16 : 0.14;
    blend.gain.linearRampToValueAtTime(level, this.now + 1.6);
    blend.connect(this.master!);
    const isFire = kind === 'fire';
    const isBreathing = kind === 'breathing';

    // Ventilation: filtered noise.
    const air = ctx.createBufferSource();
    air.buffer = this.noiseBuffer;
    air.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = kind === 'deep' ? 220 : isFire ? 1500 : isBreathing ? 620 : 420;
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
    hum.frequency.value = 50;
    const humF = ctx.createBiquadFilter();
    humF.type = 'lowpass';
    humF.frequency.value = 180;
    const humG = ctx.createGain();
    humG.gain.value = kind === 'deep' ? 0.05 : isFire ? 0.022 : 0.028;
    hum.connect(humF);
    humF.connect(humG);
    humG.connect(blend);
    hum.start();

    // Slow breathing of the building.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = isBreathing ? 0.22 : isFire ? 0.15 : 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.03;
    lfo.connect(lfoGain);
    lfoGain.connect(blend.gain);
    lfo.start();

    // Distant keyboard / chair sounds.
    const timer = window.setInterval(
      () => {
        if (!this.ctx || document.hidden) return;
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
        if (r < 0.32) this.noise(0.035, 0.03, 2600, 'bandpass');
        else if (r < 0.55) this.tone(90 + Math.random() * 50, 0.18, { type: 'sine', gain: 0.02 });
        else if (r < 0.62) this.noise(0.5, 0.02, 240, 'lowpass');
        else if (r < 0.66) this.farPhone();
      },
      kind === 'deep' ? 5200 : isBreathing ? 4200 : isFire ? 2200 : 7600,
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
      g.gain.linearRampToValueAtTime(0.05, this.now + 1.4);
      src.connect(hp);
      hp.connect(lp);
      lp.connect(g);
      g.connect(this.master!);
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
    if (kind === 'none') return;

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
    const scale = scales[kind];
    const period =
      kind === 'tension' ? 2400 : kind === 'void' ? 5200 : kind === 'ines' ? 4800 : kind === 'sonia' ? 4600 : kind === 'kessler' ? 3800 : kind === 'ilya' ? 5600 : 4200;
    const warm = kind === 'warm' || kind === 'ines' || kind === 'ilya';
    let step = 0;
    const play = () => {
      if (!this.ctx || !this.musicBus || document.hidden) return;
      const n = scale[Math.floor(Math.random() * scale.length)];
      const dur = kind === 'void' ? 6 : 4.2;
      this.pad(midi(n - 12), dur, warm ? 0.05 : 0.045);
      if (Math.random() < (kind === 'kessler' ? 0.35 : 0.55)) this.pad(midi(n), dur * 0.7, 0.022, true);
      if (kind !== 'warm' && kind !== 'kessler' && Math.random() < 0.16) {
        this.tone(midi(n + 24), 1.8, { type: 'sine', gain: 0.018, dest: this.reverb ?? this.musicBus });
      }
      if (step % 6 === 0) this.subPulse(kind === 'tension' ? 0.06 : 0.035);
      step++;
    };
    play();
    this.musicTimer = window.setInterval(play, period);
    void this.tension;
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
    const level = Math.max(0, Math.min(1, v));
    this.tension = level;
    if (!this.ctx) return;
    if (this.drone) {
      this.drone.gain.gain.setTargetAtTime(level * 0.022, this.now, 1.2);
      this.drone.filter.frequency.setTargetAtTime(80 + level * 220, this.now, 1.2);
    }
    this.syncHeart(level);
    if (!this.musicBus) return;
    this.musicBus.gain.setTargetAtTime(this.settings.music * (0.55 + level * 0.35), this.now, 1.2);
  }

  /**
   * Heartbeat rate rises with stress: 1.3 s at 0.6, 0.45 s at 1.0.
   * The interval is only restarted when the target rate really changes, so a
   * per-second HUD update cannot postpone the beat forever.
   */
  private syncHeart(level: number): void {
    if (!this.ctx || level < 0.55) {
      if (this.heartTimer !== null) {
        window.clearInterval(this.heartTimer);
        this.heartTimer = null;
      }
      this.heartInterval = 0;
      return;
    }
    const t = Math.max(0, Math.min(1, (level - 0.6) / 0.4));
    const target = Math.round(1300 - t * 850);
    if (this.heartTimer !== null && Math.abs(target - this.heartInterval) <= 90) return;
    if (this.heartTimer !== null) window.clearInterval(this.heartTimer);
    this.heartInterval = target;
    this.heartTimer = window.setInterval(() => {
      if (!this.ctx || document.hidden) return;
      this.sfx('heart');
      if (this.tension > 0.82) {
        this.tone(31, 0.9, { type: 'sine', gain: 0.035, glide: 24 });
      }
    }, target);
  }

  /** A distant phone in the menu, before the player takes the post. */
  menuRing(): void {
    this.farPhone();
  }

  // ── Phone ──────────────────────────────────────────────────────────────────

  startRing(fast = false): void {
    if (!this.ctx) return;
    this.stopRing();
    const ringOnce = () => {
      if (!this.ctx) return;
      const t = this.now;
      for (let i = 0; i < 2; i++) {
        const at = t + i * 0.02;
        const osc = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        osc.type = 'square';
        osc2.type = 'square';
        osc.frequency.value = fast ? 1050 : 440;
        osc2.frequency.value = fast ? 1320 : 480;
        const g = this.ctx.createGain();
        const dur = fast ? 0.22 : 0.9;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.linearRampToValueAtTime(0.045, at + 0.015);
        g.gain.setValueAtTime(0.045, at + dur - 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = fast ? 1200 : 520;
        f.Q.value = 1.1;
        osc.connect(f);
        osc2.connect(f);
        f.connect(g);
        g.connect(this.sfxBus!);
        osc.start(at);
        osc2.start(at);
        osc.stop(at + dur + 0.02);
        osc2.stop(at + dur + 0.02);
      }
      if (navigator.vibrate) navigator.vibrate(fast ? [50, 80] : [220, 120, 220]);
    };
    ringOnce();
    this.ringTimer = window.setInterval(ringOnce, fast ? 1100 : 3000);
  }

  stopRing(): void {
    if (this.ringTimer) window.clearInterval(this.ringTimer);
    this.ringTimer = null;
    if (navigator.vibrate) navigator.vibrate(0);
    this.ringVoice?.stop();
    this.ringVoice = null;
  }

  /** Soft two-tone hold pattern: a caller waits on the line. */
  startHold(): void {
    if (!this.ctx) return;
    this.stopHold();
    const play = () => {
      if (!this.ctx || document.hidden) return;
      this.tone(392, 0.55, { type: 'sine', gain: 0.011, attack: 0.08, filter: 900 });
      this.tone(494, 0.55, { type: 'sine', gain: 0.008, attack: 0.08, filter: 900, detune: 6 });
    };
    play();
    this.holdTimer = window.setInterval(play, 2400);
  }

  stopHold(): void {
    if (this.holdTimer !== null) window.clearInterval(this.holdTimer);
    this.holdTimer = null;
  }

  sfx(name: string): void {
    if (!this.ctx) return;
    switch (name) {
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
        break;
      case 'hangup':
        this.noise(0.06, 0.06, 2200, 'bandpass');
        this.tone(90, 0.2, { type: 'triangle', gain: 0.05, glide: 60 });
        break;
      case 'type':
        this.noise(0.02, 0.03, 4000, 'bandpass');
        break;
      case 'step':
        this.noise(0.07, 0.05, 380, 'lowpass');
        break;
      case 'step_carpet':
        this.noise(0.06, 0.025, 260, 'lowpass');
        break;
      case 'step_tile':
        this.noise(0.05, 0.045, 900, 'bandpass');
        this.tone(180, 0.03, { type: 'triangle', gain: 0.012 });
        break;
      case 'step_concrete':
        this.noise(0.07, 0.05, 500, 'lowpass');
        this.tone(90, 0.05, { type: 'sine', gain: 0.02 });
        break;
      case 'step_wood':
        this.noise(0.08, 0.04, 700, 'bandpass');
        this.tone(120, 0.08, { type: 'triangle', gain: 0.02, glide: 90 });
        break;
      case 'thunder':
        this.noise(2.4, 0.12, 180, 'lowpass');
        this.tone(42, 2.8, { type: 'sine', gain: 0.06, glide: 28 });
        break;
      case 'door':
        this.tone(70, 0.6, { type: 'sawtooth', gain: 0.03, glide: 45, filter: 200 });
        this.noise(0.4, 0.05, 600, 'bandpass');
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
        this.tone(120, 1.6, { type: 'sawtooth', gain: 0.05, glide: 42, filter: 300 });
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
    this.tone(base * jitter, 0.055, { type: 'triangle', gain: 0.02, dest: this.voiceBus ?? undefined, filter: 1400 });
  }

  /** A short filtered noise used for cinematic scene changes. */
  swell(): void {
    this.noise(2.2, 0.055, 420, 'lowpass', this.musicBus ?? undefined);
    this.tone(60, 2.6, { type: 'sine', gain: 0.04, attack: 0.8, dest: this.musicBus ?? undefined });
  }

  stopAll(): void {
    this.stopRing();
    this.stopHold();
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
    if (this.musicTimer) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
    this.musicKind = 'none';
  }
}

export const Audio = new AudioEngine();
