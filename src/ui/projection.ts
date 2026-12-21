/**
 * v5.6 — SALLE DE PROJECTION (interface, chargée à la demande).
 *
 * Cinémathèque de toutes les cinématiques : nom, nuit, durée, verrouillée
 * tant qu'elle n'a pas été vue. Lecteur dédié avec sous-titres FR/EN, pause,
 * avance rapide de chapitre et reprise. Aucune sauvegarde de nuit n'est lue
 * en écriture ni modifiée.
 */
import { cinematicArt, markCineNight } from '../core/cine-art';
import '../v5_6.css';
import { Audio } from '../core/audio';
import { ensureContentDictionary, t, tr } from '../core/i18n';
import { h } from '../core/util';
import {
  estimatedCinematicSeconds,
  formatProjectionDuration,
  orderedCinematics,
  projectionPosition,
  recordProjectionSeen,
  seenCinematics,
  setProjectionPosition,
} from '../core/projection';
import type { CineFx, CinematicDef } from '../core/types';
import { CINEMATICS, ensureCoreData } from '../data/live';
import { button } from './common';

export interface ProjectionScreenOptions {
  onBack: () => void;
}

const ALL_FX: CineFx[] = ['shake', 'blood', 'whisper', 'static', 'gore', 'fire', 'rain', 'glitch', 'flicker', 'scan', 'specter'];
const FX_SOUNDS: Partial<Record<CineFx, string>> = { blood: 'drip', gore: 'drip', whisper: 'whisper', static: 'static', shake: 'scare' };
const ZOOM_ORIGINS = ['50% 50%', '36% 42%', '64% 46%', '48% 60%', '58% 38%'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function nightHeading(night: number): string {
  switch (night) {
    case 0:
      return t('Nuit 0 — Le premier appel', 'Night 0 — The First Call');
    case 1:
      return t('Nuit 1 — Le premier appel', 'Night 1 — The First Call');
    case 2:
      return t('Nuit 2 — La voix dans le mur', 'Night 2 — The Voice in the Wall');
    case 3:
      return t('Nuit 3 — Les bandes de 2011', 'Night 3 — The 2011 Tapes');
    case 4:
      return t('Nuit 4 — Toutes les lignes', 'Night 4 — All Lines');
    case 5:
      return t('Nuit 5 — Ne pas raccrocher', 'Night 5 — Do Not Hang Up');
    case 6:
      return t('Nuit 6 — Le dernier appel', 'Night 6 — The Last Call');
    case 7:
      return t('Nuit 7 — La nuit blanche', 'Night 7 — The White Night');
    default:
      return t(`Nuit ${night}`, `Night ${night}`);
  }
}

function shortNight(night: number): string {
  return night === 0 ? t('PROLOGUE', 'PROLOGUE') : `${t('NUIT', 'NIGHT')} ${night}`;
}

/** Lecteur de la salle de projection : autonome, sans effet sur la partie. */
class ProjectionPlayer {
  readonly root: HTMLElement;
  private artLayers: [HTMLElement, HTMLElement];
  private artIndex = 0;
  private artUrl = '';
  private artMoves = 0;
  private speakerEl: HTMLElement;
  private textEl: HTMLElement;
  private dots: HTMLElement;
  private countEl: HTMLElement;
  private chapterEl: HTMLElement;
  private pauseBtn: HTMLButtonElement;
  private prevBtn: HTMLButtonElement;
  private nextBtn: HTMLButtonElement;
  private pauseBadge: HTMLElement;
  private index: number;
  private paused = false;
  private closed = false;
  private typingDone = false;
  private fullText = '';
  private typed = 0;
  private typeTimer: number | null = null;
  private flashTimer: number | null = null;
  private keyHandler: (e: KeyboardEvent) => void;

  constructor(
    private def: CinematicDef,
    startIndex: number,
    private onExit: (completed: boolean) => void,
  ) {
    this.index = Math.max(0, Math.min(Math.max(0, def.scenes.length - 1), Math.floor(startIndex) || 0));
    const artA = h('div', { class: 'cine__art', 'aria-hidden': 'true' });
    const artB = h('div', { class: 'cine__art', 'aria-hidden': 'true' });
    this.artLayers = [artA, artB];
    this.speakerEl = h('div', { class: 'cine__speaker' });
    this.textEl = h('div', { class: 'cine__text' });
    this.dots = h('div', { class: 'cine__progress', 'aria-hidden': 'true' });
    this.countEl = h('div', { class: 'cine__count' });
    this.chapterEl = h('div', { class: 'cine__chapter' });
    this.pauseBadge = h('div', { class: 'proj-paused', 'aria-hidden': 'true', text: t('PAUSE', 'PAUSED') });
    this.prevBtn = button(`‹ ${t('Chapitre', 'Chapter')}`, 'proj-btn proj-prev', () => this.prevChapter()) as HTMLButtonElement;
    this.pauseBtn = button(t('Pause', 'Pause'), 'proj-btn proj-pause', () => this.togglePause()) as HTMLButtonElement;
    this.nextBtn = button(`${t('Chapitre', 'Chapter')} ›`, 'proj-btn proj-next', () => this.nextChapter()) as HTMLButtonElement;
    const leaveBtn = button(`✕ ${t('Quitter', 'Exit')}`, 'proj-btn proj-leave', () => this.exit()) as HTMLButtonElement;
    this.pauseBtn.setAttribute('aria-pressed', 'false');
    this.pauseBtn.dataset.projectionPause = '1';
    this.prevBtn.dataset.projectionPrev = '1';
    this.nextBtn.dataset.projectionNext = '1';
    leaveBtn.dataset.projectionLeave = '1';
    this.pauseBadge.hidden = true;

    const embers = h(
      'div',
      { class: 'cine__embers', 'aria-hidden': 'true' },
      Array.from({ length: 18 }, (_, i) =>
        h('i', {
          style: `left:${(i * 37 + 5) % 100}%;--dx:${(i % 2 ? 1 : -1) * (10 + ((i * 13) % 46))}px;animation-delay:${((i * 7) % 17) / 3}s;animation-duration:${4 + ((i * 5) % 5) * 1.15}s;--sz:${2 + (i % 4)}px`,
        }),
      ),
    );
    const title = tr(def.title);
    this.root = h('div', {
      class: 'cine proj-player',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': `${t('Salle de projection', 'Projection room')} — ${title}`,
      'data-projection-player': def.id,
    }, [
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
      h('div', { class: 'cine__top proj-top' }, [
        h('div', { class: 'proj-headline' }, [
          this.chapterEl,
          h('div', { class: 'cine__title', text: title }),
          def.subtitle ? h('div', { class: 'mono small', text: tr(def.subtitle) }) : null,
          this.countEl,
        ]),
        h('div', { class: 'proj-controls', role: 'group', 'aria-label': t('Commandes de lecture', 'Playback controls') }, [
          this.prevBtn,
          this.pauseBtn,
          this.nextBtn,
          leaveBtn,
        ]),
      ]),
      this.pauseBadge,
      h('div', { class: 'cine__caption' }, [
        this.speakerEl,
        this.textEl,
        this.dots,
        h('div', { class: 'cine__hint', text: t('Espace : pause · Entrée : continuer · ←/→ : chapitre', 'Space: pause · Enter: continue · ←/→: chapter') }),
      ]),
    ]);
    markCineNight(this.root, def.night);
    this.root.addEventListener('click', (e) => {
      if ((e.target as HTMLElement | null)?.closest('button')) return;
      if (this.paused) this.togglePause();
      else this.advance();
    });
    this.keyHandler = (e: KeyboardEvent) => {
      if (this.closed) return;
      const key = e.key;
      if (key === ' ' || key === 'Spacebar') {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.togglePause();
      } else if (key === 'ArrowRight') {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.nextChapter();
      } else if (key === 'ArrowLeft') {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.prevChapter();
      } else if (key === 'Enter') {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.advance();
      } else if (key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.exit();
      }
    };
    document.addEventListener('keydown', this.keyHandler, true);
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) this.root.classList.add('reduce');
    this.render();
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
    if (this.root.classList.contains('reduce')) return;
    this.root.classList.remove('cut');
    void this.root.offsetWidth;
    this.root.classList.add('cut');
  }

  private clearTypingTimer(): void {
    if (this.typeTimer !== null) {
      window.clearTimeout(this.typeTimer);
      this.typeTimer = null;
    }
  }

  private finishTyping(): void {
    this.clearTypingTimer();
    this.typingDone = true;
    this.textEl.textContent = this.fullText;
    this.textEl.classList.remove('typing');
  }

  private typeStep(): void {
    this.clearTypingTimer();
    if (this.closed || this.paused || this.typingDone) return;
    const chars = 2;
    this.typed = Math.min(this.fullText.length, this.typed + chars);
    this.textEl.textContent = this.fullText.slice(0, this.typed);
    if (Math.random() > 0.72) Audio.blip('narrateur');
    if (this.typed >= this.fullText.length) {
      this.finishTyping();
      return;
    }
    this.typeTimer = window.setTimeout(() => this.typeStep(), 24);
  }

  private startTyping(text: string): void {
    this.clearTypingTimer();
    this.fullText = text;
    this.typed = 0;
    this.typingDone = false;
    this.textEl.textContent = '';
    this.textEl.classList.add('typing');
    if (this.paused || this.root.classList.contains('reduce')) {
      this.finishTyping();
      return;
    }
    this.typeStep();
  }

  private render(): void {
    const scenes = this.def.scenes;
    const scene = scenes[this.index];
    if (!scene) {
      this.finish();
      return;
    }
    if (this.index > 0) this.cut();
    this.showArt(cinematicArt(this.def.id, scene.art));
    // v6.2 — précharge uniquement l'illustration du chapitre suivant (pas les 43 d'un coup).
    const nextScene = scenes[this.index + 1];
    if (nextScene?.art) {
      const pre = new Image();
      pre.src = `${import.meta.env.BASE_URL}${cinematicArt(this.def.id, nextScene.art)}`;
    }
    this.root.classList.toggle('red', scene.tone === 'red');
    this.root.classList.toggle('thought', scene.tone === 'dark');
    this.root.classList.toggle('mono', scene.tone === 'mono');
    this.root.classList.toggle('gore', !!scene.gore);
    this.root.classList.remove(...ALL_FX.map((fx) => `fx-${fx}`));
    const fxList: CineFx[] = Array.isArray(scene.fx) ? scene.fx : scene.fx ? [scene.fx] : [];
    const sounds = new Set<string>();
    for (const fx of fxList) {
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
    const total = scenes.length;
    this.chapterEl.textContent = `${t('CHAPITRE', 'CHAPTER')} ${pad2(this.index + 1)} / ${pad2(total)}`;
    this.countEl.textContent = `${pad2(this.index + 1)} / ${pad2(total)}`;
    this.dots.innerHTML = '';
    scenes.forEach((_, i) => this.dots.appendChild(h('i', { class: i <= this.index ? 'on' : '' })));
    this.nextBtn.textContent = this.index + 1 >= total ? t('Terminer ✓', 'Finish ✓') : `${t('Chapitre', 'Chapter')} ›`;
    this.prevBtn.disabled = this.index === 0;
    this.textEl.className = `cine__text ${scene.speaker ? 'sys' : ''}`;
    this.textEl.classList.remove('scene-in');
    void this.textEl.offsetWidth;
    this.textEl.classList.add('scene-in');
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
    this.startTyping(tr(scene.text));
    setProjectionPosition(this.def.id, this.index);
  }

  private togglePause(): void {
    if (this.closed) return;
    this.paused = !this.paused;
    this.root.classList.toggle('is-paused', this.paused);
    this.pauseBadge.hidden = !this.paused;
    this.pauseBtn.textContent = this.paused ? t('Reprendre ▶', 'Resume ▶') : t('Pause', 'Pause');
    this.pauseBtn.setAttribute('aria-pressed', String(this.paused));
    if (this.paused) this.clearTypingTimer();
    else if (!this.typingDone) this.typeStep();
  }

  private advance(): void {
    if (this.closed || this.paused) return;
    if (!this.typingDone) {
      this.finishTyping();
      return;
    }
    this.goTo(this.index + 1);
  }

  private goTo(target: number): void {
    if (this.closed) return;
    if (target >= this.def.scenes.length) {
      this.finish();
      return;
    }
    this.index = Math.max(0, target);
    this.render();
  }

  private nextChapter(): void {
    if (this.closed) return;
    if (this.index + 1 >= this.def.scenes.length) this.finish();
    else this.goTo(this.index + 1);
  }

  private prevChapter(): void {
    if (this.closed) return;
    if (this.index === 0) return;
    this.goTo(this.index - 1);
  }

  private cleanup(): void {
    if (this.closed) return;
    this.closed = true;
    this.clearTypingTimer();
    if (this.flashTimer !== null) {
      window.clearTimeout(this.flashTimer);
      this.flashTimer = null;
    }
    document.removeEventListener('keydown', this.keyHandler, true);
    this.root.remove();
  }

  private finish(): void {
    if (this.closed) return;
    this.cleanup();
    recordProjectionSeen(this.def.id);
    this.onExit(true);
  }

  private exit(): void {
    if (this.closed) return;
    this.cleanup();
    this.onExit(false);
  }

  destroy(): void {
    this.cleanup();
  }
}

export async function renderProjection(host: HTMLElement, opts: ProjectionScreenOptions): Promise<void> {
  await Promise.all([ensureCoreData(), ensureContentDictionary()]);
  let player: ProjectionPlayer | null = null;
  let listIo: IntersectionObserver | null = null;

  const showList = (): void => {
    listIo?.disconnect();
    listIo = null;
    if (player) {
      player.destroy();
      player = null;
    }
    const seen = seenCinematics();
    const all = orderedCinematics(CINEMATICS);
    const seenCount = all.filter((c) => seen.has(c.id)).length;
    host.innerHTML = '';
    const backBtn = button(t('Retour', 'Back'), 'ghost small projection-back', () => {
      Audio.sfx('click');
      opts.onBack();
    });
    const root = h('div', {
      class: 'screen projection-screen',
      role: 'main',
      'aria-label': t('Salle de projection', 'Projection room'),
      'data-projection-screen': '1',
    }, [
      h('div', { class: 'topbar' }, [
        h('div', { class: 'topbar__brand' }, [
          h('span', { class: 'topbar__title', text: 'THE LAST CALL' }),
          h('span', { class: 'topbar__sub', text: t('SALLE DE PROJECTION', 'PROJECTION ROOM') }),
        ]),
        backBtn,
      ]),
    ]);
    const page = h('div', { class: 'page projection-page' });
    page.appendChild(
      h('div', { class: 'page__head projection-head' }, [
        h('h2', { text: t('La salle de projection.', 'The projection room.') }),
        h('p', {
          text: t(
            'Toutes les cinématiques du centre, rangées par nuit. Une bobine reste verrouillée tant que vous ne l’avez pas vue dans l’histoire. Chaque lecture garde vos sous-titres FR/EN, votre pause et votre chapitre.',
            'Every cutscene in the centre, sorted by night. A reel stays locked until you have seen it in the story. Playback keeps your FR/EN subtitles, your pause and your chapter.',
          ),
        }),
        h('div', { class: 'projection-stats mono', 'data-projection-stats': '1' }, [
          h('span', { text: `${t('BOBINES VUES', 'REELS SEEN')} ${seenCount} / ${all.length}` }),
          h('span', { class: 'dim', text: t('Sous-titres FR/EN · Pause · Reprise', 'FR/EN subtitles · Pause · Resume') }),
        ]),
      ]),
    );
    const groups = new Map<number, CinematicDef[]>();
    for (const def of all) {
      const list = groups.get(def.night) ?? [];
      list.push(def);
      groups.set(def.night, list);
    }
    let reelNo = 0;
    for (const [night, defs] of groups) {
      const grid = h('div', { class: 'proj-grid' });
      for (const def of defs) {
        reelNo++;
        const unlocked = seen.has(def.id);
        const resume = unlocked ? Math.min(projectionPosition(def.id), Math.max(0, def.scenes.length - 1)) : 0;
        const duration = formatProjectionDuration(estimatedCinematicSeconds(def));
        const art = cinematicArt(def.id, def.scenes.find((s) => !!s.art)?.art);
        const playBtn = unlocked
          ? button(resume > 0 ? t(`Reprendre — ch. ${resume + 1}`, `Resume — ch. ${resume + 1}`) : t('Lire la cinématique', 'Play cutscene'), 'small primary proj-play', () => {
              Audio.sfx('click');
              play(def);
            })
          : h('button', {
              class: 'btn small proj-locked-btn',
              type: 'button',
              disabled: 'disabled',
              'aria-disabled': 'true',
              text: t('Verrouillée', 'Locked'),
            });
        playBtn.dataset.projPlay = def.id;
        const card = h('article', {
          class: `proj-card${unlocked ? ' is-unlocked' : ' is-locked'}${resume > 0 ? ' has-resume' : ''}`,
          'data-cine-id': def.id,
          'data-proj-night': String(night),
          'data-proj-duration': duration,
          'data-proj-locked': unlocked ? '0' : '1',
          'data-proj-seen': seen.has(def.id) ? '1' : '0',
          'data-proj-resume': String(resume),
          'aria-label': `${tr(def.title)} — ${shortNight(night)} — ${duration} — ${unlocked ? t('débloquée', 'unlocked') : t('verrouillée', 'locked')}`,
        }, [
          // v6.2 — chargement paresseux : l'illustration n'est posée qu'à l'approche du viewport.
          h('div', { class: 'proj-card__poster', 'data-poster': art ? `${import.meta.env.BASE_URL}${art}` : '' }, [
            h('span', { class: 'proj-card__reel mono', text: `${t('BOBINE', 'REEL')} ${pad2(reelNo)}` }),
            h('span', { class: 'proj-card__duration mono', text: duration }),
          ]),
          h('div', { class: 'proj-card__body' }, [
            h('div', { class: 'proj-card__meta mono' }, [
              h('span', { class: 'tag', text: shortNight(night) }),
              h('span', { text: `${def.scenes.length} ${t('chapitres', 'chapters')}` }),
              unlocked ? h('span', { class: 'tag amber', text: t('VUE', 'SEEN') }) : h('span', { class: 'tag proj-tag-locked', text: t('VERROUILLÉE', 'LOCKED') }),
            ]),
            h('h3', { class: 'proj-card__title', text: tr(def.title) }),
            def.subtitle ? h('div', { class: 'proj-card__sub', text: tr(def.subtitle) }) : null,
            h('p', { class: 'proj-card__note' }, [
              unlocked
                ? resume > 0
                  ? t(`Reprise disponible au chapitre ${resume + 1}.`, `Resume available at chapter ${resume + 1}.`)
                  : t('Disponible en lecture avec sous-titres, pause et chapitres.', 'Ready to play with subtitles, pause and chapters.')
                : t('À découvrir dans l’histoire pour déverrouiller cette bobine.', 'Discover it in the story to unlock this reel.'),
            ]),
            h('div', { class: 'proj-card__actions' }, [playBtn]),
          ]),
        ]);
        grid.appendChild(card);
      }
      page.appendChild(
        h('section', { class: 'proj-group', 'data-proj-group': String(night) }, [
          h('h3', { class: 'proj-group__head mono', text: nightHeading(night) }),
          grid,
        ]),
      );
    }
    root.appendChild(page);
    host.appendChild(root);
    // v6.2 — chargement paresseux des illustrations de cinématiques (IntersectionObserver).
    const posters = Array.from(root.querySelectorAll<HTMLElement>('.proj-card__poster[data-poster]'));
    const loadPoster = (el: HTMLElement): void => {
      const src = el.dataset.poster;
      if (!src || el.dataset.posterLoaded === '1') return;
      el.dataset.posterLoaded = '1';
      el.style.backgroundImage = `url("${src}")`;
    };
    if ('IntersectionObserver' in window) {
      listIo = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            loadPoster(entry.target as HTMLElement);
            listIo?.unobserve(entry.target);
          }
        },
        { rootMargin: '260px 0px' },
      );
      posters.forEach((el) => listIo?.observe(el));
    } else {
      posters.forEach(loadPoster);
    }
    window.addEventListener('pagehide', () => listIo?.disconnect(), { once: true });
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !player) {
        e.preventDefault();
        e.stopPropagation();
        opts.onBack();
      }
    });
    window.setTimeout(() => {
      (root.querySelector('.proj-play') as HTMLButtonElement | null)?.focus({ preventScroll: true });
    }, 0);
  };

  const play = (def: CinematicDef): void => {
    host.innerHTML = '';
    const start = Math.min(projectionPosition(def.id), Math.max(0, def.scenes.length - 1));
    player = new ProjectionPlayer(def, start, () => {
      player = null;
      showList();
    });
    host.appendChild(player.root);
  };

  showList();
}
