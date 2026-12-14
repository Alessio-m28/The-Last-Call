import { Audio } from '../core/audio';
import type { Speaker } from '../core/types';
import { CHARACTERS, speakerName } from '../data/characters';
import { h } from '../core/util';

export { h };

export function button(
  label: string,
  cls: string,
  onClick: () => void,
  opts: { title?: string; disabled?: boolean; key?: string } = {},
): HTMLButtonElement {
  const b = h('button', { class: `btn ${cls}`, type: 'button', title: opts.title ?? '' }, [
    h('span', { text: label }),
  ]);
  if (opts.disabled) b.disabled = true;
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    if (b.disabled) return;
    Audio.sfx('click');
    onClick();
  });
  return b;
}

export function iconButton(label: string, sub: string, onClick: () => void): HTMLButtonElement {
  return button(label, 'ghost', onClick);
}

export interface PortraitOpts {
  who: Speaker;
  size?: 'normal' | 'small';
}

export function portraitElement(who: Speaker): HTMLElement {
  const ch = CHARACTERS[who];
  const wrap = h('div', { class: 'dlg__portrait' });
  if (ch?.portrait) {
    const img = h('img', { src: `./${ch.portrait}`, alt: '', draggable: 'false' }) as HTMLImageElement;
    img.onerror = () => {
      img.remove();
      wrap.appendChild(h('div', { class: 'ph', text: ch.name.slice(0, 1) }));
    };
    wrap.appendChild(img);
  } else {
    wrap.appendChild(h('div', { class: 'ph', text: who === 'narrateur' ? '—' : '?' }));
  }
  return wrap;
}

export function speakerLabel(who: Speaker, caller?: string): HTMLElement {
  const ch = CHARACTERS[who];
  const name = speakerName(who, caller);
  return h('div', { class: 'dlg__head' }, [
    h('span', { class: 'dlg__name', text: name || '·' }),
    ch?.role ? h('span', { class: 'dlg__role', text: ch.role }) : null,
  ]);
}

export class Typewriter {
  private i = 0;
  private timer: number | null = null;
  private full: string;
  private done = false;
  private speed = 1;

  constructor(
    private el: HTMLElement,
    text: string,
    private onDone?: () => void,
    private onTick?: () => void,
  ) {
    this.full = text;
    el.textContent = '';
    el.classList.add('typing');
  }

  start(speed = 1): void {
    this.speed = speed;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || speed >= 6) {
      this.el.textContent = this.full;
      this.done = true;
      this.onDone?.();
      return;
    }
    const step = () => {
      if (this.done) return;
      const chars = this.speed >= 3 ? 3 : 1;
      this.i = Math.min(this.full.length, this.i + chars);
      this.el.textContent = this.full.slice(0, this.i);
      this.onTick?.();
      if (this.i >= this.full.length) {
        this.done = true;
        this.el.classList.remove('typing');
        this.onDone?.();
        return;
      }
      const base = 26 / this.speed;
      const c = this.full[this.i - 1];
      const extra = c === '.' || c === '?' || c === '!' ? 90 : c === ',' ? 40 : 0;
      this.timer = window.setTimeout(step, base + extra);
    };
    step();
  }

  skip(): boolean {
    if (this.done) return false;
    if (this.timer) window.clearTimeout(this.timer);
    this.el.textContent = this.full;
    this.done = true;
    this.el.classList.remove('typing');
    this.onDone?.();
    return true;
  }

  stop(): void {
    if (this.timer) window.clearTimeout(this.timer);
    this.timer = null;
    this.done = true;
  }

  get finished(): boolean {
    return this.done;
  }
}

export function sceneShell(opts: { chapter?: string; title: string; subtitle?: string; className?: string }): {
  root: HTMLElement;
  caption: HTMLElement;
} {
  const root = h('div', { class: `cine ${opts.className ?? ''}`.trim() });
  const art = h('div', { class: 'cine__art' });
  const top = h('div', { class: 'cine__top' }, [
    h('div', {}, [
      opts.chapter ? h('div', { class: 'cine__chapter', text: opts.chapter }) : null,
      h('div', { class: 'cine__title', text: opts.title }),
      opts.subtitle ? h('div', { class: 'mono small', text: opts.subtitle }) : null,
    ]),
    h('div', { class: 'spacer' }),
  ]);
  const caption = h('div', { class: 'cine__caption' });
  root.append(art, top, caption);
  return { root, caption };
}
