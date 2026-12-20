import { Audio } from '../core/audio';
import { t } from '../core/i18n';
import { h } from '../core/util';

export type ScareKind = 'face' | 'whisper' | 'flicker' | 'blood' | 'ring' | 'shadow';

interface HorrorOptions {
  /** Layer that receives screen effects. */
  fx: HTMLElement;
  /** Layer where full-screen scares are mounted. */
  overlay: HTMLElement;
  /** True when the game is in the world and no modal is open. */
  allowed: () => boolean;
  /** Adds stress without going through the save pipeline on every tick. */
  stress: (amount: number) => void;
  /** Current stress, used to decide when to whisper. */
  stressValue: () => number;
  /** Short in-world message. */
  message: (text: string) => void;
  gore: () => boolean;
}

const WHISPERS: Array<[string, string]> = [
  ['Ne raccroche pas.', 'Do not hang up.'],
  ['Vous êtes là ?', 'Are you there?'],
  ['Elle attend.', 'She is waiting.'],
  ['Poste quatre.', 'Desk four.'],
  ['Tu peux raccrocher maintenant.', 'You can hang up now.'],
  ['Je suis derrière toi.', 'I am behind you.'],
  ['Il fait noir.', 'It is dark.'],
  ['Ne quittez pas.', 'Please hold.'],
];

/**
 * The horror director. It watches the player from outside the story and adds
 * pressure when nothing is happening: whispers, blackouts, a face in the
 * static. It never changes the plot and never blocks an interaction.
 */
export class HorrorDirector {
  private timer: number | null = null;
  private whisperTimer: number | null = null;
  private started = false;
  private active = false;
  private lastKind = '';
  private recent: string[] = [];
  private visit = 0;

  constructor(private opts: HorrorOptions) {}

  start(): void {
    if (this.started) return;
    this.started = true;
    this.schedule(26_000 + Math.random() * 22_000);
    this.whisperTimer = window.setInterval(() => {
      if (!this.canFire()) return;
      const stress = this.stress();
      if (stress >= 62) this.whisper();
      if (stress >= 84) this.flicker();
    }, 24_000);
  }

  stop(): void {
    this.started = false;
    this.active = false;
    if (this.timer) window.clearTimeout(this.timer);
    if (this.whisperTimer) window.clearInterval(this.whisperTimer);
    this.timer = null;
    this.whisperTimer = null;
    this.clearFx();
  }

  setActive(on: boolean): void {
    this.active = on;
  }

  /** Called by the world when the pale figure appears or blood is stepped in. */
  worldScare(kind: 'entity' | 'blackout' | 'blood'): void {
    if (kind === 'entity') {
      this.whisper(t('La silhouette vous a vu.', 'The figure saw you.'));
      Audio.sfx('breath');
    } else if (kind === 'blackout') {
      this.flicker();
    } else if (kind === 'blood' && this.canFire()) {
      this.bleed();
    }
  }

  /** Manual scare, used by story beats. */
  scare(kind: ScareKind = 'whisper'): void {
    if (!this.opts.allowed()) return;
    switch (kind) {
      case 'face':
        this.face();
        break;
      case 'flicker':
        this.flicker();
        break;
      case 'blood':
        this.bleed();
        break;
      case 'ring':
        this.ring();
        break;
      case 'shadow':
        this.shadow();
        break;
      default:
        this.whisper();
    }
  }

  private stress(): number {
    return this.opts.stressValue();
  }

  private canFire(): boolean {
    return this.started && this.active && this.opts.allowed() && !document.hidden;
  }

  private schedule(delay: number): void {
    if (this.timer) window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      if (this.canFire()) this.pick();
      this.schedule(28_000 + Math.random() * 44_000);
    }, delay);
  }

  private pick(): void {
    this.visit += 1;
    const pool: ScareKind[] = ['whisper', 'flicker', 'ring', 'shadow'];
    if (this.opts.gore()) pool.push('blood');
    if (this.visit % 3 === 0) pool.push('face');
    const available = pool.filter((kind) => kind !== this.lastKind);
    const kind = available[Math.floor(Math.random() * available.length)] ?? 'whisper';
    this.lastKind = kind;
    this.scare(kind);
  }

  private face(): void {
    this.opts.stress(4);
    Audio.sfx('scare');
    Audio.haptic('scare');
    const el = h('div', { class: 'jumpscare', 'aria-hidden': 'true' }, [
      h('div', { class: 'jumpscare__img', style: `background-image:url('${import.meta.env.BASE_URL}art/v3-entity.jpg')` }),
      h('div', { class: 'jumpscare__flash' }),
    ]);
    this.opts.overlay.appendChild(el);
    window.setTimeout(() => el.classList.add('out'), 190);
    window.setTimeout(() => el.remove(), 620);
    this.bleed(0.7);
  }

  private whisper(text?: string): void {
    const line = text ?? t(...WHISPERS[Math.floor(Math.random() * WHISPERS.length)]);
    Audio.sfx('whisper');
    let el = this.opts.overlay.querySelector('.whisper-line') as HTMLElement | null;
    if (el) el.remove();
    el = h('div', { class: 'whisper-line', 'aria-live': 'polite', text: line });
    this.opts.overlay.appendChild(el);
    window.setTimeout(() => el?.classList.add('out'), 2300);
    window.setTimeout(() => el?.remove(), 3200);
    this.opts.message(line);
  }

  private flicker(): void {
    Audio.sfx('unplug');
    this.opts.fx.classList.add('fx-blackout');
    window.setTimeout(() => this.opts.fx.classList.remove('fx-blackout'), 260);
    window.setTimeout(() => {
      this.opts.fx.classList.add('fx-blackout');
      window.setTimeout(() => this.opts.fx.classList.remove('fx-blackout'), 120);
    }, 420);
  }

  private bleed(force = 1): void {
    this.opts.fx.classList.add('fx-bleed');
    this.opts.fx.style.setProperty('--bleed', String(force));
    window.setTimeout(() => this.opts.fx.classList.remove('fx-bleed'), 1500);
  }

  private ring(): void {
    Audio.startRing('urgent');
    window.setTimeout(() => Audio.stopRing(), 2400);
    this.opts.message(t('Une ligne sonne dans le couloir. Il n’y a personne.', 'A line rings in the corridor. There is nobody there.'));
  }

  private shadow(): void {
    this.opts.stress(2);
    Audio.sfx('breath');
    const el = h('div', { class: 'shadow-pass', 'aria-hidden': 'true' });
    this.opts.overlay.appendChild(el);
    window.setTimeout(() => el.remove(), 2600);
  }

  private clearFx(): void {
    this.opts.fx.classList.remove('fx-blackout', 'fx-bleed');
    this.opts.overlay.querySelectorAll('.jumpscare, .whisper-line, .shadow-pass').forEach((el) => el.remove());
  }
}
