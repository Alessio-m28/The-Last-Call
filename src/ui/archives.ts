/**
 * v5.7 — MODE ARCHIVES (interface, chargée à la demande).
 *
 * Réécoute de n'importe quel appel déjà entendu, avec sous-titres, annotation
 * de l'indice associé et saut direct vers le passage du Dossier. Accessible
 * depuis le menu principal. Clavier, doigt et lecteur d'écran.
 */
import '../v5_7_archives.css';
import { announce } from '../core/a11y';
import { Audio } from '../core/audio';
import { getLocale, t, translateText } from '../core/i18n';
import {
  archivesAchievements,
  heardCallIds,
  loadArchiveStore,
  recordArchiveOpened,
  saveArchiveNote,
  type ArchiveStore,
} from '../core/call-archives';
import { CALLS, CLUES, CODEX_CALLS, ensureAllCalls, ensureCoreData } from '../data/live';
import { NIGHT0_CALLS, NIGHT0_CLUES } from '../data/night0';
import { NIGHT8_CALLS, NIGHT8_CLUES } from '../data/night8';
import { h } from '../core/util';
import { button } from './common';

export interface ArchiveUiOptions {
  onBack: () => void;
  /** Ouvre le passage du Dossier correspondant (onglet + identifiant à focaliser). */
  onOpenDossier: (tab: 'clues' | 'calls', focusId?: string) => void;
  onAchievement?: (id: string) => void;
  initialCallId?: string;
}

interface ArchiveLine {
  who: string;
  text: string;
}

interface ArchiveCallView {
  id: string;
  night: number;
  title: string;
  from: string;
  number: string;
  lines: ArchiveLine[];
  clueId: string | null;
  clueTitle: string;
  clueText: string;
  dossierTab: 'clues' | 'calls';
  dossierFocus?: string;
}

function trText(value: string): string {
  return getLocale() === 'en' ? translateText(value) : value;
}

function buildViews(): ArchiveCallView[] {
  const views: ArchiveCallView[] = [];
  const en = getLocale() === 'en';
  const clueForCall = (call: (typeof CALLS)[string]): string | null => {
    for (const node of call.nodes) {
      if (node.effect?.clue) {
        const c = node.effect.clue;
        return Array.isArray(c) ? c[0] ?? null : c;
      }
      for (const choice of node.choices ?? []) {
        if (choice.effect?.clue) {
          const c = choice.effect.clue;
          return Array.isArray(c) ? c[0] ?? null : c;
        }
      }
    }
    return null;
  };
  for (const call of Object.values(CALLS)) {
    const lines: ArchiveLine[] = [];
    for (const node of call.nodes) {
      for (const line of node.lines) lines.push({ who: line.who === 'narrateur' ? '' : line.who, text: trText(line.text) });
    }
    const clueId = clueForCall(call);
    const clue = clueId ? CLUES[clueId] : undefined;
    const notable = CODEX_CALLS.some((c) => c.id === call.id);
    views.push({
      id: call.id,
      night: call.night,
      title: trText(call.label ?? call.from),
      from: trText(call.from),
      number: call.number,
      lines,
      clueId,
      clueTitle: clue ? trText(clue.title) : '',
      clueText: clue ? trText(clue.text) : '',
      dossierTab: clue ? 'clues' : 'calls',
      dossierFocus: clue && clueId ? clueId : notable ? call.id : undefined,
    });
  }
  const pick = (v: { fr: string; en: string }): string => (en ? v.en : v.fr);
  for (const call of NIGHT0_CALLS) {
    const clueId = call.clues[0] ?? null;
    const clue = clueId ? NIGHT0_CLUES[clueId] : undefined;
    views.push({
      id: call.id,
      night: 0,
      title: pick(call.label),
      from: pick(call.from),
      number: call.number,
      lines: call.nodes.flatMap((n) => n.lines.map((l) => ({ who: l.who, text: pick(l.text) }))),
      clueId,
      clueTitle: clue ? pick(clue.title) : '',
      clueText: clue ? pick(clue.text) : '',
      dossierTab: 'clues',
      dossierFocus: undefined,
    });
  }
  for (const call of NIGHT8_CALLS) {
    const clueId = call.clues[0] ?? null;
    const clue = clueId ? NIGHT8_CLUES[clueId] : undefined;
    views.push({
      id: call.id,
      night: 8,
      title: pick(call.label),
      from: pick(call.from),
      number: call.number,
      lines: call.nodes.flatMap((n) => n.lines.map((l) => ({ who: l.who, text: pick(l.text) }))),
      clueId,
      clueTitle: clue ? pick(clue.title) : '',
      clueText: clue ? pick(clue.text) : '',
      dossierTab: 'clues',
      dossierFocus: undefined,
    });
  }
  return views;
}

function nightLabel(night: number): string {
  if (night === 0) return t('NUIT 0', 'NIGHT 0');
  return t(`NUIT ${night}`, `NIGHT ${night}`);
}

function whoLabel(who: string, caller: string): string {
  if (!who) return '';
  if (who === 'vous') return t('VOUS', 'YOU');
  if (who === 'appelant') return caller.toUpperCase();
  const map: Record<string, [string, string]> = {
    voix: ['VOIX', 'VOICE'],
    standard: ['STANDARD', 'SWITCHBOARD'],
    enfant: ['L’ENFANT', 'THE CHILD'],
    narrateur: ['', ''],
    systeme: ['SYSTÈME', 'SYSTEM'],
  };
  const row = map[who];
  return row ? t(row[0], row[1]) : who.toUpperCase();
}

export async function renderArchives(host: HTMLElement, opts: ArchiveUiOptions): Promise<void> {
  await Promise.all([ensureCoreData(), ensureAllCalls()]);
  host.innerHTML = '';
  let store: ArchiveStore = loadArchiveStore();
  const heard = new Set(heardCallIds());
  const views = buildViews().filter((v) => heard.has(v.id));
  views.sort((a, b) => a.night - b.night || a.id.localeCompare(b.id));
  let playerKey: ((e: KeyboardEvent) => void) | null = null;

  const root = h('div', { class: 'screen archives-screen', 'data-archives-screen': '1', 'aria-label': t('Archives — appels déjà entendus', 'Archives — heard calls') });
  host.appendChild(root);
  const page = h('div', { class: 'page archives-page' });
  root.appendChild(
    h('div', { class: 'topbar' }, [
      h('div', { class: 'topbar__brand' }, [
        h('span', { class: 'topbar__title', text: 'THE LAST CALL' }),
        h('span', { class: 'topbar__sub', text: t('MODE ARCHIVES', 'ARCHIVE MODE') }),
      ]),
      button(t('Retour', 'Back'), 'ghost small', () => {
        cleanup();
        opts.onBack();
      }),
    ]),
  );
  root.appendChild(page);

  const cleanup = (): void => {
    if (playerKey) {
      document.removeEventListener('keydown', playerKey, true);
      playerKey = null;
    }
  };

  const announceStore = (): void => {
    announce(t(`Archives : ${views.length} appels entendus, ${Object.keys(store.notes).length} annotations.`, `Archives: ${views.length} heard calls, ${Object.keys(store.notes).length} annotations.`));
  };

  const openPlayer = (view: ArchiveCallView, trigger: HTMLElement | null): void => {
    cleanup();
    store = recordArchiveOpened(view.id);
    for (const id of archivesAchievements()) opts.onAchievement?.(id);
    Audio.sfx('open');
    let idx = 0;
    let playing = false;
    let timer = 0;
    const log = h('div', { class: 'archive-player__subs', role: 'log', 'aria-live': 'polite', 'aria-label': t('Sous-titres de l’appel', 'Call subtitles') });
    const counter = h('span', { class: 'mono small archive-player__count', text: `01 / ${String(view.lines.length).padStart(2, '0')}` });
    const playBtn = button(t('Lire ▶', 'Play ▶'), 'primary small archive-play', () => togglePlay());
    const prevBtn = button(t('◂ Précédent', '◂ Previous'), 'small archive-prev', () => go(idx - 1));
    const nextBtn = button(t('Suivant ▸', 'Next ▸'), 'small archive-next', () => go(idx + 1));
    const noteField = h('textarea', {
      class: 'archive-note__field',
      rows: '3',
      maxlength: '280',
      'aria-label': t('Annotation de l’indice associé', 'Annotation of the linked clue'),
      placeholder: t('Votre annotation sur l’indice associé à cet appel…', 'Your note on this call’s linked clue…'),
      'data-archive-note-field': view.id,
    }) as HTMLTextAreaElement;
    noteField.value = store.notes[view.id] ?? '';
    const noteStatus = h('span', { class: 'small dim archive-note__status', role: 'status', 'aria-live': 'polite', 'data-archive-note-status': '1' });
    const saveNoteBtn = button(t('Enregistrer l’annotation', 'Save annotation'), 'small archive-note-save', () => {
      store = saveArchiveNote(view.id, noteField.value);
      noteStatus.textContent = store.notes[view.id] ? t('Annotation enregistrée dans ce profil.', 'Annotation saved on this profile.') : t('Annotation effacée.', 'Annotation cleared.');
      for (const id of archivesAchievements()) opts.onAchievement?.(id);
      announce(noteStatus.textContent);
    });
    saveNoteBtn.dataset.archiveNoteSave = view.id;
    const dossierBtn = button(t('Ouvrir dans le Dossier', 'Open in the Dossier'), 'small archive-dossier', () => {
      stop();
      cleanup();
      opts.onOpenDossier(view.dossierTab, view.dossierFocus);
    });
    dossierBtn.dataset.archiveDossier = view.id;

    const paint = (): void => {
      log.innerHTML = '';
      view.lines.forEach((line, i) => {
        const who = whoLabel(line.who, view.from);
        log.appendChild(
          h('div', { class: `archive-sub${i === idx ? ' is-current' : i < idx ? ' is-past' : ''}`, 'data-archive-line': String(i) }, [
            who ? h('span', { class: 'archive-sub__who mono', text: who }) : null,
            h('p', { class: 'archive-sub__text', text: line.text }),
          ]),
        );
      });
      counter.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(view.lines.length).padStart(2, '0')}`;
      const current = log.querySelector('.is-current');
      current?.scrollIntoView({ block: 'nearest' });
      const line = view.lines[idx];
      if (line) announce(`${whoLabel(line.who, view.from) ? whoLabel(line.who, view.from) + ' : ' : ''}${line.text}`);
    };
    const stop = (): void => {
      playing = false;
      if (timer) window.clearInterval(timer);
      timer = 0;
      playBtn.textContent = t('Lire ▶', 'Play ▶');
      playBtn.setAttribute('aria-pressed', 'false');
      playBtn.classList.remove('is-playing');
    };
    const togglePlay = (): void => {
      if (playing) {
        stop();
        return;
      }
      playing = true;
      playBtn.textContent = t('Pause ❚❚', 'Pause ❚❚');
      playBtn.setAttribute('aria-pressed', 'true');
      playBtn.classList.add('is-playing');
      timer = window.setInterval(() => {
        if (idx + 1 >= view.lines.length) {
          stop();
          return;
        }
        idx += 1;
        paint();
      }, 2600);
    };
    const go = (next: number): void => {
      idx = Math.max(0, Math.min(view.lines.length - 1, next));
      paint();
    };

    const player = h('section', {
      class: 'archive-player',
      role: 'dialog',
      'aria-modal': 'false',
      'aria-label': `${t('Réécoute', 'Replay')} — ${view.title}`,
      'data-archive-player': view.id,
      tabindex: '-1',
    }, [
      h('div', { class: 'archive-player__head' }, [
        h('div', {}, [
          h('div', { class: 'archive-player__eyebrow mono', text: `${nightLabel(view.night)} · ${view.from} · ${view.number}` }),
          h('h3', { text: view.title }),
        ]),
        button(t('Fermer ✕', 'Close ✕'), 'ghost small archive-close', () => closePlayer(trigger)),
      ]),
      h('div', { class: 'archive-player__controls' }, [
        prevBtn,
        playBtn,
        nextBtn,
        counter,
      ]),
      log,
      h('div', { class: 'archive-clue', 'data-archive-clue': view.clueId ?? '' }, [
        h('div', { class: 'archive-clue__label mono', text: t('INDICE ASSOCIÉ', 'LINKED CLUE') }),
        view.clueTitle ? h('b', { class: 'archive-clue__title', text: view.clueTitle }) : h('span', { class: 'small dim', text: t('Cet appel ne délivre aucun indice.', 'This call gives no clue.') }),
        view.clueText ? h('p', { class: 'archive-clue__text small dim', text: view.clueText }) : null,
      ]),
      h('div', { class: 'archive-note' }, [
        h('label', { class: 'archive-note__label mono', for: `archive-note-${view.id}`, text: t('ANNOTATION DE L’INDICE', 'CLUE ANNOTATION') }),
        noteField,
        h('div', { class: 'archive-note__row' }, [saveNoteBtn, noteStatus]),
      ]),
      h('div', { class: 'archive-player__foot' }, [
        dossierBtn,
        button(t('Retour aux archives', 'Back to archives'), 'ghost small archive-back', () => closePlayer(trigger)),
      ]),
    ]);
    noteField.id = `archive-note-${view.id}`;
    playerKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closePlayer(trigger);
      } else if ((e.key === ' ' || e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !(e.target instanceof HTMLTextAreaElement) && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        if (e.key === 'ArrowRight') go(idx + 1);
        else if (e.key === 'ArrowLeft') go(idx - 1);
        else togglePlay();
      }
    };
    document.addEventListener('keydown', playerKey, true);
    page.querySelector('.archive-player')?.remove();
    page.querySelector('.archives-grid')?.classList.add('is-hidden');
    page.appendChild(player);
    paint();
    announce(`${t('Réécoute', 'Replay')} : ${view.title}. ${view.lines.length} ${t('lignes.', 'lines.')}`);
    window.setTimeout(() => player.focus({ preventScroll: true }), 0);

    function closePlayer(focusBack: HTMLElement | null): void {
      stop();
      cleanup();
      player.remove();
      page.querySelector('.archives-grid')?.classList.remove('is-hidden');
      renderList(true);
      if (focusBack) {
        const fresh = page.querySelector<HTMLElement>(`[data-archive-open="${view.id}"]`);
        (fresh ?? focusBack).focus({ preventScroll: true });
      }
    }
  };

  const renderHeader = (): HTMLElement => {
    const noteCount = Object.values(store.notes).filter((v) => v.trim()).length;
    return h('div', { class: 'page__head archives-head' }, [
      h('h2', { text: t('Archives — les appels déjà entendus', 'Archives — the calls you have heard') }),
      h('p', {
        text: t(
          'Réécoutez n’importe quel appel déjà entendu, avec sous-titres, pause, annotation de l’indice associé et saut direct vers le passage du Dossier. Les archives sont conservées dans ce profil et ne modifient aucune sauvegarde.',
          'Replay any call you have already heard, with subtitles, pause, annotation of the linked clue and a direct jump to the Dossier passage. Archives are kept on this profile and do not change any save.',
        ),
      }),
      h('div', { class: 'archives-stats', role: 'status', 'aria-live': 'polite' }, [
        h('span', { class: 'board-chip', 'data-archives-heard': '1' }, [h('small', { text: t('Appels entendus', 'Heard calls') }), h('b', { text: String(views.length) })]),
        h('span', { class: 'board-chip', 'data-archives-notes': '1' }, [h('small', { text: t('Annotations', 'Annotations') }), h('b', { text: `${noteCount} / ${views.length}` })]),
      ]),
    ]);
  };

  const renderList = (keepPlayer = false): void => {
    if (!keepPlayer) cleanup();
    store = loadArchiveStore();
    page.innerHTML = '';
    page.appendChild(renderHeader());
    if (!views.length) {
      page.appendChild(
        h('div', { class: 'notice archives-empty', 'data-archives-empty': '1' }, [
          h('strong', { text: t('Aucun appel entendu pour l’instant. ', 'No heard call yet. ') }),
          h('span', { text: t('Jouez une nuit ou la nuit 8 : chaque appel classé apparaît ici, prêt à être réécouté et annoté.', 'Play a night or Night 8: every filed call appears here, ready to replay and annotate.') }),
        ]),
      );
      announceStore();
      return;
    }
    const grid = h('div', { class: 'archives-grid', role: 'list' });
    let lastNight: number | null = null;
    for (const view of views) {
      if (view.night !== lastNight) {
        lastNight = view.night;
        grid.appendChild(h('h3', { class: 'archives-group mono', text: nightLabel(view.night) }));
      }
      const hasNote = !!store.notes[view.id];
      const card = h('article', {
        class: `archive-card${hasNote ? ' has-note' : ''}`,
        role: 'listitem',
        'data-archive-call': view.id,
        'data-archive-night': String(view.night),
      }, [
        h('div', { class: 'archive-card__head' }, [
          h('span', { class: 'tag amber mono', text: nightLabel(view.night) }),
          hasNote ? h('span', { class: 'tag', text: t('ANNOTÉ', 'ANNOTATED') }) : null,
          h('span', { class: 'mono small dim', text: `${view.lines.length} ${t('lignes', 'lines')}` }),
        ]),
        h('h4', { class: 'archive-card__title', text: view.title }),
        h('div', { class: 'archive-card__from small dim', text: `${view.from} · ${view.number}` }),
        view.clueTitle
          ? h('div', { class: 'archive-card__clue small' }, [h('b', { text: `${t('Indice', 'Clue')} : ` }), h('span', { text: view.clueTitle })])
          : null,
        hasNote ? h('p', { class: 'archive-card__note small', text: `« ${store.notes[view.id]} »` }) : null,
      ]);
      const openBtn = button(t('Réécouter', 'Replay'), 'small primary archive-open', () => openPlayer(view, openBtn));
      openBtn.setAttribute('data-archive-open', view.id);
      openBtn.setAttribute('aria-label', `${t('Réécouter', 'Replay')} ${view.title} — ${view.lines.length} ${t('lignes', 'lines')}`);
      const dossierBtn = button(t('Dossier', 'Dossier'), 'small archive-jump', () => {
        cleanup();
        opts.onOpenDossier(view.dossierTab, view.dossierFocus);
      });
      dossierBtn.setAttribute('data-archive-jump', view.id);
      card.appendChild(h('div', { class: 'archive-card__actions' }, [openBtn, dossierBtn]));
      grid.appendChild(card);
    }
    page.appendChild(grid);
    announceStore();
  };

  renderList();
  if (opts.initialCallId) {
    const view = views.find((v) => v.id === opts.initialCallId);
    if (view) {
      window.setTimeout(() => {
        const openBtn = page.querySelector<HTMLElement>(`[data-archive-open="${view.id}"]`);
        if (openBtn) openPlayer(view, openBtn);
      }, 30);
    }
  }
}
