/**
 * v5.4 — TABLEAU D'ENQUÊTE (onglet du Dossier).
 * Fiches indices reliées par des fils, hypothèses à valider, fautes qui
 * coûtent un indice. Souris, doigt et clavier ; sauvegarde par profil.
 */
import { announce } from '../core/a11y';
import {
  BOARD_HYPOTHESES,
  availableClues,
  availableHypotheses,
  boardAchievementFlags,
  emptyBoard,
  linkClues,
  loadBoard,
  resetBoardProgress,
  saveBoard,
  validateHypothesis,
  type BoardActionResult,
  type BoardState,
} from '../core/board';
import { CLUES } from '../data/clues';
import { getLocale, t } from '../core/i18n';
import { h } from '../core/util';
import { button } from './common';

export interface BoardUiOptions {
  /** Indices possédés par le joueur (sauvegardes + carrière + appels manqués). */
  owned: string[];
  /** Appelé quand un succès v5.4 doit être débloqué (toast + stockage). */
  onAchievement?: (id: string) => void;
}

export function renderBoard(host: HTMLElement, opts: BoardUiOptions): void {
  host.innerHTML = '';
  host.classList.add('codex-grid--board');
  let board: BoardState = loadBoard();
  let selected: string | null = null;
  let statusText = '';
  let dragFrom: string | null = null;
  let dragGhost: { x: number; y: number } | null = null;
  let suppressClickUntil = 0;

  const root = h('div', { class: 'board-ui', 'data-board': '1' });
  const stats = h('div', { class: 'board-stats', role: 'status', 'aria-live': 'polite' });
  const canvas = h('div', { class: 'board-canvas', 'data-board-canvas': '1' });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'board-svg');
  svg.setAttribute('aria-hidden', 'true');
  const cards = h('div', { class: 'board-cards', role: 'group', 'aria-label': t('Fiches indices du tableau d’enquête', 'Investigation board clue cards') });
  const live = h('p', { class: 'board-live', role: 'status', 'aria-live': 'polite' });
  const hypWrap = h('div', { class: 'board-hypotheses' });
  const resetBar = h('div', { class: 'board-reset' });

  canvas.append(svg, cards);
  root.append(
    stats,
    h('p', {
      class: 'board-help small dim',
      text: t(
        'Choisissez une fiche puis une seconde fiche pour les relier : un fil juste se pose, une paire fausse brûle la seconde fiche (un indice perdu). Reliez les deux fiches d’une hypothèse avant de la valider.',
        'Pick one card then a second one to link them: a correct pair draws a thread, a wrong pair burns the second card (one clue lost). Link both cards of a hypothesis before validating it.',
      ),
    }),
    canvas,
    live,
    hypWrap,
    resetBar,
  );

  function clueMeta(id: string): { title: string; text: string } {
    const c = CLUES[id];
    if (!c) return { title: id, text: '' };
    return { title: c.title, text: c.text };
  }

  function announceStatus(msg: string): void {
    statusText = msg;
    live.textContent = msg;
    announce(msg);
  }

  function checkAchievements(): void {
    const flags = boardAchievementFlags(board);
    if (flags.link) opts.onAchievement?.('board_link');
    if (flags.hypothesis) opts.onAchievement?.('board_hypothesis');
    if (flags.stars) opts.onAchievement?.('board_stars');
  }

  function usable(): string[] {
    return availableClues(board, opts.owned);
  }

  function actionMessage(res: BoardActionResult, verb: 'link' | 'validate'): string {
    const hypTitle = res.hypothesis ? res.hypothesis.title : '';
    if (res.kind === 'link') {
      return t(`Fil posé : ${hypTitle}. L’hypothèse peut être validée.`, `Thread drawn: ${hypTitle}. The hypothesis can now be validated.`);
    }
    if (res.kind === 'exists') return t('Ces deux fiches sont déjà reliées.', 'These two cards are already linked.');
    if (res.kind === 'validated') {
      return t(`Hypothèse validée : ${hypTitle}. ${res.starGain ?? 1} étoile gagnée.`, `Hypothesis validated: ${hypTitle}. ${res.starGain ?? 1} star earned.`);
    }
    if (res.kind === 'already') return t('Cette hypothèse est déjà validée.', 'This hypothesis is already validated.');
    if (res.kind === 'mistake') {
      if (res.spent) {
        const meta = clueMeta(res.spent);
        return verb === 'validate'
          ? t(`Sans fil, l’hypothèse est une faute : la fiche « ${meta.title} » est brûlée. Un indice perdu.`, `Without a thread, the hypothesis is a mistake: the card “${meta.title}” is burned. One clue lost.`)
          : t(`Paire inconnue : la fiche « ${meta.title} » est brûlée. Un indice perdu.`, `Unknown pair: the card “${meta.title}” is burned. One clue lost.`);
      }
      return t('Hypothèse invalide : un indice est perdu.', 'Invalid hypothesis: one clue lost.');
    }
    return t('Action impossible : fiche manquante ou déjà brûlée.', 'Action not possible: missing or burned card.');
  }

  function drawThreads(): void {
    const cr = canvas.getBoundingClientRect();
    const w = Math.max(1, cr.width);
    const hh = Math.max(1, cr.height);
    svg.setAttribute('viewBox', `0 0 ${w} ${hh}`);
    svg.setAttribute('width', String(w));
    svg.setAttribute('height', String(hh));
    svg.innerHTML = '';
    const centerOf = (id: string): { x: number; y: number } | null => {
      const el = cards.querySelector<HTMLElement>(`[data-clue-id="${id}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left - cr.left + r.width / 2, y: r.top - cr.top + r.height / 2 };
    };
    board.links.forEach((key) => {
      const [a, b] = key.split('|');
      const pa = centerOf(a);
      const pb = centerOf(b);
      if (!pa || !pb) return;
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', String(pa.x));
      line.setAttribute('y1', String(pa.y));
      line.setAttribute('x2', String(pb.x));
      line.setAttribute('y2', String(pb.y));
      line.setAttribute('class', 'board-thread');
      line.setAttribute('data-thread', key);
      svg.appendChild(line);
    });
    if (dragFrom && dragGhost) {
      const pa = centerOf(dragFrom);
      if (pa) {
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', String(pa.x));
        line.setAttribute('y1', String(pa.y));
        line.setAttribute('x2', String(dragGhost.x));
        line.setAttribute('y2', String(dragGhost.y));
        line.setAttribute('class', 'board-thread board-thread--ghost');
        svg.appendChild(line);
      }
    }
  }

  function renderStats(): void {
    const ownedSet = new Set(opts.owned);
    const totalHyp = BOARD_HYPOTHESES.filter((hyp) => ownedSet.has(hyp.a) && ownedSet.has(hyp.b)).length;
    stats.innerHTML = '';
    stats.append(
      h('span', { class: 'board-chip', 'data-board-clues': '1' }, [h('small', { text: t('Fiches disponibles', 'Available cards') }), h('b', { text: `${usable().length} / ${opts.owned.length}` })]),
      h('span', { class: 'board-chip', 'data-board-stars': '1' }, [h('small', { text: t('Étoiles', 'Stars') }), h('b', { text: `★ ${board.stars}` })]),
      h('span', { class: 'board-chip', 'data-board-validated': '1' }, [h('small', { text: t('Hypothèses validées', 'Validated hypotheses') }), h('b', { text: `${board.validated.length} / ${totalHyp || BOARD_HYPOTHESES.length}` })]),
      h('span', { class: 'board-chip', 'data-board-mistakes': '1' }, [h('small', { text: t('Fautes', 'Mistakes') }), h('b', { text: String(board.mistakes) })]),
    );
    if (statusText) live.textContent = statusText;
  }

  function renderCards(): void {
    cards.innerHTML = '';
    const ids = usable();
    const ordered = [...ids].sort((a, b) => {
      const la = board.links.some((k) => k.split('|').includes(a)) ? 0 : 1;
      const lb = board.links.some((k) => k.split('|').includes(b)) ? 0 : 1;
      return la - lb;
    });
    if (!ordered.length) {
      cards.appendChild(
        h('p', {
          class: 'board-empty small dim',
          text: t(
            'Aucune fiche disponible. Trouvez des indices pendant les nuits ou écoutez les appels manqués pour remplir le tableau.',
            'No card available. Find clues during the nights or listen to the missed calls to fill the board.',
          ),
        }),
      );
      return;
    }
    ordered.forEach((id) => {
      const meta = clueMeta(id);
      const linked = board.links.some((k) => k.split('|').includes(id));
      const isSel = selected === id;
      const card = h(
        'button',
        {
          type: 'button',
          class: `board-card${isSel ? ' selected' : ''}${linked ? ' linked' : ''}`,
          'data-clue-id': id,
          'aria-pressed': isSel ? 'true' : 'false',
          'aria-label': `${meta.title}${isSel ? ` — ${t('sélectionnée', 'selected')}` : ''}`,
          draggable: 'false',
        },
        [
          h('span', { class: 'board-card__pin', 'aria-hidden': 'true', text: '●' }),
          h('span', { class: 'board-card__title', text: meta.title }),
          h('span', { class: 'board-card__text', text: meta.text.length > 120 ? `${meta.text.slice(0, 117)}…` : meta.text }),
        ],
      );
      card.addEventListener('click', () => {
        if (Date.now() < suppressClickUntil) return;
        handleCard(id);
      });
      card.addEventListener('pointerdown', (ev) => {
        if (ev.pointerType === 'mouse' && ev.button !== 0) return;
        dragFrom = id;
        const cr = canvas.getBoundingClientRect();
        dragGhost = { x: ev.clientX - cr.left, y: ev.clientY - cr.top };
      });
      cards.appendChild(card);
    });
  }

  function renderHypotheses(): void {
    hypWrap.innerHTML = '';
    hypWrap.appendChild(h('h3', { text: t('Hypothèses à valider', 'Hypotheses to validate') }));
    const ownedSet = new Set(opts.owned);
    const list = availableHypotheses(opts.owned).filter((hyp) => ownedSet.has(hyp.a) && ownedSet.has(hyp.b));
    if (!list.length) {
      hypWrap.appendChild(
        h('p', {
          class: 'small dim',
          text: t(
            'Aucune hypothèse complète pour l’instant : il faut posséder les deux fiches d’un recoupement.',
            'No complete hypothesis yet: you need both cards of a deduction.',
          ),
        }),
      );
      return;
    }
    list.forEach((hyp) => {
      const validated = board.validated.includes(hyp.id);
      const failed = board.failed.includes(hyp.id);
      const key = [hyp.a, hyp.b].sort().join('|');
      const linked = board.links.includes(key);
      const usableSet = new Set(usable());
      const canAct = usableSet.has(hyp.a) && usableSet.has(hyp.b);
      const btn = button(validated ? t('Validée', 'Validated') : t('Valider l’hypothèse', 'Validate hypothesis'), `small ${validated ? '' : 'primary'}`, () => {
        if (validated || !canAct) return;
        const res = validateHypothesis(board, hyp.id, opts.owned);
        saveBoard(board);
        statusText = actionMessage(res, 'validate');
        selected = null;
        checkAchievements();
        renderAll();
        announceStatus(statusText);
      });
      btn.setAttribute('data-validate-hypothesis', hyp.id);
      (btn as HTMLButtonElement).disabled = validated || !canAct;
      hypWrap.appendChild(
        h(
          'article',
          {
            class: `board-hypothesis${validated ? ' validated' : ''}${failed && !validated ? ' failed' : ''}${linked ? ' linked' : ''}`,
            'data-hypothesis-id': hyp.id,
            'data-validated': validated ? '1' : '0',
            'data-linked': linked ? '1' : '0',
          },
          [
            h('div', { class: 'board-hypothesis__head' }, [
              h('b', { text: hyp.title }),
              validated
                ? h('span', { class: 'tag amber', text: `★ ${t('VALIDÉE', 'VALIDATED')}` })
                : failed
                  ? h('span', { class: 'tag', text: t('FAUTE', 'MISTAKE') })
                  : h('span', { class: 'tag', text: linked ? t('FIL POSÉ', 'THREAD DRAWN') : t('À RELIER', 'TO LINK') }),
            ]),
            h('p', { class: 'small', text: hyp.text }),
            h('div', { class: 'board-hypothesis__clues small dim', text: `${clueMeta(hyp.a).title}  ↔  ${clueMeta(hyp.b).title}` }),
            h('div', { class: 'board-hypothesis__row' }, [btn]),
          ],
        ),
      );
    });
  }

  function renderReset(): void {
    resetBar.innerHTML = '';
    const hasProgress = board.links.length > 0 || board.spent.length > 0 || board.failed.length > 0;
    const resetBtn = button(t('Réinitialiser les fils et les fiches brûlées', 'Reset threads and burned cards'), 'ghost small', () => {
      if (!hasProgress) return;
      board = resetBoardProgress(board);
      saveBoard(board);
      selected = null;
      renderAll();
      announceStatus(t('Tableau réinitialisé : les étoiles et les hypothèses validées sont conservées.', 'Board reset: stars and validated hypotheses are kept.'));
    });
    resetBtn.setAttribute('data-board-reset', '1');
    (resetBtn as HTMLButtonElement).disabled = !hasProgress;
    resetBar.append(resetBtn, h('span', { class: 'small dim', text: t('Les étoiles et hypothèses validées restent acquises.', 'Stars and validated hypotheses stay earned.') }));
  }

  function renderAll(): void {
    renderStats();
    renderCards();
    renderHypotheses();
    renderReset();
    requestAnimationFrame(() => drawThreads());
  }

  function handleCard(id: string): void {
    if (!usable().includes(id)) return;
    if (!selected) {
      selected = id;
      renderAll();
      announceStatus(`${clueMeta(id).title} — ${t('fiche sélectionnée. Choisissez une seconde fiche.', 'card selected. Pick a second card.')}`);
      return;
    }
    if (selected === id) {
      selected = null;
      renderAll();
      announceStatus(t('Sélection annulée.', 'Selection cleared.'));
      return;
    }
    const a = selected;
    const res = linkClues(board, a, id, opts.owned);
    saveBoard(board);
    selected = null;
    statusText = actionMessage(res, 'link');
    checkAchievements();
    renderAll();
    announceStatus(statusText);
  }

  // Drag au doigt / à la souris : pointerdown sur une fiche, pointerup sur une autre.
  const cardAt = (x: number, y: number): string | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('.board-card');
    return el?.dataset.clueId ?? null;
  };
  canvas.addEventListener('pointermove', (ev) => {
    if (!dragFrom) return;
    const cr = canvas.getBoundingClientRect();
    dragGhost = { x: ev.clientX - cr.left, y: ev.clientY - cr.top };
    drawThreads();
  });
  const endDrag = (ev: PointerEvent) => {
    if (!dragFrom) return;
    const from = dragFrom;
    dragFrom = null;
    dragGhost = null;
    const target = cardAt(ev.clientX, ev.clientY);
    if (target && target !== from) {
      suppressClickUntil = Date.now() + 450;
      if (!selected) selected = from;
      if (selected === from) handleCard(target);
    } else {
      drawThreads();
    }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', () => {
    dragFrom = null;
    dragGhost = null;
    drawThreads();
  });

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => drawThreads()) : null;
  ro?.observe(canvas);
  window.addEventListener('resize', drawThreads, { passive: true });

  host.appendChild(root);
  renderAll();
  void getLocale();
  void emptyBoard;
}
