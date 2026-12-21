/**
 * v6.4 — PLATEAU D'ENQUÊTE refondu.
 *
 * Tableau de liège zoomable et déplaçable, fiches positionnables (disposition
 * sauvegardée par profil dans tlc.plateau.v1), fils visibles entre indices,
 * regroupement par thème, fiabilité affichée sans spoiler et mode Doute
 * (déduction fragile -> piste perdue -> correction possible).
 * Souris, doigt, tactile et clavier ; sauvegarde par profil.
 */
import '../v6_4_plateau.css';
import { announce } from '../core/a11y';
import {
  BOARD_HYPOTHESES,
  availableClues,
  availableHypotheses,
  boardAchievementFlags,
  correctDoubtfulHypothesis,
  loadBoard,
  resetBoardProgress,
  saveBoard,
  validateHypothesis,
  linkClues,
  pairKey,
  type BoardActionResult,
  type BoardState,
} from '../core/board';
import { CLUES } from '../data/clues';
import { getLocale, t } from '../core/i18n';
import { h } from '../core/util';
import { button } from './common';
import {
  PLATEAU_CARD_H,
  PLATEAU_CARD_W,
  PLATEAU_COL_W,
  PLATEAU_THEMES,
  PLATEAU_THEME_LABELS,
  PLATEAU_ZOOM_MAX,
  PLATEAU_ZOOM_MIN,
  cardPosition,
  clueTheme,
  defaultCardPosition,
  groupCluesByTheme,
  loadPlateauState,
  markPlateauDoubtCorrected,
  normalizePlateauState,
  recordPlateau,
  resetPlateauLayout,
  setCardPosition,
  setPlateauTheme,
  setPlateauViewport,
  type PlateauState,
  type PlateauThemeFilter,
  type PlateauThemeId,
} from '../core/plateau';
import { clueReliability, deductionReliability, deductionUsesFalseClue, doubtConsequence, reliabilityLabel } from '../core/doubt';

export interface BoardUiOptions {
  /** Indices possédés par le joueur (sauvegardes + carrière + appels manqués). */
  owned: string[];
  /** Appelé quand un succès doit être débloqué (toast + stockage). */
  onAchievement?: (id: string) => void;
}

export function renderBoard(host: HTMLElement, opts: BoardUiOptions): void {
  host.innerHTML = '';
  host.classList.add('codex-grid--board');
  let board: BoardState = loadBoard();
  let plateau: PlateauState = loadPlateauState();
  let selected: string | null = null;
  let statusText = '';
  let dragFrom: string | null = null;
  let dragGhost: { x: number; y: number } | null = null;
  let suppressClickUntil = 0;

  // Pointeurs : déplacement de fiche (poignée), déplacement du liège (fond), pincement tactile.
  let cardMove: { id: string; startX: number; startY: number; originX: number; originY: number; moved: boolean } | null = null;
  let panDrag: { pointerId: number; startX: number; startY: number; originPanX: number; originPanY: number } | null = null;
  const pointers = new Map<number, { x: number; y: number }>();
  let pinch: { dist: number; zoom: number } | null = null;

  const root = h('div', { class: 'board-ui', 'data-board': '1' });
  const stats = h('div', { class: 'board-stats', role: 'status', 'aria-live': 'polite' });
  const toolbar = h('div', { class: 'board-toolbar', role: 'toolbar', 'aria-label': t('Zoom, thèmes et disposition du plateau', 'Board zoom, themes and layout') });
  const themeBar = h('div', { class: 'board-themes', role: 'group', 'aria-label': t('Regroupement par thème', 'Group by theme') });
  const canvas = h('div', { class: 'board-canvas', 'data-board-canvas': '1', tabindex: '0', role: 'region', 'aria-label': t('Tableau de liège : flèches pour déplacer la vue, plus et moins pour zoomer', 'Cork board: arrows to pan, plus and minus to zoom') });
  const cork = h('div', { class: 'board-cork', 'data-board-cork': '1' });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'board-svg');
  svg.setAttribute('aria-hidden', 'true');
  const groupLayer = h('div', { class: 'board-groups', 'aria-hidden': 'true' });
  const cards = h('div', { class: 'board-cards', role: 'group', 'aria-label': t('Fiches indices du tableau d’enquête', 'Investigation board clue cards') });
  const live = h('p', { class: 'board-live', role: 'status', 'aria-live': 'polite' });
  const hypWrap = h('div', { class: 'board-hypotheses' });
  const resetBar = h('div', { class: 'board-reset' });

  cork.append(groupLayer, svg, cards);
  canvas.append(cork);
  root.append(
    stats,
    h('p', {
      class: 'board-help small dim',
      text: t(
        'Choisissez une fiche puis une seconde fiche pour les relier : un fil juste se pose, une paire inconnue brûle la seconde fiche. Glissez le fond pour déplacer le liège, la poignée d’une fiche pour la déplacer, Ctrl + molette ou les boutons pour zoomer. La fiabilité (faible, moyen, solide) est affichée sans révéler les indices faux.',
        'Pick one card then a second one to link them: a correct pair draws a thread, an unknown pair burns the second card. Drag the background to pan the cork, a card handle to move it, Ctrl + wheel or the buttons to zoom. Reliability (weak, medium, solid) is shown without revealing false clues.',
      ),
    }),
    toolbar,
    themeBar,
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

  function grantPlateauAchievements(persist = true): void {
    const ids = recordPlateau(plateau, { save: persist });
    for (const id of ids) opts.onAchievement?.(id);
  }

  function checkAchievements(): void {
    const flags = boardAchievementFlags(board);
    if (flags.link) opts.onAchievement?.('board_link');
    if (flags.hypothesis) opts.onAchievement?.('board_hypothesis');
    if (flags.stars) opts.onAchievement?.('board_stars');
    grantPlateauAchievements();
  }

  function usable(): string[] {
    return availableClues(board, opts.owned);
  }

  function themeIndex(theme: PlateauThemeId): number {
    return PLATEAU_THEMES.indexOf(theme);
  }

  function orderedIds(): string[] {
    const ids = usable();
    const groups = groupCluesByTheme(ids);
    const linkedFirst = (list: string[]): string[] =>
      [...list].sort((a, b) => {
        const la = board.links.some((k) => k.split('|').includes(a)) ? 0 : 1;
        const lb = board.links.some((k) => k.split('|').includes(b)) ? 0 : 1;
        return la - lb;
      });
    const out: string[] = [];
    for (const theme of PLATEAU_THEMES) {
      if (plateau.theme !== 'all' && plateau.theme !== theme) continue;
      out.push(...linkedFirst(groups[theme]));
    }
    return out;
  }

  function positionsFor(ids: string[]): Map<string, { x: number; y: number }> {
    const groups = groupCluesByTheme(ids);
    const out = new Map<string, { x: number; y: number }>();
    for (const theme of PLATEAU_THEMES) {
      const list = groups[theme];
      list.forEach((id, i) => {
        const fallback = defaultCardPosition(id, i, themeIndex(theme));
        out.set(id, cardPosition(plateau, id, fallback));
      });
    }
    // Les positions sauvegardées peuvent concerner une fiche masquée par le filtre : on garde leur géométrie.
    for (const id of ids) {
      if (!out.has(id)) {
        const fallback = defaultCardPosition(id, 0, 0);
        out.set(id, cardPosition(plateau, id, fallback));
      }
    }
    return out;
  }

  function surfaceSize(ids: string[]): { w: number; h: number } {
    let maxX = 900;
    let maxY = 430;
    const pos = positionsFor(ids);
    for (const p of pos.values()) {
      maxX = Math.max(maxX, p.x + PLATEAU_CARD_W + 36);
      maxY = Math.max(maxY, p.y + PLATEAU_CARD_H + 36);
    }
    return { w: Math.ceil(maxX), h: Math.ceil(maxY) };
  }

  function actionMessage(res: BoardActionResult, verb: 'link' | 'validate'): string {
    const hypTitle = res.hypothesis ? res.hypothesis.title : '';
    if (res.kind === 'link') {
      const fragile = res.hypothesis && deductionUsesFalseClue(res.hypothesis.a, res.hypothesis.b);
      return fragile
        ? t(`Fil fragile posé : ${hypTitle}. La fiabilité des fiches est faible : vérifiez avant de valider.`, `Fragile thread drawn: ${hypTitle}. Card reliability is weak: check before validating.`)
        : t(`Fil posé : ${hypTitle}. L’hypothèse peut être validée.`, `Thread drawn: ${hypTitle}. The hypothesis can now be validated.`);
    }
    if (res.kind === 'exists') return t('Ces deux fiches sont déjà reliées.', 'These two cards are already linked.');
    if (res.kind === 'validated') {
      return t(`Hypothèse validée : ${hypTitle}. ${res.starGain ?? 1} étoile gagnée.`, `Hypothesis validated: ${hypTitle}. ${res.starGain ?? 1} star earned.`);
    }
    if (res.kind === 'corrected') {
      return t(`Déduction corrigée : ${hypTitle}. Le fil est réparé, ${res.starGain ?? 1} étoile gagnée.`, `Deduction corrected: ${hypTitle}. The thread is repaired, ${res.starGain ?? 1} star earned.`);
    }
    if (res.kind === 'doubt') {
      return t(
        `Déduction fragile : ${hypTitle}. Un indice faux soutenait la piste ; elle se perd et le dialogue change. Revenez sur la déduction pour corriger le fil.`,
        `Fragile deduction: ${hypTitle}. A false clue held the lead; it is lost and the dialogue changes. Step back on the deduction to repair the thread.`,
      );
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

  function applyTransform(): void {
    cork.style.transform = `translate(${plateau.panX}px, ${plateau.panY}px) scale(${plateau.zoom})`;
    canvas.setAttribute('data-zoom', String(plateau.zoom));
    const zin = toolbar.querySelector<HTMLButtonElement>('[data-board-zoom-in]');
    const zout = toolbar.querySelector<HTMLButtonElement>('[data-board-zoom-out]');
    if (zin) zin.disabled = plateau.zoom >= PLATEAU_ZOOM_MAX;
    if (zout) zout.disabled = plateau.zoom <= PLATEAU_ZOOM_MIN;
    const zv = toolbar.querySelector<HTMLElement>('[data-board-zoom-value]');
    if (zv) zv.textContent = `${Math.round(plateau.zoom * 100)} %`;
  }

  function clientToCork(clientX: number, clientY: number): { x: number; y: number } {
    const cr = canvas.getBoundingClientRect();
    return {
      x: (clientX - cr.left - plateau.panX) / plateau.zoom,
      y: (clientY - cr.top - plateau.panY) / plateau.zoom,
    };
  }

  function drawThreads(): void {
    const ids = orderedIds();
    const { w, h: hh } = surfaceSize(ids);
    cork.style.width = `${w}px`;
    cork.style.height = `${hh}px`;
    svg.setAttribute('viewBox', `0 0 ${w} ${hh}`);
    svg.setAttribute('width', String(w));
    svg.setAttribute('height', String(hh));
    svg.innerHTML = '';
    const pos = positionsFor(ids);
    const centerOf = (id: string): { x: number; y: number } | null => {
      const p = pos.get(id);
      if (!p) return null;
      return { x: p.x + PLATEAU_CARD_W / 2, y: p.y + PLATEAU_CARD_H / 2 };
    };
    board.links.forEach((key) => {
      const [a, b] = key.split('|');
      const pa = centerOf(a);
      const pb = centerOf(b);
      if (!pa || !pb) return;
      const hyp = BOARD_HYPOTHESES.find((x) => pairKey(x.a, x.b) === key);
      const fragile = !!hyp && deductionUsesFalseClue(hyp.a, hyp.b);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', String(pa.x));
      line.setAttribute('y1', String(pa.y));
      line.setAttribute('x2', String(pb.x));
      line.setAttribute('y2', String(pb.y));
      line.setAttribute('class', `board-thread${fragile ? ' board-thread--doute' : ''}`);
      line.setAttribute('data-thread', key);
      if (fragile) line.setAttribute('data-thread-doute', '1');
      svg.appendChild(line);
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('cx', String(pa.x));
      dot.setAttribute('cy', String(pa.y));
      dot.setAttribute('r', '4');
      dot.setAttribute('class', 'board-thread-pin');
      svg.appendChild(dot);
    });
    if (dragFrom && dragGhost) {
      const pa = centerOf(dragFrom);
      if (pa) {
        const gl = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        gl.setAttribute('x1', String(pa.x));
        gl.setAttribute('y1', String(pa.y));
        gl.setAttribute('x2', String(dragGhost.x));
        gl.setAttribute('y2', String(dragGhost.y));
        gl.setAttribute('class', 'board-thread board-thread--ghost');
        svg.appendChild(gl);
      }
    }
  }

  function renderToolbar(): void {
    toolbar.innerHTML = '';
    const zoomOut = button('−', 'ghost small board-zoom-btn', () => changeZoom(-0.15));
    zoomOut.setAttribute('data-board-zoom-out', '1');
    zoomOut.setAttribute('aria-label', t('Zoom arrière', 'Zoom out'));
    const zoomValue = h('span', { class: 'board-zoom-value mono', 'data-board-zoom-value': '1', text: `${Math.round(plateau.zoom * 100)} %` });
    const zoomIn = button('+', 'ghost small board-zoom-btn', () => changeZoom(0.15));
    zoomIn.setAttribute('data-board-zoom-in', '1');
    zoomIn.setAttribute('aria-label', t('Zoom avant', 'Zoom in'));
    const resetView = button(t('Recentrer', 'Recenter'), 'ghost small', () => {
      plateau = setPlateauViewport(plateau, 1, 0, 0);
      grantPlateauAchievements();
      renderAll();
      announceStatus(t('Vue recentrée à 100 %.', 'View recentered at 100%.'));
    });
    resetView.setAttribute('data-board-recenter', '1');
    const resetAll = button(t('Réinitialiser la disposition', 'Reset layout'), 'ghost small', () => {
      plateau = resetPlateauLayout(plateau);
      grantPlateauAchievements();
      renderAll();
      announceStatus(t('Disposition du plateau réinitialisée : fiches, zoom et thème par défaut.', 'Board layout reset: default cards, zoom and theme.'));
    });
    resetAll.setAttribute('data-board-layout-reset', '1');
    toolbar.append(
      h('div', { class: 'board-zoom', role: 'group', 'aria-label': t('Zoom du plateau', 'Board zoom') }, [zoomOut, zoomValue, zoomIn]),
      h('div', { class: 'board-toolbar__actions' }, [resetView, resetAll]),
    );
  }

  function renderThemes(): void {
    themeBar.innerHTML = '';
    const themeButton = (theme: PlateauThemeFilter, label: string): HTMLElement => {
      const b = h('button', {
        type: 'button',
        class: `board-theme-chip${plateau.theme === theme ? ' on' : ''}`,
        'data-board-theme': theme,
        'aria-pressed': plateau.theme === theme ? 'true' : 'false',
        text: label,
      });
      b.addEventListener('click', () => {
        plateau = setPlateauTheme(plateau, theme);
        grantPlateauAchievements();
        renderAll();
        announceStatus(`${t('Regroupement par thème :', 'Grouped by theme:')} ${label}`);
      });
      return b;
    };
    themeBar.append(
      h('span', { class: 'board-theme-label mono', text: t('THÈMES', 'THEMES') }),
      themeButton('all', t(PLATEAU_THEME_LABELS.all.fr, PLATEAU_THEME_LABELS.all.en)),
      ...PLATEAU_THEMES.map((id) => themeButton(id, t(PLATEAU_THEME_LABELS[id].fr, PLATEAU_THEME_LABELS[id].en))),
    );
  }

  function renderStats(): void {
    const ownedSet = new Set(opts.owned);
    const totalHyp = BOARD_HYPOTHESES.filter((hyp) => ownedSet.has(hyp.a) && ownedSet.has(hyp.b)).length;
    const falseCount = BOARD_HYPOTHESES.filter((hyp) => ownedSet.has(hyp.a) && ownedSet.has(hyp.b) && deductionUsesFalseClue(hyp.a, hyp.b)).length;
    stats.innerHTML = '';
    stats.append(
      h('span', { class: 'board-chip', 'data-board-clues': '1' }, [h('small', { text: t('Fiches disponibles', 'Available cards') }), h('b', { text: `${usable().length} / ${opts.owned.length}` })]),
      h('span', { class: 'board-chip', 'data-board-stars': '1' }, [h('small', { text: t('Étoiles', 'Stars') }), h('b', { text: `★ ${board.stars}` })]),
      h('span', { class: 'board-chip', 'data-board-validated': '1' }, [h('small', { text: t('Hypothèses validées', 'Validated hypotheses') }), h('b', { text: `${board.validated.length} / ${totalHyp || BOARD_HYPOTHESES.length}` })]),
      h('span', { class: 'board-chip', 'data-board-mistakes': '1' }, [h('small', { text: t('Fautes', 'Mistakes') }), h('b', { text: String(board.mistakes) })]),
      h('span', { class: 'board-chip', 'data-board-doubted': '1' }, [h('small', { text: t('Doutes à corriger', 'Doubts to repair') }), h('b', { text: String(board.doubted.length) })]),
      h('span', { class: 'board-chip', 'data-board-theme-count': '1' }, [h('small', { text: t('Pistes fragiles', 'Fragile leads') }), h('b', { text: String(falseCount) })]),
    );
    if (statusText) live.textContent = statusText;
  }

  function renderCards(): void {
    cards.innerHTML = '';
    groupLayer.innerHTML = '';
    const ids = orderedIds();
    if (!ids.length) {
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
    const pos = positionsFor(ids);
    const groups = groupCluesByTheme(ids);
    // Titres de colonnes par thème (regroupement visible sur le liège).
    for (const theme of PLATEAU_THEMES) {
      if (!groups[theme].length) continue;
      const label = h('div', {
        class: 'board-group-title mono',
        'data-board-group': theme,
        style: `left:${24 + themeIndex(theme) * PLATEAU_COL_W}px;top:16px;width:${PLATEAU_CARD_W}px`,
        text: t(PLATEAU_THEME_LABELS[theme].fr, PLATEAU_THEME_LABELS[theme].en).toUpperCase(),
      });
      groupLayer.appendChild(label);
    }
    ids.forEach((id) => {
      const meta = clueMeta(id);
      const linked = board.links.some((k) => k.split('|').includes(id));
      const isSel = selected === id;
      const p = pos.get(id) ?? defaultCardPosition(id, 0, 0);
      const level = clueReliability(id);
      const rel = reliabilityLabel(level);
      const theme = clueTheme(id);
      const themeLabel = t(PLATEAU_THEME_LABELS[theme].fr, PLATEAU_THEME_LABELS[theme].en);
      const card = h(
        'div',
        {
          class: `board-card${isSel ? ' selected' : ''}${linked ? ' linked' : ''} board-card--${level}${board.corrected.some((hId) => BOARD_HYPOTHESES.find((x) => x.id === hId)?.a === id || BOARD_HYPOTHESES.find((x) => x.id === hId)?.b === id) ? ' corrected' : ''}`,
          'data-clue-id': id,
          'data-reliability': level,
          'data-card-theme': theme,
          'data-x': String(p.x),
          'data-y': String(p.y),
          style: `left:${p.x}px;top:${p.y}px;width:${PLATEAU_CARD_W}px;height:${PLATEAU_CARD_H}px`,
          draggable: 'false',
        },
        [
          h('button', {
            type: 'button',
            class: 'board-card__grip',
            'data-card-grip': id,
            'aria-label': t(`Déplacer la fiche ${meta.title} (Ctrl + flèches au clavier)`, `Move card ${meta.title} (Ctrl + arrows on keyboard)`),
            title: t('Glisser pour déplacer la fiche', 'Drag to move the card'),
            text: '⋮⋮',
            tabindex: '-1',
          }),
          h('button', {
            type: 'button',
            class: 'board-card__main',
            'aria-pressed': isSel ? 'true' : 'false',
            'aria-label': `${meta.title} — ${t('fiabilité', 'reliability')} ${t(rel.fr, rel.en)} — ${themeLabel}${isSel ? ` — ${t('sélectionnée', 'selected')}` : ''}`,
          }, [
            h('span', { class: 'board-card__pin', 'aria-hidden': 'true', text: '●' }),
            h('span', { class: 'board-card__title', text: meta.title }),
            h('span', { class: 'board-card__text', text: meta.text.length > 96 ? `${meta.text.slice(0, 93)}…` : meta.text }),
            h('span', { class: 'board-card__meta' }, [
              h('span', { class: `board-card__rel board-card__rel--${level}`, 'data-card-reliability': level, text: t(rel.fr, rel.en).toUpperCase() }),
              h('span', { class: 'board-card__theme', text: themeLabel }),
            ]),
          ]),
        ],
      );
      const main = card.querySelector<HTMLButtonElement>('.board-card__main');
      main?.addEventListener('click', () => {
        if (Date.now() < suppressClickUntil) return;
        handleCard(id);
      });
      main?.addEventListener('pointerdown', (ev) => {
        if (ev.pointerType === 'mouse' && ev.button !== 0) return;
        dragFrom = id;
        const p0 = clientToCork(ev.clientX, ev.clientY);
        dragGhost = { x: p0.x, y: p0.y };
      });
      const grip = card.querySelector<HTMLElement>('.board-card__grip');
      grip?.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const origin = pos.get(id) ?? defaultCardPosition(id, 0, 0);
        cardMove = { id, startX: ev.clientX, startY: ev.clientY, originX: origin.x, originY: origin.y, moved: false };
        (ev.currentTarget as HTMLElement).setPointerCapture?.(ev.pointerId);
      });
      card.addEventListener('keydown', (ev) => {
        if (!(ev.ctrlKey || ev.metaKey)) return;
        const step = ev.shiftKey ? 48 : 20;
        let dx = 0;
        let dy = 0;
        if (ev.key === 'ArrowLeft') dx = -step;
        else if (ev.key === 'ArrowRight') dx = step;
        else if (ev.key === 'ArrowUp') dy = -step;
        else if (ev.key === 'ArrowDown') dy = step;
        else return;
        ev.preventDefault();
        const cur = positionsFor(usable()).get(id) ?? defaultCardPosition(id, 0, 0);
        plateau = setCardPosition(plateau, id, cur.x + dx, cur.y + dy);
        grantPlateauAchievements();
        renderAll();
        const el = cards.querySelector<HTMLElement>(`[data-clue-id="${id}"] .board-card__main`);
        el?.focus({ preventScroll: true });
        announceStatus(`${meta.title} ${t('déplacée en', 'moved to')} ${Math.round(cur.x + dx)}, ${Math.round(cur.y + dy)}. ${t('Position enregistrée.', 'Position saved.')}`);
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
      const doubted = board.doubted.includes(hyp.id) && !validated;
      const corrected = board.corrected.includes(hyp.id);
      const key = [hyp.a, hyp.b].sort().join('|');
      const linked = board.links.includes(key);
      const usableSet = new Set(usable());
      const canAct = usableSet.has(hyp.a) && usableSet.has(hyp.b);
      const relLevel = deductionReliability(hyp.a, hyp.b);
      const rel = reliabilityLabel(relLevel);
      const narrative = doubted ? doubtConsequence(hyp.a, hyp.b) : null;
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
      const correctBtn = button(t('Corriger la déduction', 'Repair deduction'), 'small primary', () => {
        const res = correctDoubtfulHypothesis(board, hyp.id, opts.owned);
        if (!res.ok) return;
        saveBoard(board);
        plateau = markPlateauDoubtCorrected(plateau);
        grantPlateauAchievements();
        checkAchievements();
        selected = null;
        statusText = actionMessage(res, 'validate');
        renderAll();
        announceStatus(statusText);
      });
      correctBtn.setAttribute('data-correct-hypothesis', hyp.id);
      hypWrap.appendChild(
        h(
          'article',
          {
            class: `board-hypothesis${validated ? ' validated' : ''}${failed && !validated ? ' failed' : ''}${linked ? ' linked' : ''}${doubted ? ' doubted' : ''}${corrected ? ' corrected' : ''}`,
            'data-hypothesis-id': hyp.id,
            'data-validated': validated ? '1' : '0',
            'data-linked': linked ? '1' : '0',
            'data-doubted': doubted ? '1' : '0',
            'data-corrected': corrected ? '1' : '0',
            'data-hypothesis-reliability': relLevel,
          },
          [
            h('div', { class: 'board-hypothesis__head' }, [
              h('b', { text: hyp.title }),
              validated
                ? h('span', { class: 'tag amber', text: `★ ${t('VALIDÉE', 'VALIDATED')}` })
                : doubted
                  ? h('span', { class: 'tag tag--doute', text: t('PISTE PERDUE', 'LEAD LOST') })
                  : failed
                    ? h('span', { class: 'tag', text: t('FAUTE', 'MISTAKE') })
                    : h('span', { class: 'tag', text: linked ? t('FIL POSÉ', 'THREAD DRAWN') : t('À RELIER', 'TO LINK') }),
              h('span', { class: `board-hypothesis__rel board-hypothesis__rel--${relLevel}`, 'data-hypothesis-reliability-label': relLevel, text: `${t('FIABILITÉ', 'RELIABILITY')} ${t(rel.fr, rel.en).toUpperCase()}` }),
            ]),
            h('p', { class: 'small', text: hyp.text }),
            h('div', { class: 'board-hypothesis__clues small dim', text: `${clueMeta(hyp.a).title}  ↔  ${clueMeta(hyp.b).title}` }),
            narrative
              ? h('div', { class: 'board-doubt-narrative', 'data-doubt-narrative': hyp.id, role: 'note' }, [
                  h('strong', { text: t('CONSÉQUENCE — DIALOGUE MODIFIÉ', 'CONSEQUENCE — DIALOGUE CHANGED') }),
                  h('p', { text: t(narrative.fr, narrative.en) }),
                ])
              : null,
            h('div', { class: 'board-hypothesis__row' }, [btn, ...(doubted ? [correctBtn] : [])]),
          ],
        ),
      );
    });
  }

  function renderReset(): void {
    resetBar.innerHTML = '';
    const hasProgress = board.links.length > 0 || board.spent.length > 0 || board.failed.length > 0 || board.doubted.length > 0;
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
    resetBar.append(
      resetBtn,
      h('span', {
        class: 'small dim',
        text: t(
          'Disposition, zoom et thème sont enregistrés par profil dans tlc.plateau.v1. Les étoiles et hypothèses validées restent acquises.',
          'Layout, zoom and theme are saved per profile in tlc.plateau.v1. Stars and validated hypotheses stay earned.',
        ),
      }),
    );
  }

  function renderAll(): void {
    renderStats();
    renderToolbar();
    renderThemes();
    renderCards();
    renderHypotheses();
    renderReset();
    applyTransform();
    drawThreads();
  }

  function changeZoom(delta: number): void {
    plateau = setPlateauViewport(plateau, plateau.zoom + delta, plateau.panX, plateau.panY);
    grantPlateauAchievements();
    renderAll();
    announceStatus(`${t('Zoom', 'Zoom')} ${Math.round(plateau.zoom * 100)} %. ${t('Vue enregistrée.', 'View saved.')}`);
  }

  function panBy(dx: number, dy: number): void {
    plateau = setPlateauViewport(plateau, plateau.zoom, plateau.panX + dx, plateau.panY + dy);
    grantPlateauAchievements();
    applyTransform();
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

  // Liaison par glisser-déposer (souris/doigt) depuis le corps d'une fiche vers une autre.
  const cardAt = (x: number, y: number): string | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('.board-card');
    return el?.dataset.clueId ?? null;
  };
  canvas.addEventListener('pointermove', (ev) => {
    if (pointers.has(ev.pointerId)) pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (cardMove) {
      const dx = ev.clientX - cardMove.startX;
      const dy = ev.clientY - cardMove.startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) cardMove.moved = true;
      if (cardMove.moved) {
        const nx = cardMove.originX + dx / plateau.zoom;
        const ny = cardMove.originY + dy / plateau.zoom;
        plateau = setCardPosition(plateau, cardMove.id, nx, ny);
        const el = cards.querySelector<HTMLElement>(`[data-clue-id="${cardMove.id}"]`);
        if (el) {
          el.style.left = `${plateau.positions[cardMove.id].x}px`;
          el.style.top = `${plateau.positions[cardMove.id].y}px`;
          el.dataset.x = String(plateau.positions[cardMove.id].x);
          el.dataset.y = String(plateau.positions[cardMove.id].y);
        }
        drawThreads();
      }
      return;
    }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (!pinch) pinch = { dist: Math.max(1, dist), zoom: plateau.zoom };
      else {
        const next = Math.max(PLATEAU_ZOOM_MIN, Math.min(PLATEAU_ZOOM_MAX, pinch.zoom * (dist / pinch.dist)));
        plateau = setPlateauViewport(plateau, next, plateau.panX, plateau.panY);
        applyTransform();
      }
      return;
    }
    if (panDrag && panDrag.pointerId === ev.pointerId) {
      plateau = setPlateauViewport(plateau, plateau.zoom, panDrag.originPanX + (ev.clientX - panDrag.startX), panDrag.originPanY + (ev.clientY - panDrag.startY));
      applyTransform();
      return;
    }
    if (dragFrom) {
      const p = clientToCork(ev.clientX, ev.clientY);
      dragGhost = { x: p.x, y: p.y };
      drawThreads();
    }
  });
  const endPointer = (ev: PointerEvent): void => {
    pointers.delete(ev.pointerId);
    if (pointers.size < 2) pinch = null;
    if (cardMove) {
      const moved = cardMove.moved;
      const id = cardMove.id;
      cardMove = null;
      if (moved) {
        lastDragEndAt = Date.now();
        suppressClickUntil = Date.now() + 120;
        grantPlateauAchievements();
        renderAll();
        const el = cards.querySelector<HTMLElement>(`[data-clue-id="${id}"] .board-card__main`);
        el?.focus({ preventScroll: true });
        announceStatus(`${clueMeta(id).title} — ${t('position enregistrée sur le liège.', 'position saved on the cork board.')}`);
      }
      return;
    }
    if (panDrag && panDrag.pointerId === ev.pointerId) {
      const moved = Math.abs(ev.clientX - panDrag.startX) > 4 || Math.abs(ev.clientY - panDrag.startY) > 4;
      panDrag = null;
      if (moved) {
        lastDragEndAt = Date.now();
        grantPlateauAchievements();
        renderAll();
        announceStatus(t('Vue du plateau enregistrée.', 'Board view saved.'));
      }
      return;
    }
    if (!dragFrom) return;
    const from = dragFrom;
    dragFrom = null;
    dragGhost = null;
    const target = cardAt(ev.clientX, ev.clientY);
    if (target && target !== from && Date.now() >= lastDragEndAt) {
      suppressClickUntil = Date.now() + 450;
      if (!selected) selected = from;
      if (selected === from) handleCard(target);
    } else {
      drawThreads();
    }
  };
  let lastDragEndAt = 0;
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', (ev) => {
    pointers.delete(ev.pointerId);
    pinch = null;
    cardMove = null;
    panDrag = null;
    dragFrom = null;
    dragGhost = null;
    drawThreads();
  });
  canvas.addEventListener('pointerdown', (ev) => {
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const target = ev.target as HTMLElement | null;
    if (target?.closest('.board-card__grip')) return;
    if (target?.closest('.board-card__main')) return;
    if (target?.closest('.board-card')) return;
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    // Fond du liège : déplacement de la vue.
    panDrag = { pointerId: ev.pointerId, startX: ev.clientX, startY: ev.clientY, originPanX: plateau.panX, originPanY: plateau.panY };
    try {
      canvas.setPointerCapture?.(ev.pointerId);
    } catch {
      /* ignore */
    }
  });
  canvas.addEventListener('wheel', (ev) => {
    if (!(ev.ctrlKey || ev.metaKey)) return;
    ev.preventDefault();
    const delta = ev.deltaY < 0 ? 0.12 : -0.12;
    plateau = setPlateauViewport(plateau, plateau.zoom + delta, plateau.panX, plateau.panY);
    grantPlateauAchievements();
    renderAll();
    announceStatus(`${t('Zoom', 'Zoom')} ${Math.round(plateau.zoom * 100)} %.`);
  }, { passive: false });
  canvas.addEventListener('keydown', (ev) => {
    const target = ev.target as HTMLElement | null;
    if (target?.closest('.board-card__main')) return; // les flèches Ctrl sont gérées par la fiche
    if (ev.key === '+' || ev.key === '=') {
      ev.preventDefault();
      changeZoom(0.15);
    } else if (ev.key === '-' || ev.key === '_') {
      ev.preventDefault();
      changeZoom(-0.15);
    } else if (ev.key === '0') {
      ev.preventDefault();
      plateau = setPlateauViewport(plateau, 1, 0, 0);
      grantPlateauAchievements();
      renderAll();
      announceStatus(t('Vue recentrée à 100 %.', 'View recentered at 100%.'));
    } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight' || ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
      ev.preventDefault();
      const step = ev.shiftKey ? 120 : 48;
      if (ev.key === 'ArrowLeft') panBy(step, 0);
      else if (ev.key === 'ArrowRight') panBy(-step, 0);
      else if (ev.key === 'ArrowUp') panBy(0, step);
      else panBy(0, -step);
    }
  });

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => drawThreads()) : null;
  ro?.observe(canvas);
  window.addEventListener('resize', drawThreads, { passive: true });

  host.appendChild(root);
  plateau = normalizePlateauState(plateau);
  renderAll();
  void getLocale();
}
