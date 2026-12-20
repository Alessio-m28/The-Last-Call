import { Audio } from '../core/audio';
import { announce, auditA11y } from '../core/a11y';
import { completePostlude, isPostludeUnlocked, loadPostludeProgress, readSeenEndings } from '../core/postlude';
import type { PostludeDef } from '../data/postludes';
import { POSTLUDES } from '../data/postludes';
import { h } from '../core/util';
import { t, tr } from '../core/i18n';

export interface PostludeCallbacks {
  /** 'gallery' ramène à la galerie des fins, 'menu' au menu principal. */
  onExit: (dest: 'gallery' | 'menu') => void;
}

/**
 * v5.0 — écran d'épilogue jouable : lieu, trois points à explorer, dernier choix
 * et conclusion. Utilisable au clavier et au lecteur d'écran.
 */
export class PostludeView {
  readonly el: HTMLElement;
  private def: PostludeDef;
  private visited = new Set<string>();
  private chosen: string | null = null;
  private body: HTMLElement | null = null;
  private details: HTMLElement | null = null;
  private finalEl: HTMLElement | null = null;
  private conclusionEl: HTMLElement | null = null;
  private progressEl: HTMLElement | null = null;
  private onKey: (e: KeyboardEvent) => void;

  constructor(private endingId: string, private callbacks: PostludeCallbacks) {
    this.def = POSTLUDES[endingId];
    this.el = h('div', {
      class: 'postlude',
      // Écran plein : l'ancien menu est retiré, l'épilogue est le repère principal de la page.
      role: 'main',
      'aria-labelledby': 'postlude-title',
      'data-ending': endingId,
      'data-completed': '0',
    });
    this.onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      e.preventDefault();
      e.stopPropagation();
      this.callbacks.onExit('gallery');
    };
    this.renderShell();
  }

  private renderShell(): void {
    const def = this.def;
    const progress = loadPostludeProgress();
    const done = progress.completed.includes(this.endingId);
    const inner = h('div', { class: 'postlude__inner' }, [
      h('div', { class: 'postlude__top' }, [
        h('div', { class: 'postlude__eyebrow', text: t(`ÉPILOGUE JOUABLE — FIN « ${this.endingTitle()} »`, `PLAYABLE EPILOGUE — ENDING “${this.endingTitle()}”`) }),
        h('button', {
          class: 'btn ghost small postlude__close',
          type: 'button',
          text: t('Quitter', 'Quit'),
          'aria-label': t('Quitter l’épilogue et revenir à la galerie des fins', 'Quit the epilogue and return to the ending gallery'),
        }),
      ]),
      h('h1', { class: 'postlude__title', id: 'postlude-title', tabindex: '-1', text: tr(def.title) }),
      h('div', { class: 'postlude__meta' }, [
        h('span', { class: 'tag', text: `${t('LIEU', 'PLACE')} — ${tr(def.place)}` }),
        h('span', { class: 'tag amber', text: tr(def.time) }),
        done ? h('span', { class: 'tag amber', text: t('ÉPILOGUE TERMINÉ', 'EPILOGUE COMPLETED') }) : h('span', { class: 'tag', text: t('À DÉCOUVRIR', 'TO DISCOVER') }),
      ]),
      h('div', { class: 'postlude__intro' }, def.intro.map((p) => h('p', { text: tr(p) }))),
      h('div', { class: 'postlude__progress mono small', 'data-postlude-progress': '1', text: `${t('POINTS EXPLORÉS', 'POINTS EXPLORED')} 0 / 3` }),
    ]);
    this.body = h('div', { class: 'postlude__body' });
    inner.appendChild(this.body);
    this.el.innerHTML = '';
    this.el.appendChild(inner);
    (inner.querySelector('.postlude__close') as HTMLButtonElement).addEventListener('click', () => this.callbacks.onExit('gallery'));
    this.renderBody();
  }

  private endingTitle(): string {
    // Évite une dépendance circulaire : le titre de fin est déjà connu par l'appelant.
    const labels: Record<string, string> = {
      disconnect: 'DÉCONNEXION',
      wrongline: 'LA MAUVAISE LIGNE',
      lastmessage: 'LE DERNIER MESSAGE',
      relay: 'LE RELAIS',
      firstword: 'LE PREMIER MOT',
      taken: 'ELLE A PRIS LE POSTE',
      vigil: 'LA RONDE',
      echo_zero: 'LE DERNIER APPEL',
    };
    return tr(labels[this.endingId] ?? this.endingId.toUpperCase());
  }

  private renderBody(): void {
    const def = this.def;
    if (!this.body) return;
    this.body.innerHTML = '';
    const visitedCount = this.visited.size;
    const progressText = `${t('POINTS EXPLORÉS', 'POINTS EXPLORED')} ${visitedCount} / ${def.interactions.length}`;
    if (this.progressEl) this.progressEl.textContent = progressText;
    const prog = this.el.querySelector('[data-postlude-progress]');
    if (prog) prog.textContent = progressText;

    const spotWrap = h('div', { class: 'postlude__spots', 'data-arrow-nav': '1', role: 'group', 'aria-label': t('Points à explorer dans le lieu', 'Points to explore in the place') });
    def.interactions.forEach((it) => {
      const active = this.visited.has(it.id);
      const b = h('button', {
        class: `postlude__spot${active ? ' done' : ''}`,
        type: 'button',
        'data-spot': it.id,
        'aria-expanded': active ? 'true' : 'false',
        'aria-label': `${tr(it.label)}${active ? ` — ${t('exploré', 'explored')}` : ` — ${t('explorer', 'explore')}`}`,
      }, [
        h('span', { class: 'postlude__spot-dot', 'aria-hidden': 'true', text: active ? '✓' : String(def.interactions.indexOf(it) + 1) }),
        h('span', { class: 'postlude__spot-label', text: tr(it.label) }),
        h('span', { class: 'postlude__spot-go', 'aria-hidden': 'true', text: '→' }),
      ]);
      b.addEventListener('click', () => this.explore(it.id));
      spotWrap.appendChild(b);
    });
    this.body.appendChild(spotWrap);

    this.details = h('div', { class: 'postlude__details', 'aria-live': 'polite' });
    for (const it of def.interactions) {
      if (!this.visited.has(it.id)) continue;
      this.details.appendChild(
        h('article', { class: 'postlude__detail', 'data-detail': it.id }, [
          h('h3', { text: tr(it.label) }),
          ...it.text.map((p) => h('p', { text: tr(p) })),
        ]),
      );
    }
    this.body.appendChild(this.details);

    this.finalEl = h('div', { class: 'postlude__final', 'data-postlude-final': '1' });
    if (visitedCount < def.interactions.length) {
      this.finalEl.classList.add('locked');
      this.finalEl.appendChild(
        h('p', { class: 'postlude__locked', text: t(`Explorez les ${def.interactions.length} points du lieu pour débloquer le dernier choix.`, `Explore all ${def.interactions.length} points of the place to unlock the final choice.`) }),
      );
    } else {
      this.buildFinal();
    }
    this.body.appendChild(this.finalEl);

    this.conclusionEl = h('div', { class: 'postlude__conclusion-slot', 'aria-live': 'polite' });
    this.body.appendChild(this.conclusionEl);
    if (this.chosen) this.renderConclusion(this.chosen, false);
  }

  private buildFinal(): void {
    if (!this.finalEl) return;
    const def = this.def;
    this.finalEl.classList.remove('locked');
    this.finalEl.innerHTML = '';
    this.finalEl.append(
      h('div', { class: 'postlude__final-tag mono amber', text: t('DERNIER CHOIX', 'FINAL CHOICE') }),
      h('h2', { class: 'postlude__prompt', text: tr(def.prompt) }),
      h(
        'div',
        { class: 'postlude__choices', 'data-arrow-nav': '1', role: 'group', 'aria-label': t('Dernier choix de l’épilogue', 'Final choice of the epilogue') },
        def.choices.map((c, i) => {
          const b = h('button', { class: 'choice postlude__choice', type: 'button', 'data-choice': c.id }, [
            h('span', { class: 'key', text: String(i + 1) }),
            h('span', { class: 'txt', text: tr(c.label) }),
            h('span', { class: 'go', 'aria-hidden': 'true', text: '→' }),
          ]);
          b.addEventListener('click', () => this.choose(c.id));
          return b;
        }),
      ),
    );
  }

  private explore(id: string): void {
    const it = this.def.interactions.find((x) => x.id === id);
    if (!it) return;
    const first = !this.visited.has(id);
    this.visited.add(id);
    Audio.sfx(it.sfx);
    if (first) {
      const remaining = this.def.interactions.length - this.visited.size;
      announce(
        t(
          remaining > 0
            ? `Point exploré : ${tr(it.label)}. Encore ${remaining} point${remaining > 1 ? 's' : ''} à explorer.`
            : `Point exploré : ${tr(it.label)}. Tous les points sont explorés, le dernier choix est disponible.`,
          remaining > 0
            ? `Point explored: ${tr(it.label)}. ${remaining} more point${remaining > 1 ? 's' : ''} to explore.`
            : `Point explored: ${tr(it.label)}. All points explored, the final choice is available.`,
        ),
      );
    }
    this.renderBody();
    if (this.chosen) this.renderConclusion(this.chosen, false);
    const detail = this.body?.querySelector(`[data-detail="${id}"]`) as HTMLElement | null;
    detail?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  }

  private choose(id: string): void {
    if (this.chosen) return;
    const def = this.def;
    const choice = def.choices.find((c) => c.id === id);
    if (!choice) return;
    this.chosen = id;
    this.el.dataset.completed = '1';
    completePostlude(this.endingId, id);
    Audio.sfx(choice.sfx);
    const progress = loadPostludeProgress();
    const firstTime = !this.el.dataset.replayed;
    void firstTime;
    const tag = this.el.querySelector('.postlude__meta .tag:last-child');
    if (tag) tag.textContent = t('ÉPILOGUE TERMINÉ', 'EPILOGUE COMPLETED');
    void progress;
    this.renderConclusion(id, true);
    announce(t(`Épilogue terminé. ${tr(choice.text).slice(0, 180)}`, `Epilogue complete. ${tr(choice.text).slice(0, 180)}`));
  }

  private renderConclusion(choiceId: string, focus: boolean): void {
    if (!this.conclusionEl) return;
    const def = this.def;
    const choice = def.choices.find((c) => c.id === choiceId);
    if (!choice) return;
    this.conclusionEl.innerHTML = '';
    const card = h('section', { class: 'postlude__conclusion', 'data-conclusion': choiceId, 'aria-label': t('Conclusion de l’épilogue', 'Epilogue conclusion') }, [
      h('div', { class: 'postlude__final-tag mono amber', text: `${t('CONCLUSION', 'CONCLUSION')} — ${tr(choice.label).toUpperCase()}` }),
      h('h2', { class: 'postlude__conclusion-title', id: 'postlude-conclusion-title', tabindex: '-1', text: t('Fin de l’épilogue', 'End of the epilogue') }),
      h('p', { class: 'postlude__conclusion-text', text: tr(choice.text) }),
      h('p', { class: 'postlude__closing', text: tr(def.closing) }),
      h('div', { class: 'postlude__tags' }, [
        h('span', { class: 'tag amber', text: t('ÉPILOGUE TERMINÉ', 'EPILOGUE COMPLETED') }),
        h('span', { class: 'tag', text: `${tr(def.place)} — ${tr(def.time)}` }),
      ]),
      h('div', { class: 'postlude__actions', 'data-arrow-nav': '1' }, [
        h('button', { class: 'btn', type: 'button', text: t('Rejouer l’épilogue', 'Replay the epilogue'), 'data-postlude-action': 'replay' }),
        h('button', { class: 'btn primary', type: 'button', text: t('Galerie des fins', 'Ending gallery'), 'data-postlude-action': 'gallery' }),
        h('button', { class: 'btn ghost', type: 'button', text: t('Menu principal', 'Main menu'), 'data-postlude-action': 'menu' }),
      ]),
    ]);
    card.querySelector('[data-postlude-action="replay"]')?.addEventListener('click', () => this.replay());
    card.querySelector('[data-postlude-action="gallery"]')?.addEventListener('click', () => this.callbacks.onExit('gallery'));
    card.querySelector('[data-postlude-action="menu"]')?.addEventListener('click', () => this.callbacks.onExit('menu'));
    this.conclusionEl.appendChild(card);
    if (this.finalEl) {
      this.finalEl.classList.add('done');
      this.finalEl.setAttribute('aria-hidden', 'true');
      this.finalEl.innerHTML = '';
    }
    if (focus) {
      card.scrollIntoView({ block: 'start', behavior: 'auto' });
      (card.querySelector('.postlude__conclusion-title') as HTMLElement | null)?.focus({ preventScroll: true });
    }
  }

  private replay(): void {
    this.visited.clear();
    this.chosen = null;
    this.el.dataset.completed = '0';
    this.el.dataset.replayed = '1';
    const tag = this.el.querySelector('.postlude__meta .tag:last-child');
    if (tag) tag.textContent = t('ÉPILOGUE TERMINÉ', 'EPILOGUE COMPLETED');
    this.renderBody();
    announce(t('Épilogue réinitialisé. Explorez les points du lieu.', 'Epilogue reset. Explore the points of the place.'));
    (this.body?.querySelector('.postlude__spot') as HTMLElement | null)?.focus({ preventScroll: true });
    this.body?.scrollIntoView({ block: 'start', behavior: 'auto' });
  }

  mount(host: HTMLElement): void {
    host.appendChild(this.el);
    document.addEventListener('keydown', this.onKey);
    announce(t(`Épilogue jouable : ${tr(this.def.title)}. Lieu : ${tr(this.def.place)}. Explorez les ${this.def.interactions.length} points.`, `Playable epilogue: ${tr(this.def.title)}. Place: ${tr(this.def.place)}. Explore the ${this.def.interactions.length} points.`));
    (this.el.querySelector('.postlude__spot') as HTMLElement | null)?.focus({ preventScroll: true });
    // Expose le dernier audit pour le test navigateur (DEV).
    if (import.meta.env.DEV) {
      (this.el as HTMLElement & { auditA11y?: typeof auditA11y }).auditA11y = auditA11y;
    }
  }

  destroy(): void {
    document.removeEventListener('keydown', this.onKey);
    this.el.remove();
  }
}
