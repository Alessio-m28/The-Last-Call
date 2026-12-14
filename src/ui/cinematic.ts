import { Audio } from '../core/audio';
import type { CinematicDef, GameState } from '../core/types';
import { h } from '../core/util';
import { Typewriter } from './common';
import type { Runtime } from './runtime';

export class CinematicView {
  private root: HTMLElement;
  private artEl: HTMLElement;
  private textEl: HTMLElement;
  private dots: HTMLElement;
  private countEl: HTMLElement;
  private index = 0;
  private typing: Typewriter | null = null;
  private done = false;
  private keyHandler: (e: KeyboardEvent) => void;
  private transitioning = false;

  constructor(
    private rt: Runtime,
    private def: CinematicDef,
    private onDone: () => void,
  ) {
    this.artEl = h('div', { class: 'cine__art' });
    this.textEl = h('div', { class: 'cine__text' });
    this.dots = h('div', { class: 'cine__progress' });
    this.countEl = h('div', { class: 'cine__count' });
    this.root = h('div', { class: 'cine', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Cinématique — ${def.title}` }, [
      this.artEl,
      h('div', { class: 'cine__bar top', 'aria-hidden': 'true' }),
      h('div', { class: 'cine__bar bottom', 'aria-hidden': 'true' }),
      h('div', { class: 'cine__grain', 'aria-hidden': 'true' }),
      h('div', { class: 'cine__top' }, [
        h('div', {}, [
          h('div', { class: 'cine__chapter', text: def.night === 0 ? 'PROLOGUE — 14 MARS 2011' : `NUIT ${def.night} — ${String(def.night).padStart(2, '0')}` }),
          h('div', { class: 'cine__title', text: def.title }),
          def.subtitle ? h('div', { class: 'mono small', text: def.subtitle }) : null,
          this.countEl,
        ]),
        h('button', { class: 'cine__skip', type: 'button', 'aria-label': 'Passer la cinématique', text: 'Passer' + ' ▸' }),
      ]),
      h('div', { class: 'cine__caption' }, [
        this.textEl,
        this.dots,
        h('div', { class: 'cine__hint', text: 'Touchez ou appuyez sur Espace pour continuer' }),
      ]),
    ]);
    const skip = this.root.querySelector('.cine__skip');
    const doSkip = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      this.finish();
    };
    skip?.addEventListener('click', doSkip);
    // Capture the pointer before the root's click handler: on some browsers
    // the button's own pointerdown is swallowed by the full-screen overlay.
    this.root.addEventListener(
      'pointerdown',
      (e) => {
        if ((e.target as HTMLElement | null)?.closest('.cine__skip')) doSkip(e);
      },
      true,
    );
    this.root.addEventListener('click', (e) => {
      if ((e.target as HTMLElement | null)?.closest('button')) return;
      this.advance();
    });
    this.keyHandler = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        this.advance();
      } else if (e.key === 'Escape') {
        this.finish();
      }
    };
    document.addEventListener('keydown', this.keyHandler);
    if (rt.settings.reduceMotion) this.root.classList.add('reduce');
    this.render();
  }

  mount(container: HTMLElement): void {
    container.appendChild(this.root);
  }

  private render(): void {
    const scenes = this.def.scenes;
    this.countEl.textContent = `${String(this.index + 1).padStart(2, '0')} / ${String(scenes.length).padStart(2, '0')}`;
    this.dots.innerHTML = '';
    scenes.forEach((_, i) => this.dots.appendChild(h('i', { class: i <= this.index ? 'on' : '' })));
    const scene = scenes[this.index];
    if (!scene) {
      this.finish();
      return;
    }
    if (scene.art) {
      this.artEl.style.backgroundImage = `url("${import.meta.env.BASE_URL}${scene.art}")`;
      this.artEl.classList.add('on');
    }
    this.root.classList.toggle('red', scene.tone === 'red');
    this.root.classList.toggle('thought', scene.tone === 'dark');
    this.root.classList.toggle('mono', scene.tone === 'mono');
    this.root.classList.toggle('gore', !!scene.gore && this.rt.settings.gore);
    this.root.classList.remove('fx-shake', 'fx-blood', 'fx-static', 'fx-whisper');
    if (scene.fx && (this.rt.settings.gore || (scene.fx !== 'blood' && scene.fx !== 'gore'))) {
      this.root.classList.add(`fx-${scene.fx}`);
      if (scene.fx === 'blood' || scene.fx === 'gore') Audio.sfx('drip');
      else if (scene.fx === 'whisper') Audio.sfx('whisper');
      else if (scene.fx === 'static') Audio.sfx('static');
      else if (scene.fx === 'shake') Audio.sfx('scare');
    }
    if (scene.sfx) Audio.sfx(scene.sfx);
    this.typing?.stop();
    this.textEl.className = `cine__text ${scene.speaker ? 'sys' : ''}`;
    this.textEl.classList.remove('scene-in');
    void this.textEl.offsetWidth;
    this.textEl.classList.add('scene-in');
    this.typing = new Typewriter(this.textEl, scene.text, undefined, () => {
      if (Math.random() > 0.6) Audio.blip(scene.speaker ? 'systeme' : 'narrateur');
    });
    this.typing.start(this.rt.settings.textSpeed);
    if (scene.tone === 'flash') {
      this.root.classList.add('flash', 'shake');
      window.setTimeout(() => this.root.classList.remove('flash', 'shake'), 520);
    }
  }

  private advance(): void {
    if (this.transitioning) return;
    if (this.typing && !this.typing.finished) {
      this.typing.skip();
      return;
    }
    this.index++;
    if (this.index >= this.def.scenes.length) {
      this.finish();
      return;
    }
    this.render();
  }

  private finish(): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.typing?.stop();
    document.removeEventListener('keydown', this.keyHandler);
    this.rt.effect(this.def.effect);
    const state = this.rt.state as GameState | null;
    if (state) {
      state.flags[`seen:${this.def.id}`] = true;
      void this.rt.save(true);
    }
    this.root.remove();
    this.onDone();
  }

  destroy(): void {
    document.removeEventListener('keydown', this.keyHandler);
    this.typing?.stop();
    this.root.remove();
  }
}
