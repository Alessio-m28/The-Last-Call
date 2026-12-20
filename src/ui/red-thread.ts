/**
 * v5.8 — LE FIL ROUGE (interface accessible, chargée à la demande).
 * Le joueur relie deux indices. Hypothèse juste : une piste s'ouvre.
 * Hypothèse fausse : 15 secondes réelles perdues (verrou + compte à rebours).
 * Clavier, tactile et lecteur d'écran : boutons natifs, aria-pressed, aria-live.
 */
import '../v5_8_redthread.css';
import { announce } from '../core/a11y';
import { Audio } from '../core/audio';
import { getLocale, t, translateText } from '../core/i18n';
import { h } from '../core/util';
import {
  attemptRedThread,
  cooldownRemaining,
  loadRedThread,
  RED_THREAD_CLUE_IDS,
  RED_THREAD_COOLDOWN_MS,
  redThreadStats,
  type RedThreadAttempt,
  type RedThreadState,
} from '../core/red-thread';
import {
  RED_THREAD_FALSE_COUNT,
  RED_THREAD_HYPOTHESES,
  RED_THREAD_COUNT,
  type RedThreadHypothesis,
  type RedThreadText,
} from '../data/red-thread';
import { CLUES } from '../data/clues';

export interface RedThreadUiOptions {
  /** Indices connus du joueur (Dossier + carrière + stockage). */
  owned: Iterable<string>;
  /** Notifié quand une piste s'ouvre (pour rafraîchir le parent). */
  onSolved?: (id: string) => void;
}

function pick(value: RedThreadText): string {
  return getLocale() === 'en' ? value.en : value.fr;
}

function clueTitle(id: string): string {
  const def = CLUES[id];
  if (!def) return id;
  return translateText(def.title);
}

function pairLabel(hyp: RedThreadHypothesis): string {
  return `${clueTitle(hyp.a)} + ${clueTitle(hyp.b)}`;
}

export function renderRedThread(container: HTMLElement, opts: RedThreadUiOptions): void {
  const owned = new Set<string>(opts.owned);
  let state: RedThreadState = loadRedThread();
  let selected: string[] = [];
  let feedbackKind: '' | 'info' | 'ok' | 'bad' | 'cooldown' = '';
  let feedbackText = '';
  let cooldownTick: ReturnType<typeof setInterval> | null = null;

  const root = h('div', { class: 'redthread', 'data-redthread': '1' });
  container.appendChild(root);

  const statsEl = h('div', { class: 'redthread__stats mono', 'data-rt-stats': '1', role: 'status', 'aria-live': 'polite' });
  const intro = h('div', { class: 'redthread__intro' }, [
    h('strong', { text: t('LE FIL ROUGE — RELIEZ DEUX INDICES', 'THE RED THREAD — LINK TWO CLUES') }),
    h('p', {
      text: t(
        `Choisissez deux indices déjà découverts, puis reliez-les. Une hypothèse juste ouvre une piste ; une fausse coûte ${RED_THREAD_COOLDOWN_MS / 1000} secondes réelles avant de pouvoir retenter. ${RED_THREAD_COUNT} hypothèses existent, dont ${RED_THREAD_FALSE_COUNT} fausses.`,
        `Pick two clues you have already found, then link them. A true hypothesis opens a lead; a false one costs ${RED_THREAD_COOLDOWN_MS / 1000} real seconds before you can try again. There are ${RED_THREAD_COUNT} hypotheses, ${RED_THREAD_FALSE_COUNT} of them false.`,
      ),
    }),
    statsEl,
  ]);

  const clueButtons = new Map<string, HTMLButtonElement>();
  const clueGrid = h('div', {
    class: 'redthread-clues',
    role: 'group',
    'aria-label': t('Indices à relier', 'Clues to link'),
  });
  for (const id of RED_THREAD_CLUE_IDS) {
    const has = owned.has(id);
    const title = has ? clueTitle(id) : t('Indice non découvert', 'Undiscovered clue');
    const btn = h('button', {
      class: 'redthread-clue',
      type: 'button',
      'data-rt-clue': id,
      'aria-pressed': 'false',
      ...(has ? { 'aria-label': t(`Indice : ${title}`, `Clue: ${title}`) } : { 'data-rt-missing': '1', disabled: 'disabled', 'aria-disabled': 'true' }),
      text: has ? title : `??? — ${title}`,
    }) as HTMLButtonElement;
    if (has) {
      btn.addEventListener('click', () => toggleClue(id));
      clueButtons.set(id, btn);
    }
    clueGrid.appendChild(btn);
  }

  const selectionEl = h('p', { class: 'redthread__selection', 'data-rt-selection': '1' });
  const linkBtn = h('button', {
    class: 'redthread-link',
    type: 'button',
    'data-rt-link': '1',
    disabled: 'disabled',
    text: t('Relier ces deux indices', 'Link these two clues'),
  }) as HTMLButtonElement;
  linkBtn.addEventListener('click', () => submit());
  const resetBtn = h('button', {
    class: 'redthread-reset',
    type: 'button',
    'data-rt-reset': '1',
    disabled: 'disabled',
    text: t('Effacer la sélection', 'Clear selection'),
  }) as HTMLButtonElement;
  resetBtn.addEventListener('click', () => {
    selected = [];
    feedbackKind = '';
    feedbackText = '';
    sync();
  });

  const feedbackEl = h('div', {
    class: 'redthread-feedback',
    'data-rt-feedback': '1',
    role: 'status',
    'aria-live': 'polite',
  });
  const cooldownEl = h('div', { class: 'redthread-cooldown mono', 'data-rt-cooldown': '1', hidden: 'hidden', 'aria-live': 'off' });

  const pickPanel = h('section', { class: 'redthread__panel', 'aria-label': t('Relier deux indices', 'Link two clues') }, [
    h('h3', { text: t('1. Choisissez deux indices', '1. Pick two clues') }),
    clueGrid,
    selectionEl,
    h('div', { class: 'redthread__actions' }, [linkBtn, resetBtn]),
    feedbackEl,
    cooldownEl,
  ]);

  const resultsEl = h('div', { class: 'redthread-results', 'data-rt-results': '1' });
  const resultsPanel = h('section', { class: 'redthread__panel', 'aria-label': t('Hypothèses vérifiées', 'Tested hypotheses') }, [
    h('h3', { text: t('2. Hypothèses vérifiées', '2. Tested hypotheses') }),
    resultsEl,
  ]);

  root.appendChild(intro);
  root.appendChild(pickPanel);
  root.appendChild(resultsPanel);

  function remaining(): number {
    return cooldownRemaining(state, Date.now());
  }

  function announceFeedback(text: string, kind: '' | 'info' | 'ok' | 'bad' | 'cooldown', urgent = false): void {
    feedbackKind = kind;
    feedbackText = text;
    announce(text, urgent);
  }

  function toggleClue(id: string): void {
    if (remaining() > 0) return;
    const idx = selected.indexOf(id);
    if (idx >= 0) selected.splice(idx, 1);
    else if (selected.length >= 2) {
      selected = [selected[1], id];
    } else selected.push(id);
    Audio.sfx('click');
    sync();
  }

  function submit(): void {
    if (selected.length !== 2 || remaining() > 0) return;
    const res: RedThreadAttempt = attemptRedThread(selected[0], selected[1]);
    state = loadRedThread();
    const hyp = res.hypothesis;
    const pair = hyp ? pairLabel(hyp) : '';
    if (res.outcome === 'unknown') {
      announceFeedback(t('Aucune hypothèse connue ne relie ces deux indices. Ils restent dans le carnet.', 'No known hypothesis links these two clues. They stay in the notebook.'), 'info');
      Audio.sfx('click');
    } else if (res.outcome === 'true' && hyp) {
      announceFeedback(t(`Piste ouverte : ${pick(hyp.title)}. ${pick(hyp.effect)}`, `Lead opened: ${pick(hyp.title)}. ${pick(hyp.effect)}`), 'ok');
      Audio.sfx('chime');
      opts.onSolved?.(hyp.id);
      selected = [];
    } else if (res.outcome === 'already' && hyp) {
      announceFeedback(t(`Hypothèse déjà reliée : ${pick(hyp.title)}.`, `Hypothesis already linked: ${pick(hyp.title)}.`), 'ok');
      selected = [];
    } else if (res.outcome === 'false' && hyp) {
      announceFeedback(t(`Hypothèse fausse : ${pick(hyp.title)}. Le fil se tend : ${RED_THREAD_COOLDOWN_MS / 1000} secondes perdues. ${pick(hyp.effect)}`, `False hypothesis: ${pick(hyp.title)}. The thread tightens: ${RED_THREAD_COOLDOWN_MS / 1000} seconds lost. ${pick(hyp.effect)}`), 'bad', true);
      Audio.sfx('error');
      selected = [];
    } else if (res.outcome === 'known-false' && hyp) {
      announceFeedback(t(`Fausse piste déjà repérée : ${pick(hyp.title)}. Aucun temps perdu cette fois.`, `False lead already spotted: ${pick(hyp.title)}. No time lost this time.`), 'bad');
      selected = [];
    } else if (res.outcome === 'cooldown') {
      announceFeedback(t('Le fil est encore tendu. Attendez la fin du compte à rebours.', 'The thread is still tight. Wait for the countdown to end.'), 'cooldown');
    }
    void pair;
    sync();
  }

  function renderResults(): void {
    resultsEl.innerHTML = '';
    const shown = RED_THREAD_HYPOTHESES.filter((hyp) => state.solved.includes(hyp.id) || state.falseIds.includes(hyp.id));
    if (!shown.length) {
      resultsEl.appendChild(h('p', { class: 'redthread-empty', text: t('Aucune hypothèse vérifiée pour l’instant. Le tableau attend vos deux premiers indices.', 'No hypothesis tested yet. The board is waiting for your first two clues.') }));
      return;
    }
    for (const hyp of shown) {
      const isTrue = state.solved.includes(hyp.id);
      const tag = isTrue
        ? t('PISTE OUVERTE', 'LEAD OPENED')
        : t(`FAUSSE PISTE — ${RED_THREAD_COOLDOWN_MS / 1000} S PERDUES`, `FALSE LEAD — ${RED_THREAD_COOLDOWN_MS / 1000} S LOST`);
      resultsEl.appendChild(
        h('article', {
          class: `redthread-result ${isTrue ? 'is-ok' : 'is-bad'}`,
          'data-rt-result': hyp.id,
          'data-rt-kind': isTrue ? 'true' : 'false',
          'aria-label': `${tag} — ${pick(hyp.title)}`,
        }, [
          h('div', { class: 'redthread-result__head' }, [
            h('span', { class: 'redthread-result__icon', 'aria-hidden': 'true', text: isTrue ? '✓' : '✗' }),
            h('h4', { class: 'redthread-result__title', text: pick(hyp.title) }),
            h('span', { class: `tag${isTrue ? '' : ' amber'}`, text: tag }),
          ]),
          h('p', { class: 'redthread-result__pair mono', text: pairLabel(hyp) }),
          h('p', { class: 'redthread-result__effect', text: pick(hyp.effect) }),
        ]),
      );
    }
  }

  function syncCooldown(): void {
    const rem = remaining();
    if (rem > 0) {
      const secs = Math.ceil(rem / 1000);
      cooldownEl.hidden = false;
      cooldownEl.textContent = t(`Fil en tension — ${secs} s avant de pouvoir relier à nouveau.`, `Thread tight — ${secs} s before you can link again.`);
      if (cooldownTick === null) {
        cooldownTick = setInterval(() => {
          if (!root.isConnected) {
            if (cooldownTick !== null) clearInterval(cooldownTick);
            cooldownTick = null;
            return;
          }
          state = loadRedThread();
          if (remaining() <= 0) {
            if (cooldownTick !== null) clearInterval(cooldownTick);
            cooldownTick = null;
            cooldownEl.hidden = true;
            cooldownEl.textContent = '';
            if (feedbackKind === 'bad' || feedbackKind === 'cooldown') {
              announceFeedback(t('Le fil se détend. Vous pouvez de nouveau relier deux indices.', 'The thread relaxes. You can link two clues again.'), 'info');
            }
            Audio.sfx('click');
          }
          sync();
        }, 250);
      }
    } else {
      cooldownEl.hidden = true;
      cooldownEl.textContent = '';
    }
  }

  function sync(): void {
    state = loadRedThread();
    const rem = remaining();
    const locked = rem > 0;
    const stats = redThreadStats(state);
    statsEl.innerHTML = '';
    statsEl.append(
      h('span', {}, [h('b', { text: `${stats.solved} / ${stats.total}` }), document.createTextNode(` ${t('pistes ouvertes', 'leads opened')}`)]),
      h('span', {}, [h('b', { text: `${state.falseIds.length} / ${RED_THREAD_FALSE_COUNT}` }), document.createTextNode(` ${t('fausses pistes repérées', 'false leads spotted')}`)]),
      h('span', {}, [h('b', { text: String(stats.falseAttempts) }), document.createTextNode(` ${t('erreurs (temps perdu)', 'mistakes (time lost)')}`)]),
    );
    for (const [id, btn] of clueButtons) {
      const on = selected.includes(id);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.disabled = locked;
    }
    if (selected.length === 0) selectionEl.textContent = t('Aucun indice sélectionné.', 'No clue selected.');
    else if (selected.length === 1) {
      selectionEl.innerHTML = '';
      selectionEl.append(document.createTextNode(`${t('Premier indice :', 'First clue:')} `), h('b', { text: clueTitle(selected[0]) }), document.createTextNode(` — ${t('choisissez-en un second.', 'pick a second one.')}`));
    } else {
      selectionEl.innerHTML = '';
      selectionEl.append(h('b', { text: clueTitle(selected[0]) }), document.createTextNode(' + '), h('b', { text: clueTitle(selected[1]) }));
    }
    linkBtn.disabled = locked || selected.length !== 2;
    resetBtn.disabled = selected.length === 0;
    feedbackEl.className = `redthread-feedback${feedbackKind ? ` is-${feedbackKind}` : ''}`;
    feedbackEl.textContent = feedbackText;
    syncCooldown();
    renderResults();
  }

  sync();
}
