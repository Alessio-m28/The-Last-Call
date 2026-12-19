import { Audio } from '../core/audio';
import { h } from '../core/util';
import type { InterludeDef } from '../data/interludes';

export interface InterludeCallbacks {
  /** Appelé une seule fois, à la fin ou lors d'un saut. */
  onDone: () => void;
}

/**
 * v5.1 — scène de nuit courte (~30 s), non jouable, lisible au clavier.
 * Les lignes défilent seules ; Entrée/Espace avance, Échap passe.
 */
export class InterludeView {
  readonly el: HTMLElement;
  private lineIndex = 0;
  private timer: number | null = null;
  private done = false;
  private lineEl: HTMLElement | null = null;
  private stageEl: HTMLElement | null = null;
  private dotsEl: HTMLElement | null = null;
  private nextBtn: HTMLButtonElement | null = null;
  private barEl: HTMLElement | null = null;
  private elapsedMs = 0;
  private startedAt = 0;
  private onKey: (e: KeyboardEvent) => void;

  constructor(private def: InterludeDef, private callbacks: InterludeCallbacks) {
    this.el = h('div', {
      class: 'interlude',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'interlude-title',
      'aria-describedby': 'interlude-tagline',
      tabindex: '-1',
      'data-interlude': def.id,
      'data-night': String(def.night),
    });
    this.onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.finish();
        return;
      }
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
        const t = e.target as HTMLElement | null;
        if (t && t.tagName === 'BUTTON' && e.key === ' ') return;
        e.preventDefault();
        e.stopPropagation();
        this.advance();
      }
    };
    this.renderShell();
    this.el.addEventListener('keydown', this.onKey);
    window.addEventListener('keydown', this.onKey, true);
  }

  private renderShell(): void {
    const def = this.def;
    this.stageEl = h('div', { class: 'interlude__stage', 'data-fx': 'dark' });
    this.lineEl = h('p', {
      class: 'interlude__line',
      id: 'interlude-line',
      role: 'status',
      'aria-live': 'polite',
      text: '',
    });
    this.stageEl.appendChild(h('div', { class: 'interlude__grain', 'aria-hidden': 'true' }));
    this.stageEl.appendChild(h('div', { class: 'interlude__fx', 'aria-hidden': 'true' }));
    this.stageEl.appendChild(this.lineEl);
    this.barEl = h('div', { class: 'interlude__bar', 'aria-hidden': 'true' });
    this.stageEl.appendChild(this.barEl);
    this.dotsEl = h('div', { class: 'interlude__dots', 'aria-hidden': 'true' });
    for (let i = 0; i < def.lines.length; i++) this.dotsEl.appendChild(h('span', { class: 'interlude__dot' }));
    this.nextBtn = h('button', {
      class: 'btn small interlude__next',
      type: 'button',
      text: 'Ligne suivante',
      'aria-label': 'Afficher la ligne suivante de l’interlude',
    }) as HTMLButtonElement;
    this.nextBtn.addEventListener('click', () => this.advance());
    const skipBtn = h('button', {
      class: 'btn ghost small interlude__skip',
      type: 'button',
      text: 'Passer',
      'aria-label': 'Passer l’interlude et reprendre la nuit',
    });
    skipBtn.addEventListener('click', () => this.finish());
    const inner = h('div', { class: 'interlude__inner' }, [
      h('div', { class: 'interlude__top' }, [
        h('div', { class: 'interlude__eyebrow mono', text: `INTERLUDE — NUIT ${def.night}` }),
        h('span', { class: 'tag amber', text: `${def.lines.length} LIGNES · ~30 S` }),
      ]),
      h('h2', { class: 'interlude__title', id: 'interlude-title', text: def.title }),
      h('div', { class: 'interlude__place mono', text: def.place }),
      h('p', { class: 'interlude__tagline', id: 'interlude-tagline', text: def.tagline }),
      this.stageEl,
      h('div', { class: 'interlude__foot' }, [this.dotsEl, h('div', { class: 'interlude__actions' }, [skipBtn, this.nextBtn])]),
      h('div', { class: 'interlude__hint mono small', text: 'ENTRÉE / ESPACE : LIGNE SUIVANTE · ÉCHAP : PASSER' }),
    ]);
    this.el.appendChild(inner);
    this.startedAt = performance.now();
    this.showLine(0);
  }

  private showLine(i: number): void {
    const def = this.def;
    if (!this.lineEl || !this.stageEl || !this.dotsEl) return;
    this.lineIndex = Math.max(0, Math.min(def.lines.length - 1, i));
    const line = def.lines[this.lineIndex];
    this.lineEl.textContent = line.text;
    this.lineEl.classList.remove('show');
    void this.lineEl.offsetWidth;
    this.lineEl.classList.add('show');
    this.stageEl.dataset.fx = line.fx ?? 'dark';
    this.stageEl.dataset.line = String(this.lineIndex + 1);
    Array.from(this.dotsEl.children).forEach((d, idx) => {
      d.classList.toggle('on', idx <= this.lineIndex);
      d.classList.toggle('current', idx === this.lineIndex);
    });
    if (this.nextBtn) {
      const last = this.lineIndex >= def.lines.length - 1;
      this.nextBtn.textContent = last ? 'Continuer' : 'Ligne suivante';
      this.nextBtn.setAttribute('aria-label', last ? 'Terminer l’interlude et reprendre la nuit' : 'Afficher la ligne suivante de l’interlude');
      this.nextBtn.classList.toggle('primary', last);
    }
    if (this.barEl) {
      this.barEl.classList.remove('run');
      this.barEl.style.animationDuration = `${def.stepMs}ms`;
      void this.barEl.offsetWidth;
      this.barEl.classList.add('run');
    }
    if (line.sfx) Audio.sfx(line.sfx);
    this.armTimer();
  }

  private armTimer(): void {
    if (this.timer) window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.timer = null;
      this.advance();
    }, this.def.stepMs);
  }

  private advance(): void {
    if (this.done) return;
    const last = this.lineIndex >= this.def.lines.length - 1;
    if (last) {
      this.finish();
      return;
    }
    Audio.sfx('click');
    this.showLine(this.lineIndex + 1);
  }

  private finish(): void {
    if (this.done) return;
    this.done = true;
    if (this.timer) window.clearTimeout(this.timer);
    this.timer = null;
    if (this.def.sfxClose) Audio.sfx(this.def.sfxClose);
    this.callbacks.onDone();
  }

  /** Durée écoulée en ms (utilisée par les tests et l'API de debug). */
  elapsed(): number {
    return Math.round(performance.now() - this.startedAt);
  }

  mount(host: HTMLElement): void {
    host.appendChild(this.el);
    if (this.def.sfxOpen) Audio.sfx(this.def.sfxOpen);
    window.setTimeout(() => {
      if (!this.done) this.el.focus({ preventScroll: true });
    }, 30);
  }

  destroy(): void {
    if (this.timer) window.clearTimeout(this.timer);
    this.timer = null;
    this.done = true;
    this.el.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keydown', this.onKey, true);
    this.el.remove();
  }
}
