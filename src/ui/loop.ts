/**
 * v5.5 — LA BOUCLE : écran du mode hors parcours (nuit sans fin générée,
 * mémoire qui se dégrade, score et classement local des 20 meilleures boucles).
 */
import { t, tr } from '../core/i18n';
import { getLocale } from '../core/i18n';
import { CALLS, CLUES } from '../data/live';
import {
  answerLoop,
  createLoopState,
  endLoop,
  loadLoopStore,
  nextLoopRound,
  recordLoopRun,
  type LoopEntry,
  type LoopRound,
  type LoopRunResult,
  type LoopState,
} from '../core/loop';
import { button, h } from './common';

export interface LoopOptions {
  onBack?: () => void;
  /** Graine fixe optionnelle (tests / URL `?loopSeed=`). */
  seed?: string;
}

export interface LoopView {
  root: HTMLElement;
  destroy: () => void;
}

function newSeed(): string {
  return `loop-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function dateLabel(at: number): string {
  try {
    return new Date(at).toLocaleDateString(getLocale() === 'en' ? 'en-GB' : 'fr-FR');
  } catch {
    return '—';
  }
}

function clueTitle(id: string): string {
  return tr(CLUES[id]?.title ?? id);
}

export function renderLoop(opts: LoopOptions = {}): LoopView {
  const root = h('div', { class: 'screen loop-screen', 'data-loop-screen': '1' });
  const top = h('div', { class: 'topbar' }, [
    h('div', { class: 'topbar__brand' }, [
      h('span', { class: 'topbar__title', text: t('LA BOUCLE', 'THE LOOP') }),
      h('span', { class: 'topbar__sub', text: 'THE LAST CALL' }),
    ]),
    button(t('Retour', 'Back'), 'ghost small loop-back', () => opts.onBack?.()),
  ]);
  root.appendChild(top);
  const page = h('div', { class: 'page loop-page' });
  root.appendChild(page);

  let state: LoopState | null = null;
  let round: LoopRound | null = null;
  let lastResult: LoopRunResult | null = null;
  let view: 'intro' | 'play' | 'end' = 'intro';
  let feedback = '';

  const start = (): void => {
    state = createLoopState(opts.seed || newSeed());
    round = nextLoopRound(state, CALLS, CLUES);
    lastResult = null;
    feedback = '';
    view = round ? 'play' : 'intro';
    render();
  };

  const finish = (reason: 'hangup' | 'memory'): void => {
    if (!state) return;
    if (!state.ended) endLoop(state, reason);
    else state.reason = reason;
    lastResult = recordLoopRun(state);
    round = null;
    view = 'end';
    render();
  };

  const choose = (clueId: string): void => {
    if (!state || !round) return;
    const res = answerLoop(state, round, clueId, CALLS, CLUES);
    if (!res.ok) {
      feedback = t('Mauvais indice : la mémoire lâche.', 'Wrong clue: memory gives way.');
      finish('memory');
      return;
    }
    feedback = res.forgotten > 0
      ? t(`Appel tenu. La mémoire efface ${res.forgotten} indice(s) ancien(s).`, `Call held. Memory erases ${res.forgotten} old clue(s).`)
      : t('Appel tenu. L’indice entre au carnet.', 'Call held. The clue enters the notebook.');
    round = res.round;
    if (!round) finish('hangup');
    else render();
  };

  const board = (entries: LoopEntry[], currentId?: string): HTMLElement => {
    if (!entries.length) {
      return h('p', { class: 'loop-board-empty dim', text: t('Aucune boucle enregistrée pour ce profil.', 'No loop recorded for this profile yet.') });
    }
    const list = h('ol', { class: 'loop-board', 'aria-label': t('Classement local des 20 meilleures boucles', 'Local top 20 loops') });
    entries.forEach((e, i) => {
      const li = h('li', {
        class: `loop-board__row${currentId && e.id === currentId ? ' on' : ''}`,
        'data-loop-rank': String(i + 1),
      }, [
        h('span', { class: 'loop-board__rank', text: `#${i + 1}` }),
        h('span', { class: 'loop-board__score mono', text: `${e.score}` }),
        h('span', { class: 'loop-board__meta', text: `${e.calls} ${t('appels', 'calls')} · ${e.clues} ${t('indices', 'clues')} · ${t('palier', 'tier')} ${e.tier}` }),
        h('span', { class: 'loop-board__date mono dim', text: dateLabel(e.at) }),
      ]);
      list.appendChild(li);
    });
    return list;
  };

  const renderIntro = (): void => {
    const store = loadLoopStore();
    page.replaceChildren(
      h('div', { class: 'page__head' }, [
        h('h2', { text: t('La Boucle — nuit sans fin', 'The Loop — endless night') }),
        h('p', {
          text: t(
            'Une nuit sans fin générée à partir des appels, indices et lieux déjà présents dans le jeu. La difficulté monte par palier et votre carnet perd des indices anciens quand la mémoire déborde. Aucune sauvegarde des nuits 1 à 7 n’est lue ni modifiée.',
            'An endless night generated from the calls, clues and places already in the game. Difficulty rises by tier and your notebook loses older clues when memory overflows. No save from nights 1 to 7 is read or modified.',
          ),
        }),
      ]),
      h('div', { class: 'loop-rules' }, [
        h('span', { class: 'loop-rule mono', text: t('10 PTS / APPEL TENU', '10 PTS / CALL HELD') }),
        h('span', { class: 'loop-rule mono', text: t('5 PTS / INDICE JUSTE', '5 PTS / CORRECT CLUE') }),
        h('span', { class: 'loop-rule mono', text: t('CARNET 5 → 1 INDICE', 'NOTEBOOK 5 → 1 CLUE') }),
        h('span', { class: 'loop-rule mono', text: t('20 MEILLEURES BOUCLES', 'TOP 20 LOOPS') }),
      ]),
      h('div', { class: 'loop-intro-actions' }, [
        button(t('Commencer la boucle', 'Start the loop'), 'primary loop-start', start),
      ]),
      h('section', { class: 'loop-board-wrap' }, [
        h('h3', { text: store.best > 0 ? `${t('Classement local — meilleur score', 'Local leaderboard — best score')} ${store.best}` : t('Classement local', 'Local leaderboard') }),
        board(store.leaderboard),
      ]),
    );
  };

  const renderPlay = (): void => {
    if (!state || !round) return;
    const store = loadLoopStore();
    const nb = state.notebook.length
      ? h('div', { class: 'loop-notebook__chips' }, state.notebook.map((id) =>
          h('span', { class: 'loop-chip', text: clueTitle(id) }),
        ))
      : h('p', { class: 'loop-notebook__empty dim', text: t('Carnet vide. Chaque indice juste y entre, puis s’efface quand la mémoire déborde.', 'Empty notebook. Each correct clue enters it, then fades when memory overflows.') });
    const choices = round.options.map((opt) => {
      const b = button(clueTitle(opt.id), 'loop-choice', () => choose(opt.id));
      b.dataset.loopChoice = opt.id;
      b.setAttribute('aria-label', `${t('Choisir l’indice', 'Choose clue')} : ${clueTitle(opt.id)}`);
      return b;
    });
    page.replaceChildren(
      h('div', { class: 'loop-hud' }, [
        h('span', { class: 'loop-stat' }, [h('b', { class: 'mono', text: `${state.score}` }), h('span', { text: t('SCORE', 'SCORE') })]),
        h('span', { class: 'loop-stat' }, [h('b', { class: 'mono', text: `${state.callsHeld}` }), h('span', { text: t('APPELS TENUS', 'CALLS HELD') })]),
        h('span', { class: 'loop-stat' }, [h('b', { class: 'mono', text: `${state.correctClues}` }), h('span', { text: t('INDICES JUSTES', 'CORRECT CLUES') })]),
        h('span', { class: 'loop-stat' }, [h('b', { class: 'mono', text: `${state.tier}` }), h('span', { text: t('PALIER', 'TIER') })]),
        h('span', { class: 'loop-stat' }, [h('b', { class: 'mono', text: `${state.notebook.length}/${state.capacity}` }), h('span', { text: t('CARNET', 'NOTEBOOK') })]),
        h('span', { class: 'loop-stat' }, [h('b', { class: 'mono', text: `${store.best}` }), h('span', { text: t('RECORD', 'BEST') })]),
      ]),
      h('section', { class: 'loop-call', 'data-loop-call': round.call.callId }, [
        h('div', { class: 'loop-call__head' }, [
          h('span', { class: 'mono small dim', text: `${t('APPEL', 'CALL')} ${state.callsHeld + 1} — ${t('PALIER', 'TIER')} ${state.tier}` }),
          round.call.variant > 0 ? h('span', { class: 'loop-repeat mono', text: t(`RAPPEL ${round.call.variant + 1} — DÉTAIL MODIFIÉ`, `RECALL ${round.call.variant + 1} — CHANGED DETAIL`) }) : null,
        ]),
        h('h3', { text: tr(round.call.title) }),
        h('div', { class: 'mono small loop-call__from', text: `${tr(round.call.from)} · ${round.call.detail}` }),
        h('div', { class: 'loop-call__lines' }, round.call.lines.map((line) => h('p', { text: tr(line) }))),
      ]),
      h('section', { class: 'loop-notebook' }, [
        h('h4', { text: `${t('Carnet de mémoire', 'Memory notebook')} — ${state.notebook.length}/${state.capacity}${state.forgotten ? ` · ${state.forgotten} ${t('effacé(s)', 'erased')}` : ''}` }),
        nb,
      ]),
      sortingNote(),
      h('div', { class: 'loop-choices', role: 'group', 'aria-label': t('Quel indice retenez-vous ?', 'Which clue do you remember?') }, choices),
      h('div', { class: 'loop-feedback mono small', 'data-loop-feedback': '1', 'aria-live': 'polite', text: feedback }),
      h('div', { class: 'loop-play-actions' }, [
        button(t('Raccrocher et enregistrer', 'Hang up and save'), 'ghost small loop-end', () => finish('hangup')),
      ]),
    );
  };

  const sortingNote = (): HTMLElement =>
    h('p', { class: 'loop-question', text: t('Quel indice retenez-vous de cet appel ?', 'Which clue do you remember from this call?') });

  const renderEnd = (): void => {
    if (!state || !lastResult) return;
    const r = lastResult;
    const reasonText = state.reason === 'memory'
      ? t('La mémoire a lâché : la boucle s’est refermée.', 'Memory gave way: the loop closed on itself.')
      : t('Vous avez raccroché : la boucle s’enregistre.', 'You hung up: the loop is recorded.');
    page.replaceChildren(
      h('div', { class: 'page__head' }, [
        h('h2', { text: t('Fin de boucle', 'Loop ended') }),
        h('p', { text: reasonText }),
      ]),
      h('section', { class: 'loop-summary' }, [
        h('div', { class: 'loop-summary__score' }, [
          h('span', { class: 'mono small dim', text: t('SCORE FINAL', 'FINAL SCORE') }),
          h('b', { class: 'mono', 'data-loop-final-score': '1', text: `${r.entry.score}` }),
        ]),
        h('div', { class: 'loop-summary__grid' }, [
          h('span', { text: `${t('Appels tenus', 'Calls held')} : ${r.entry.calls}` }),
          h('span', { text: `${t('Indices justes', 'Correct clues')} : ${r.entry.clues}` }),
          h('span', { text: `${t('Palier atteint', 'Tier reached')} : ${r.entry.tier}` }),
          h('span', { text: `${t('Classement', 'Rank')} : ${r.rank > 0 ? `#${r.rank} / 20` : t('hors top 20', 'outside top 20')}` }),
        ]),
        r.newBest ? h('div', { class: 'loop-record mono', text: t('NOUVEAU RECORD', 'NEW BEST') }) : null,
        r.secretUnlocked ? h('p', { class: 'loop-secret-note', text: t('Fin secrète débloquée : LA BOUCLE est apparue dans la galerie des fins.', 'Secret ending unlocked: THE LOOP has appeared in the endings gallery.') }) : null,
      ]),
      h('section', { class: 'loop-board-wrap' }, [
        h('h3', { text: t('Classement local — 20 meilleures boucles', 'Local leaderboard — top 20 loops') }),
        board(r.store.leaderboard, r.entry.id),
      ]),
      h('div', { class: 'loop-end-actions' }, [
        button(t('Rejouer une boucle', 'Play another loop'), 'primary loop-restart', start),
        button(t('Retour au menu', 'Back to menu'), 'ghost loop-back-menu', () => opts.onBack?.()),
      ]),
    );
  };

  const render = (): void => {
    if (view === 'play') renderPlay();
    else if (view === 'end') renderEnd();
    else renderIntro();
  };

  render();
  return { root, destroy: () => { root.remove(); } };
}
