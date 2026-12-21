import { Audio } from '../core/audio';
import { cinematicArt, markCineNight } from '../core/cine-art';
import { t, tr } from '../core/i18n';
import type { CineFx, CinematicDef, GameState } from '../core/types';
import { h } from '../core/util';
import { Typewriter } from './common';
import type { Runtime } from './runtime';

const ALL_FX: CineFx[] = ['shake', 'blood', 'whisper', 'static', 'gore', 'fire', 'rain', 'glitch', 'flicker', 'scan', 'specter'];

const FX_SOUNDS: Partial<Record<CineFx, string>> = {
  blood: 'drip',
  gore: 'drip',
  whisper: 'whisper',
  static: 'static',
  shake: 'scare',
};

const ZOOM_ORIGINS = ['50% 50%', '36% 42%', '64% 46%', '48% 60%', '58% 38%'];

export class CinematicView {
  private root: HTMLElement;
  private artLayers: [HTMLElement, HTMLElement];
  private artIndex = 0;
  private artUrl = '';
  private artMoves = 0;
  private speakerEl: HTMLElement;
  private textEl: HTMLElement;
  private dots: HTMLElement;
  private countEl: HTMLElement;
  private cardEl: HTMLElement;
  private cardTimer: number | null = null;
  private flashTimer: number | null = null;
  private index = 0;
  private typing: Typewriter | null = null;
  private keyHandler: (e: KeyboardEvent) => void;
  private transitioning = false;

  constructor(
    private rt: Runtime,
    private def: CinematicDef,
    private onDone: () => void,
  ) {
    const artA = h('div', { class: 'cine__art' });
    const artB = h('div', { class: 'cine__art' });
    this.artLayers = [artA, artB];
    this.speakerEl = h('div', { class: 'cine__speaker' });
    this.textEl = h('div', { class: 'cine__text' });
    this.dots = h('div', { class: 'cine__progress' });
    this.countEl = h('div', { class: 'cine__count' });
    const chapter = def.night === 0 ? t('PROLOGUE — 14 MARS 2011', 'PROLOGUE — 14 MARCH 2011') : `${t('NUIT', 'NIGHT')} ${def.night} — ${String(def.night).padStart(2, '0')}`;
    this.cardEl = h('div', { class: 'cine__card', 'aria-hidden': 'true' }, [
      h('div', { class: 'k', text: chapter }),
      h('div', { class: 't', text: tr(def.title) }),
      def.subtitle ? h('div', { class: 's', text: tr(def.subtitle) }) : null,
    ]);
    const embers = h(
      'div',
      { class: 'cine__embers' },
      Array.from({ length: 26 }, (_, i) =>
        h('i', {
          style: `left:${(i * 37 + 5) % 100}%;--dx:${(i % 2 ? 1 : -1) * (10 + ((i * 13) % 46))}px;animation-delay:${((i * 7) % 17) / 3}s;animation-duration:${4 + ((i * 5) % 5) * 1.15}s;--sz:${2 + (i % 4)}px`,
        }),
      ),
    );
    this.root = h('div', { class: 'cine', role: 'dialog', 'aria-modal': 'true', 'aria-label': `${t('Cinématique', 'Cutscene')} — ${tr(def.title)}` }, [
      artA,
      artB,
      h('div', { class: 'cine__glow', 'aria-hidden': 'true' }),
      h('div', { class: 'cine__fx', 'aria-hidden': 'true' }, [
        h('div', { class: 'cine__rain' }),
        embers,
        h('div', { class: 'cine__scan' }),
        h('div', { class: 'cine__glitch' }),
        h('div', { class: 'cine__flicker' }),
        h('div', { class: 'cine__specter' }, [h('i', { class: 'hair' }), h('i', { class: 'body' })]),
      ]),
      h('div', { class: 'cine__bar top', 'aria-hidden': 'true' }),
      h('div', { class: 'cine__bar bottom', 'aria-hidden': 'true' }),
      h('div', { class: 'cine__grain', 'aria-hidden': 'true' }),
      h('div', { class: 'cine__cut', 'aria-hidden': 'true' }),
      h('div', { class: 'cine__top' }, [
        h('div', {}, [
          h('div', { class: 'cine__chapter', text: chapter }),
          h('div', { class: 'cine__title', text: tr(def.title) }),
          def.subtitle ? h('div', { class: 'mono small', text: tr(def.subtitle) }) : null,
          this.countEl,
        ]),
        h('button', { class: 'cine__skip', type: 'button', 'aria-label': t('Passer la cinématique', 'Skip the cutscene'), text: t('Passer', 'Skip') + ' ▸' }),
      ]),
      this.cardEl,
      h('div', { class: 'cine__caption' }, [
        this.speakerEl,
        this.textEl,
        this.dots,
        h('div', { class: 'cine__hint', text: t('Touchez ou appuyez sur Espace pour continuer', 'Tap or press Space to continue') }),
      ]),
    ]);
    markCineNight(this.root, def.night);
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
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        this.advance();
      } else if (e.key === 'Escape') {
        this.finish();
      }
    };
    document.addEventListener('keydown', this.keyHandler);
    if (rt.settings.reduceMotion) this.root.classList.add('reduce');
    this.render();
    this.showCard();
  }

  mount(container: HTMLElement): void {
    container.appendChild(this.root);
  }

  private showCard(): void {
    const state = this.rt.state as GameState | null;
    if (state?.flags[`seen:${this.def.id}`]) return;
    if (this.rt.settings.reduceMotion) return;
    this.root.classList.add('card-on');
    this.cardEl.classList.add('on');
    this.cardTimer = window.setTimeout(() => this.hideCard(), 1900);
  }

  private hideCard(): void {
    if (this.cardTimer !== null) {
      window.clearTimeout(this.cardTimer);
      this.cardTimer = null;
    }
    this.cardEl.classList.remove('on');
    this.root.classList.remove('card-on');
  }

  private showArt(path: string): void {
    const url = `${import.meta.env.BASE_URL}${path}`;
    if (url === this.artUrl) return;
    this.artUrl = url;
    const prev = this.artLayers[this.artIndex];
    this.artIndex = 1 - this.artIndex;
    const next = this.artLayers[this.artIndex];
    next.style.backgroundImage = `url("${url}")`;
    next.style.transformOrigin = ZOOM_ORIGINS[this.artMoves % ZOOM_ORIGINS.length] ?? '50% 50%';
    next.classList.remove('on', 'zoomin', 'zoomout');
    void next.offsetWidth;
    next.classList.add('on', this.artMoves % 2 === 0 ? 'zoomin' : 'zoomout');
    this.artMoves++;
    prev.classList.remove('on');
  }

  private cut(): void {
    if (this.rt.settings.reduceMotion) return;
    this.root.classList.remove('cut');
    void this.root.offsetWidth;
    this.root.classList.add('cut');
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
    if (this.index > 0) this.cut();
    this.showArt(cinematicArt(this.def.id, scene.art));
    // v6.2 — chargement paresseux : seule l'illustration du chapitre suivant est préchargée.
    const nextScene = scenes[this.index + 1];
    if (nextScene?.art) {
      const pre = new Image();
      pre.src = `${import.meta.env.BASE_URL}${cinematicArt(this.def.id, nextScene.art)}`;
    }
    this.root.classList.toggle('red', scene.tone === 'red');
    this.root.classList.toggle('thought', scene.tone === 'dark');
    this.root.classList.toggle('mono', scene.tone === 'mono');
    this.root.classList.toggle('gore', !!scene.gore && this.rt.settings.gore);
    this.root.classList.remove(...ALL_FX.map((fx) => `fx-${fx}`));
    const fxList: CineFx[] = Array.isArray(scene.fx) ? scene.fx : scene.fx ? [scene.fx] : [];
    const sounds = new Set<string>();
    for (const fx of fxList) {
      if ((fx === 'blood' || fx === 'gore') && !this.rt.settings.gore) continue;
      this.root.classList.add(`fx-${fx}`);
      const sound = FX_SOUNDS[fx];
      if (sound && !sounds.has(sound)) {
        sounds.add(sound);
        Audio.sfx(sound);
      }
    }
    if (scene.sfx && !sounds.has(scene.sfx)) Audio.sfx(scene.sfx);
    if (scene.speaker) {
      const speaker = tr(scene.speaker);
      this.speakerEl.textContent = speaker;
      this.speakerEl.classList.add('on');
      this.speakerEl.classList.toggle('sys', speaker === 'SYSTÈME' || speaker === 'SYSTEM' || speaker === 'Système');
    } else {
      this.speakerEl.textContent = '';
      this.speakerEl.classList.remove('on', 'sys');
    }
    this.typing?.stop();
    this.textEl.className = `cine__text ${scene.speaker ? 'sys' : ''}`;
    this.textEl.classList.remove('scene-in');
    void this.textEl.offsetWidth;
    this.textEl.classList.add('scene-in');
    this.typing = new Typewriter(this.textEl, tr(scene.text), undefined, () => {
      if (Math.random() > 0.6) Audio.blip(scene.speaker ? 'systeme' : 'narrateur');
    });
    this.typing.start(this.rt.typeSpeed(this.rt.settings.textSpeed));
    if (this.flashTimer !== null) {
      window.clearTimeout(this.flashTimer);
      this.flashTimer = null;
      this.root.classList.remove('flash', 'shake');
    }
    if (scene.tone === 'flash') {
      this.root.classList.add('flash', 'shake');
      this.flashTimer = window.setTimeout(() => {
        this.flashTimer = null;
        this.root.classList.remove('flash', 'shake');
      }, 520);
    }
  }

  private advance(): void {
    if (this.transitioning) return;
    this.hideCard();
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
    this.hideCard();
    if (this.flashTimer !== null) {
      window.clearTimeout(this.flashTimer);
      this.flashTimer = null;
    }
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
    this.hideCard();
    if (this.flashTimer !== null) {
      window.clearTimeout(this.flashTimer);
      this.flashTimer = null;
    }
    this.root.remove();
  }
}
