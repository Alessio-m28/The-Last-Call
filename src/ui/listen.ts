/**
 * v5.5 — Mode écoute : relire les bandes des archives avec sous-titres,
 * pause et vitesse, en français et en anglais.
 */
import { Audio } from '../core/audio';
import { t, tr } from '../core/i18n';
import type { RecordingDef } from '../core/types';
import { RECORDINGS } from '../data/live';
import { button, h } from './common';

export interface ListenOptions {
  initialId?: string;
  onBack?: () => void;
}

export interface ListenView {
  root: HTMLElement;
  destroy: () => void;
}

const SPEEDS = [0.75, 1, 1.25, 1.5] as const;

export function renderListen(opts: ListenOptions = {}): ListenView {
  const recs = Object.values(RECORDINGS).sort((a, b) => a.night - b.night || (a.date < b.date ? -1 : 1));
  let selectedId = opts.initialId && RECORDINGS[opts.initialId] ? opts.initialId : recs[0]?.id ?? '';
  let playing = false;
  let ended = false;
  let index = 0;
  let speed: number = 1;
  let timer: number | null = null;

  const root = h('div', { class: 'screen listen-screen', 'data-listen-screen': '1' });
  const top = h('div', { class: 'topbar' }, [
    h('div', { class: 'topbar__brand' }, [
      h('span', { class: 'topbar__title', text: t('MODE ÉCOUTE', 'LISTEN MODE') }),
      h('span', { class: 'topbar__sub', text: 'THE LAST CALL' }),
    ]),
    button(t('Retour', 'Back'), 'ghost small listen-back', () => { destroy(); opts.onBack?.(); }),
  ]);
  root.appendChild(top);
  const page = h('div', { class: 'page listen-page' });
  page.appendChild(
    h('div', { class: 'page__head' }, [
      h('h2', { text: t('Les bandes des archives', 'Tapes from the archives') }),
      h('p', {
        text: t(
          'Relisez les bandes magnétiques du centre avec leurs sous-titres. Mettez en pause, changez la vitesse et choisissez une réplique pour y revenir.',
          'Replay the centre’s magnetic tapes with subtitles. Pause, change the speed and choose a line to jump back to it.',
        ),
      }),
    ]),
  );
  const layout = h('div', { class: 'listen-layout' });
  const list = h('div', { class: 'listen-tapes', role: 'list', 'aria-label': t('Bandes disponibles', 'Available tapes') });
  const player = h('section', { class: 'listen-player', 'aria-label': t('Lecteur de bande', 'Tape player') });
  layout.appendChild(list);
  layout.appendChild(player);
  page.appendChild(layout);
  root.appendChild(page);

  let barFill = h('i', {});
  let timeEl = h('span', { class: 'time', text: '00:00' });
  let toggleBtn: HTMLButtonElement;
  let subtitleEl: HTMLElement;
  let progressEl: HTMLElement;
  let stateEl: HTMLElement;
  let linesWrap: HTMLElement;
  let speedWrap: HTMLElement;
  let currentDef: RecordingDef | null = null;
  let rows: HTMLElement[] = [];

  const clearTimer = (): void => {
    if (timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
  };

  const updateControls = (): void => {
    if (!toggleBtn) return;
    const label = toggleBtn.querySelector('span');
    if (label) label.textContent = playing ? t('Pause', 'Pause') : ended || index > 0 ? t('Reprendre', 'Resume') : t('Lecture', 'Play');
    toggleBtn.setAttribute('aria-label', playing ? t('Mettre la bande en pause', 'Pause the tape') : t('Lire la bande', 'Play the tape'));
    toggleBtn.setAttribute('data-listen-state', playing ? 'playing' : ended ? 'ended' : 'paused');
    toggleBtn.dataset.playing = playing ? '1' : '0';
    if (stateEl) stateEl.textContent = playing ? t('LECTURE', 'PLAYING') : ended ? t('FIN DE BANDE', 'END OF TAPE') : t('EN PAUSE', 'PAUSED');
    if (speedWrap) {
      for (const b of Array.from(speedWrap.querySelectorAll<HTMLButtonElement>('[data-listen-speed]'))) {
        b.classList.toggle('on', Number(b.dataset.listenSpeed) === speed);
        b.setAttribute('aria-pressed', Number(b.dataset.listenSpeed) === speed ? 'true' : 'false');
      }
    }
  };

  const showLine = (i: number, blip = false): void => {
    if (!currentDef) return;
    const line = currentDef.lines[i];
    rows.forEach((row, k) => row.classList.toggle('on', k === i));
    const pct = currentDef.lines.length ? ((i + 1) / currentDef.lines.length) * 100 : 0;
    if (barFill) barFill.style.width = `${pct}%`;
    if (progressEl) progressEl.setAttribute('aria-valuenow', String(Math.round(pct)));
    if (timeEl) timeEl.textContent = line?.t ?? '';
    if (subtitleEl) {
      const kids = line
        ? [h('span', { class: 'listen-subtitle__who', text: tr(line.who) }), h('span', { class: 'listen-subtitle__text', text: tr(line.text) })]
        : [h('span', { class: 'listen-subtitle__text', text: t('Fin de la bande.', 'End of the tape.') })];
      subtitleEl.replaceChildren(...kids);
      subtitleEl.setAttribute('data-subtitle', line ? tr(line.text) : '');
    }
    if (blip && line) Audio.blip(line.who === 'vous' ? 'vous' : 'appelant');
    const row = rows[i];
    if (row && typeof row.scrollIntoView === 'function') {
      try { row.scrollIntoView({ block: 'nearest' }); } catch { /* ignore */ }
    }
  };

  const startTimer = (): void => {
    clearTimer();
    if (!currentDef) return;
    const ms = Math.round(2100 / speed);
    timer = window.setInterval(() => {
      if (!currentDef) return;
      if (index + 1 >= currentDef.lines.length) {
        clearTimer();
        playing = false;
        ended = true;
        index = currentDef.lines.length - 1;
        if (barFill) barFill.style.width = '100%';
        if (progressEl) progressEl.setAttribute('aria-valuenow', '100');
        updateControls();
        if (subtitleEl) {
          subtitleEl.replaceChildren(h('span', { class: 'listen-subtitle__text', text: t('Fin de la bande.', 'End of the tape.') }));
          subtitleEl.setAttribute('data-subtitle', t('Fin de la bande.', 'End of the tape.'));
        }
        return;
      }
      index += 1;
      showLine(index, true);
    }, ms);
  };

  const togglePlay = (): void => {
    if (!currentDef) return;
    if (playing) {
      playing = false;
      clearTimer();
      updateControls();
      return;
    }
    if (ended) {
      ended = false;
      index = 0;
      rows.forEach((r) => r.classList.remove('on'));
    }
    playing = true;
    if (index === 0 && !rows[0]?.classList.contains('on')) showLine(0, true);
    else showLine(index, false);
    startTimer();
    updateControls();
  };

  const jumpTo = (i: number): void => {
    if (!currentDef) return;
    index = Math.max(0, Math.min(i, currentDef.lines.length - 1));
    ended = false;
    showLine(index, false);
    if (playing) startTimer();
    updateControls();
  };

  const renderTape = (): void => {
    clearTimer();
    while (list.firstChild) list.removeChild(list.firstChild);
    playing = false;
    ended = false;
    index = 0;
    currentDef = RECORDINGS[selectedId] ?? null;
    rows = [];
    for (const r of recs) {
      const row = button(tr(r.title), `listen-tape${r.id === selectedId ? ' on' : ''}`, () => {
        selectedId = r.id;
        renderTape();
      });
      row.dataset.listenTape = r.id;
      row.setAttribute('role', 'listitem');
      row.title = `${tr(r.date)} · ${r.time} · ${r.duration}`;
      list.appendChild(row);
      if (r.id === selectedId) row.setAttribute('aria-current', 'true');
      else row.removeAttribute('aria-current');
    }
    player.replaceChildren();
    if (!currentDef) {
      player.appendChild(h('p', { class: 'listen-empty', text: t('Aucune bande disponible.', 'No tape available.') }));
      return;
    }
    const def = currentDef;
    player.appendChild(
      h('div', { class: 'listen-head' }, [
        h('div', { class: 'mono small dim', text: `${tr(def.date)} • ${def.time} • ${tr(def.source)} • ${def.duration}` }),
        h('h3', { text: tr(def.title) }),
        def.note ? h('p', { class: 'small dim', text: tr(def.note) }) : null,
      ]),
    );
    stateEl = h('span', { class: 'listen-state mono small', 'data-listen-state-label': '1', text: t('EN PAUSE', 'PAUSED') });
    subtitleEl = h('div', { class: 'listen-subtitle', 'data-listen-subtitle': '1', role: 'status', 'aria-live': 'polite' }, [
      h('span', { class: 'listen-subtitle__text', text: t('Choisissez Lecture pour commencer la bande.', 'Choose Play to start the tape.') }),
    ]);
    progressEl = h('div', {
      class: 'listen-progress',
      role: 'progressbar',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      'aria-valuenow': '0',
      'aria-label': t('Progression de la bande', 'Tape progress'),
    }, [barFill = h('i', {})]);
    barFill = progressEl.querySelector('i') as HTMLElement;
    timeEl = h('span', { class: 'time', text: '00:00' });
    toggleBtn = button(t('Lecture', 'Play'), 'primary small listen-toggle', togglePlay);
    toggleBtn.dataset.listenToggle = '1';
    speedWrap = h('div', { class: 'listen-speed', role: 'group', 'aria-label': t('Vitesse de lecture', 'Playback speed') }, SPEEDS.map((sp) => {
      const b = button(`${sp}×`, `small listen-speed-btn${sp === speed ? ' on' : ''}`, () => {
        speed = sp;
        if (playing) startTimer();
        updateControls();
      });
      b.dataset.listenSpeed = String(sp);
      b.setAttribute('aria-pressed', sp === speed ? 'true' : 'false');
      return b;
    }));
    const controls = h('div', { class: 'listen-controls' }, [toggleBtn, speedWrap, stateEl]);
    player.appendChild(controls);
    player.appendChild(progressEl);
    player.appendChild(h('div', { class: 'listen-progress-foot' }, [timeEl, h('span', { class: 'mono small dim', text: t('Sous-titres synchronisés', 'Synced subtitles') })]));
    player.appendChild(subtitleEl);
    linesWrap = h('div', { class: 'listen-lines', role: 'list', 'aria-label': t('Transcription de la bande', 'Tape transcript') });
    def.lines.forEach((line, i) => {
      const row = h('button', { class: 'listen-line', type: 'button', 'data-listen-line': String(i) }, [
        h('span', { class: 't', text: line.t }),
        h('span', { class: 'listen-line__body' }, [h('span', { class: 'w', text: tr(line.who) }), h('span', { class: 'x', text: tr(line.text) })]),
      ]);
      row.addEventListener('click', () => jumpTo(i));
      linesWrap.appendChild(row);
      rows.push(row);
    });
    player.appendChild(linesWrap);
    updateControls();
  };

  const destroy = (): void => {
    clearTimer();
    root.remove();
  };
  // Premier rendu.
  renderTape();

  return { root, destroy };
}
