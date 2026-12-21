/**
 * v6.2 — moteur audio différé (« LE CONFORT ET LE SON »).
 *
 * Chargé à la demande par `audio.ts` : il n'entre pas dans le premier écran.
 * Il ajoute : une nappe harmonique propre à chaque nuit avec variation lente,
 * les sons d'appel enrichis (décrocher, raccrocher, tonalités, grésillement,
 * respiration, souffle de ligne), la réverbération de pièce (envois voix et
 * effets) et le panoramique stéréo des voix.
 */
import { emitSoundCaption, registerSoundCaptions } from './a11y';
import type { Settings } from './types';
import {
  AUDIO_V62_CAPTIONS_EN,
  AUDIO_V62_CAPTIONS_FR,
  CALL_SFX_IDS,
  NIGHT_PAD_COUNT,
  nightPadFor,
  padMidi,
  voicePanFor,
} from './audio-v62';
import { markAudioCaption, markAudioNight, markAudioSfx } from './audio-v62-store';

export interface AudioV62Host {
  ctx: AudioContext;
  ambienceBus: AudioNode;
  sfxBus: GainNode;
  voiceBus: GainNode;
  reverb: ConvolverNode;
  night(): number;
  scale(): number;
  reduced(): boolean;
  settings(): Settings;
}

export interface AudioV62Handle {
  setNight(night: number): void;
  stop(): void;
  sfx(name: string): boolean;
  panFor(speaker: string, seed?: number): number;
  debug(): Record<string, unknown>;
}

interface ToneOpts {
  type?: OscillatorType;
  gain?: number;
  glide?: number;
  attack?: number;
  at?: number;
  filter?: number;
  dest?: AudioNode;
}

export function attachAudioV62(host: AudioV62Host): AudioV62Handle {
  registerSoundCaptions(AUDIO_V62_CAPTIONS_FR, AUDIO_V62_CAPTIONS_EN);
  // v6.2 — tout son sous-titré entendu est mémorisé pour le succès aud_subs.
  window.addEventListener('tlc:sound-caption', () => markAudioCaption());
  const { ctx, sfxBus, voiceBus, reverb, ambienceBus } = host;
  const now = (): number => ctx.currentTime;

  // v6.2 — réverbération de pièce : envois dédiés depuis les bus voix et effets
  // vers le convolveur existant (le réglage « audio réduit » coupe déjà le wet).
  const voiceRoom = ctx.createGain();
  voiceRoom.gain.value = 0.16;
  voiceBus.connect(voiceRoom);
  voiceRoom.connect(reverb);
  const sfxRoom = ctx.createGain();
  sfxRoom.gain.value = 0.1;
  sfxBus.connect(sfxRoom);
  sfxRoom.connect(reverb);

  // Bruit blanc court pour les sons d'appel.
  const nlen = Math.floor(ctx.sampleRate * 1.5);
  const noiseBuf = ctx.createBuffer(1, nlen, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;

  const noise = (dur: number, gain: number, freq: number, type: BiquadFilterType = 'bandpass', at = 0, dest: AudioNode = sfxBus, attack = 0.01): void => {
    const t = now() + at;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = type === 'bandpass' ? 0.9 : 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), t + Math.max(0.005, attack));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(dest);
    src.start(t);
    src.stop(t + dur + 0.05);
  };

  const tone = (freq: number, dur: number, o: ToneOpts = {}): void => {
    const t = now() + (o.at ?? 0);
    const { type = 'sine', gain = 0.05, glide, attack = 0.012, filter, dest = sfxBus } = o;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    if (glide !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, glide), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node: AudioNode = osc;
    if (filter) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = filter;
      osc.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  };

  // ── Nappe harmonique par nuit avec variation lente ─────────────────────────
  let padStop: (() => void) | null = null;
  let padNight = 0;
  let padOscs = 0;

  const stopPad = (): void => {
    if (padStop) {
      try {
        padStop();
      } catch {
        /* déjà arrêtée */
      }
    }
    padStop = null;
    padOscs = 0;
  };

  const startPad = (night: number): void => {
    stopPad();
    const spec = nightPadFor(night);
    const t0 = now();
    const scale = host.scale();
    const level = Math.max(0.0002, spec.level * scale);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t0);
    out.gain.linearRampToValueAtTime(level, t0 + 2.4);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = spec.cutoff;
    lp.Q.value = 0.8;
    const pan = ctx.createStereoPanner();
    pan.pan.value = spec.pan;
    lp.connect(out);
    out.connect(pan);
    pan.connect(ambienceBus);

    const oscs: OscillatorNode[] = [];
    const lfos: OscillatorNode[] = [];
    const freqs = spec.chord.slice(0, host.reduced() ? 3 : 4);
    freqs.forEach((semi, i) => {
      const osc = ctx.createOscillator();
      osc.type = spec.wave;
      osc.frequency.value = padMidi(spec.root + semi);
      osc.detune.value = (i - 1) * 3.5;
      const mix = ctx.createGain();
      mix.gain.value = 1 / (i + 1.4);
      osc.connect(mix);
      mix.connect(lp);
      osc.start(t0);
      oscs.push(osc);
    });

    // Variation lente du filtre (respiration de la chambre).
    const fLfo = ctx.createOscillator();
    fLfo.type = 'sine';
    fLfo.frequency.value = spec.lfoRate;
    const fDepth = ctx.createGain();
    fDepth.gain.value = spec.cutoff * 0.28 * spec.lfoDepth;
    fLfo.connect(fDepth);
    fDepth.connect(lp.frequency);
    fLfo.start(t0);
    lfos.push(fLfo);

    // Variation lente de l'amplitude et du panoramique.
    const aLfo = ctx.createOscillator();
    aLfo.type = 'sine';
    aLfo.frequency.value = spec.lfoRate * 0.63;
    const aDepth = ctx.createGain();
    aDepth.gain.value = level * 0.32 * spec.lfoDepth;
    aLfo.connect(aDepth);
    aDepth.connect(out.gain);
    aLfo.start(t0);
    lfos.push(aLfo);

    if (typeof ctx.createStereoPanner === 'function') {
      const pLfo = ctx.createOscillator();
      pLfo.type = 'sine';
      pLfo.frequency.value = spec.lfoRate * 0.47;
      const pDepth = ctx.createGain();
      pDepth.gain.value = 0.22 * spec.lfoDepth;
      pLfo.connect(pDepth);
      pDepth.connect(pan.pan);
      pLfo.start(t0);
      lfos.push(pLfo);
    }

    padOscs = oscs.length;
    padNight = spec.night;
    padStop = () => {
      try {
        out.gain.setTargetAtTime(0.0001, now(), 0.3);
      } catch {
        /* ignore */
      }
      window.setTimeout(() => {
        for (const o of [...oscs, ...lfos]) {
          try {
            o.stop();
          } catch {
            /* arrêtée */
          }
        }
        try {
          out.disconnect();
          pan.disconnect();
        } catch {
          /* ignore */
        }
      }, 1100);
    };
    markAudioNight(spec.night);
    if (host.settings().soundSubtitles) emitSoundCaption(`nappe_${spec.night}`);
  };

  const setNight = (night: number): void => {
    const n = Math.max(1, Math.min(11, Math.round(night)));
    if (n === padNight && padStop) return;
    startPad(n);
  };

  const stop = (): void => {
    stopPad();
    padNight = 0;
  };

  const panFor = (speaker: string, seed = 0): number => voicePanFor(speaker, seed);

  // ── Sons d'appel enrichis ──────────────────────────────────────────────────
  const callSfx = (name: string): boolean => {
    if (!CALL_SFX_IDS.includes(name as (typeof CALL_SFX_IDS)[number])) return false;
    markAudioSfx(name);
    switch (name) {
      case 'pickup_call': {
        // Crochet métallique, combiné soulevé, ligne qui s'ouvre.
        noise(0.035, 0.12, 3200, 'highpass', 0);
        tone(185, 0.12, { type: 'triangle', gain: 0.11, glide: 92 });
        tone(340, 0.06, { type: 'triangle', gain: 0.04, at: 0.025, filter: 1200 });
        noise(0.5, 0.028, 1700, 'bandpass', 0.05, sfxBus, 0.08);
        tone(100, 0.2, { type: 'sine', gain: 0.035, glide: 72, at: 0.06 });
        break;
      }
      case 'hangup_call': {
        // Choc du combiné sur le berceau, ressort, ligne coupée.
        noise(0.045, 0.13, 1500, 'bandpass', 0);
        tone(980, 0.025, { type: 'square', gain: 0.018, at: 0 });
        tone(110, 0.2, { type: 'triangle', gain: 0.12, glide: 52, at: 0.015 });
        tone(245, 0.13, { type: 'triangle', gain: 0.035, glide: 140, at: 0.04, filter: 800 });
        noise(0.07, 0.045, 2400, 'bandpass', 0.14);
        break;
      }
      case 'dialtone': {
        // Double tonalité 350 + 440 Hz, tenue puis fondu.
        tone(350, 1.15, { type: 'sine', gain: 0.03, attack: 0.02 });
        tone(440, 1.15, { type: 'sine', gain: 0.026, attack: 0.02 });
        noise(1.05, 0.012, 4000, 'highpass', 0, sfxBus, 0.05);
        break;
      }
      case 'busytone': {
        // Tonalité occupée 480 + 620 Hz, trois pulsations.
        for (let i = 0; i < 3; i++) {
          const at = i * 0.46;
          tone(480, 0.24, { type: 'sine', gain: 0.028, at, attack: 0.008 });
          tone(620, 0.24, { type: 'sine', gain: 0.022, at, attack: 0.008 });
        }
        break;
      }
      case 'crackle': {
        // Grésillement téléphonique : grains de bruit filtré et micro-arcs.
        const times = [0, 0.05, 0.13, 0.19, 0.29, 0.36, 0.48, 0.57, 0.66, 0.78];
        times.forEach((at, i) => {
          const freq = 1300 + ((i * 431) % 1900);
          noise(0.018 + (i % 3) * 0.012, 0.055 + (i % 4) * 0.018, freq, 'bandpass', at);
          if (i % 3 === 0) tone(1700 + (i % 2) * 900, 0.022, { type: 'square', gain: 0.014, at: at + 0.004 });
        });
        noise(0.85, 0.02, 2600, 'highpass', 0, sfxBus, 0.15);
        break;
      }
      case 'breath_call': {
        // Deux respirations dans le combiné (souffle filtré, lent).
        for (let i = 0; i < 2; i++) {
          const at = i * 0.98;
          noise(0.55, 0.032, 640, 'bandpass', at, sfxBus, 0.18);
          noise(0.42, 0.024, 500, 'bandpass', at + 0.42, sfxBus, 0.12);
        }
        break;
      }
      case 'linehiss': {
        // Souffle de ligne ouvert et léger bourdonnement 50 Hz.
        noise(0.48, 0.045, 2300, 'highpass', 0, sfxBus, 0.03);
        noise(0.42, 0.018, 900, 'bandpass', 0, sfxBus, 0.05);
        tone(50, 0.4, { type: 'sine', gain: 0.018, attack: 0.05 });
        break;
      }
      default:
        return false;
    }
    return true;
  };

  return {
    setNight,
    stop,
    sfx: callSfx,
    panFor,
    debug: () => ({
      v62: true,
      padNight,
      padOscs,
      nightPads: NIGHT_PAD_COUNT,
      roomVoice: +voiceRoom.gain.value.toFixed(2),
      roomSfx: +sfxRoom.gain.value.toFixed(2),
      voicePan: true,
      callSfx: [...CALL_SFX_IDS],
    }),
  };
}
