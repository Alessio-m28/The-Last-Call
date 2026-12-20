/**
 * v5.9 — MODE NUIT BLANCHE (interface autonome, chargée à la demande).
 * Dix nuits à enchaîner, une seule vie de fiche, un score global et un
 * classement local top 10. Clavier, tactile et aria-live.
 */
import '../v5_8_listenline.css';
import '../v5_9_nuitblanche.css';
import { announce } from '../core/a11y';
import { Audio } from '../core/audio';
import { getLocale, t } from '../core/i18n';
import { h } from '../core/util';
import {
  NUIT_BLANCHE_BASE_POINTS,
  NUIT_BLANCHE_NIGHTS,
  NUIT_BLANCHE_NIGHTS_COUNT,
  NUIT_BLANCHE_NIGHT_BONUS,
  NUIT_BLANCHE_QUESTIONS_PER_NIGHT,
  NUIT_BLANCHE_SECONDS,
  buildNuitBlaqueQuiz,
  nuitBlaqueQuestionPoints,
  type NuitBlaqueNightMeta,
} from '../data/nuit-blanche';
import type { ListenQuestion } from '../data/listen-line';
import {
  completeNuitBlaqueRun,
  loadNuitBlaqueStore,
  type NuitBlaqueScoreEntry,
} from '../core/nuit-blanche';

export interface NuitBlaqueUiOptions {
  onExit: () => void;
  onAchievement?: (id: string) => void;
}

interface NbRun {
  nightIndex: number;
  questionIndex: number;
  questions: ListenQuestion[];
  score: number;
  correct: number;
  attempted: number;
  nightsCleared: number;
  answered: boolean;
  remainingMs: number;
  questionStart: number;
}

function NightTitle(night: number): NuitBlaqueNightMeta | undefined {
  return NUIT_BLANCHE_NIGHTS.find((n) => n.night === night);
}

export function renderNuitBlaque(container: HTMLElement, opts: NuitBlaqueUiOptions): void {
  let root: HTMLElement | null = null;
  let tick: ReturnType<typeof setInterval> | null = null;
  let timeoutFinish: ReturnType<typeof setTimeout> | null = null;
  let run: NbRun | null = null;

  const clearTimers = (): void => {
    if (tick !== null) {
      clearInterval(tick);
      tick = null;
    }
    if (timeoutFinish !== null) {
      clearTimeout(timeoutFinish);
      timeoutFinish = null;
    }
  };

  const mount = (builder: (wrap: HTMLElement) => void): void => {
    clearTimers();
    container.innerHTML = '';
    const screen = h('div', { class: 'screen listenline-screen nuitblanche-screen', 'data-nuitblanche-screen': '1', role: 'main', 'aria-label': t('Mode Nuit blanche', 'White Night mode') });
    const wrap = h('div', { class: 'listenline-wrap' });
    screen.appendChild(wrap);
    container.appendChild(screen);
    root = screen;
    builder(wrap);
  };

  const topbar = (wrap: HTMLElement): void => {
    wrap.appendChild(
      h('div', { class: 'listenline-topbar' }, [
        h('div', { class: 'listenline-brand' }, [
          h('span', { class: 'listenline-brand__title mono', text: t('NUIT BLANCHE', 'WHITE NIGHT') }),
          h('span', { class: 'listenline-brand__sub mono', text: 'THE LAST CALL — HORS PARCOURS' }),
        ]),
        (() => {
          const btn = h('button', { class: 'btn ghost small', type: 'button', 'data-nb-exit': '1', text: t('Quitter', 'Exit') });
          btn.addEventListener('click', () => {
            clearTimers();
            Audio.sfx('click');
            opts.onExit();
          });
          return btn;
        })(),
      ]),
    );
  };

  const scoreList = (scores: NuitBlaqueScoreEntry[], highlightAt = -1): HTMLElement => {
    if (!scores.length) {
      return h('p', { class: 'listenline-empty', 'data-nb-scores-empty': '1', text: t('Aucun score enregistré. Terminez une Nuit blanche pour ouvrir le classement local.', 'No score recorded yet. Finish a White Night run to open the local leaderboard.') });
    }
    const list = h('ol', { class: 'nb-scores', 'data-nb-scores': '1', 'aria-label': t('Top 10 local Nuit blanche', 'White Night local top 10') });
    scores.forEach((entry, idx) => {
      const date = (() => {
        try {
          return new Date(entry.at).toLocaleDateString(getLocale() === 'en' ? 'en-GB' : 'fr-FR', { day: '2-digit', month: '2-digit' });
        } catch {
          return '';
        }
      })();
      list.appendChild(
        h('li', { class: `nb-score${entry.at === highlightAt ? ' is-new' : ''}`, 'data-nb-score': String(idx), 'data-score-value': String(entry.score) }, [
          h('span', { class: 'mono', text: `#${idx + 1}` }),
          h('span', { text: `${entry.victory ? t('Dix nuits franchies', 'All ten nights cleared') : t(`${entry.nights} nuit${entry.nights > 1 ? 's' : ''} franchie${entry.nights > 1 ? 's' : ''}`, `${entry.nights} night${entry.nights > 1 ? 's' : ''} cleared`)} · ${entry.correct}/${entry.total}${date ? ` · ${date}` : ''}` }),
          h('span', { class: 'nb-score__score mono', text: `${entry.score} ${t('pts', 'pts')}` }),
        ]),
      );
    });
    return list;
  };

  const showSetup = (): void => {
    run = null;
    const store = loadNuitBlaqueStore();
    mount((wrap) => {
      topbar(wrap);
      wrap.appendChild(
        h('div', { class: 'listenline-head' }, [
          h('h1', { text: t('Nuit blanche', 'White Night') }),
          h('p', {
            text: t(
              'Enchaînez dix nuits, trois écoutes par nuit. Vous ne disposez que d’une seule vie de fiche : une mauvaise réponse ou le temps écoulé barre la fiche et termine la course. Chaque bonne réponse rapporte 100 points plus 2 points par seconde restante ; chaque nuit franchie ajoute 100 points. Le score global entre dans le classement local top 10.',
              'Chain ten nights, three listens per night. You have only one sheet life: a wrong answer or running out of time crosses the sheet and ends the run. Each correct answer earns 100 points plus 2 points per remaining second; each night cleared adds 100 points. Your overall score enters the local top 10.',
            ),
          }),
        ]),
      );
      wrap.appendChild(
        h('div', { class: 'nb-card', 'data-nb-rules': '1' }, [
          h('div', { class: 'nb-head' }, [
            h('h2', { style: 'margin:0', text: t('Règles de la course', 'Run rules') }),
            h('div', { class: 'nb-meters' }, [
              h('span', { class: 'nb-meter mono', text: t('10 NUITS', '10 NIGHTS') }),
              h('span', { class: 'nb-meter mono', text: t('30 ÉCOUTES', '30 LISTENS') }),
              h('span', { class: 'nb-meter nb-meter--life mono', text: t('1 VIE DE FICHE', '1 SHEET LIFE') }),
              h('span', { class: 'nb-meter mono', text: t(`${NUIT_BLANCHE_SECONDS} S PAR ÉCOUTE`, `${NUIT_BLANCHE_SECONDS} S PER LISTEN`) }),
            ]),
          ]),
          h('ul', { class: 'nb-rules-list' }, [
            h('li', { text: t(`Bonne réponse : ${NUIT_BLANCHE_BASE_POINTS} points + 2 par seconde restante.`, `Correct answer: ${NUIT_BLANCHE_BASE_POINTS} points + 2 per remaining second.`) }),
            h('li', { text: t(`Nuit franchie : +${NUIT_BLANCHE_NIGHT_BONUS} points.`, `Night cleared: +${NUIT_BLANCHE_NIGHT_BONUS} points.`) }),
            h('li', { text: t('Une seule erreur ou un temps écoulé termine la course.', 'A single mistake or timeout ends the run.') }),
            h('li', { text: t('Classement local top 10 conservé séparément des sauvegardes.', 'Local top 10 kept separately from the saves.') }),
          ]),
          h('div', { class: 'nb-actions' }, [
            (() => {
              const b = h('button', { class: 'btn primary', type: 'button', 'data-nb-start': '1', text: t('Commencer la Nuit blanche', 'Start White Night') });
              b.addEventListener('click', () => {
                Audio.sfx('click');
                startRun();
              });
              return b;
            })(),
          ]),
        ]),
      );
      wrap.appendChild(
        h('div', { class: 'nb-card', style: 'margin-top:16px' }, [
          h('h2', { style: 'margin:0 0 4px', text: t('Classement local — top 10', 'Local leaderboard — top 10') }),
          scoreList(store.scores),
        ]),
      );
      window.setTimeout(() => (root?.querySelector('[data-nb-start]') as HTMLElement | null)?.focus({ preventScroll: true }), 0);
    });
  };

  const finishRun = (victory: boolean): void => {
    clearTimers();
    if (!run) return;
    const summary = {
      score: run.score,
      nights: run.nightsCleared,
      correct: run.correct,
      total: run.attempted,
      endedAtNight: run.nightIndex + 1,
      victory,
    };
    const result = completeNuitBlaqueRun(summary);
    if (result.achievementIds.length) {
      for (const id of result.achievementIds) opts.onAchievement?.(id);
    }
    Audio.sfx(victory ? 'chime' : 'error');
    const entryAt = result.store.scores[result.rank]?.at ?? -1;
    mount((wrap) => {
      topbar(wrap);
      wrap.appendChild(
        h('div', { class: 'listenline-head' }, [
          h('h1', { 'data-nb-result-title': victory ? 'victory' : 'failed', text: victory ? t('Les dix nuits franchies', 'All ten nights cleared') : t('La fiche est barrée', 'The sheet is crossed') }),
          h('p', {
            text: victory
              ? t('Vous avez traversé les dix nuits sans une seule erreur. La fiche tient debout : le classement local garde votre score.', 'You crossed all ten nights without a single mistake. The sheet holds up: the local leaderboard keeps your score.')
              : t(`La course s’arrête à la nuit ${summary.endedAtNight}. Une seule vie de fiche : il faut tout refaire pour améliorer le score.`, `The run stops at Night ${summary.endedAtNight}. Only one sheet life: you must start over to improve the score.`),
          }),
        ]),
      );
      wrap.appendChild(
        h('div', { class: 'nb-card', 'data-nb-result': victory ? 'victory' : 'failed' }, [
          h('div', { class: 'nb-head' }, [
            h('h2', { style: 'margin:0', text: t('Résultat de la course', 'Run result') }),
            h('div', { class: 'nb-meters' }, [
              h('span', { class: 'nb-meter mono', 'data-nb-final-score': String(summary.score), text: `${summary.score} ${t('PTS', 'PTS')}` }),
              h('span', { class: 'nb-meter mono', 'data-nb-final-nights': String(summary.nights), text: `${summary.nights} / ${NUIT_BLANCHE_NIGHTS_COUNT} ${t('NUITS', 'NIGHTS')}` }),
              h('span', { class: 'nb-meter mono', text: `${summary.correct} / ${summary.total} ${t('ÉCOUTES', 'LISTENS')}` }),
              h('span', { class: 'nb-meter mono', text: result.rank >= 0 ? `${t('RANG', 'RANK')} #${result.rank + 1}` : t('HORS TOP 10', 'OUTSIDE TOP 10') }),
            ]),
          ]),
          h('p', { class: 'nb-result', 'data-nb-rank': String(result.rank + 1), text: result.rank >= 0 ? t(`Score enregistré à la ${result.rank + 1}e place du classement local.`, `Score saved at rank ${result.rank + 1} in the local leaderboard.`) : t('Score enregistré, mais hors du top 10 local.', 'Score saved, but outside the local top 10.') }),
          h('div', { class: 'nb-actions' }, [
            (() => {
              const b = h('button', { class: 'btn primary', type: 'button', 'data-nb-replay': '1', text: t('Rejouer la Nuit blanche', 'Replay White Night') });
              b.addEventListener('click', () => {
                Audio.sfx('click');
                startRun();
              });
              return b;
            })(),
            (() => {
              const b = h('button', { class: 'btn ghost', type: 'button', 'data-nb-menu': '1', text: t('Retour au menu', 'Back to menu') });
              b.addEventListener('click', () => {
                Audio.sfx('click');
                opts.onExit();
              });
              return b;
            })(),
          ]),
        ]),
      );
      wrap.appendChild(
        h('div', { class: 'nb-card', style: 'margin-top:16px' }, [
          h('h2', { style: 'margin:0 0 4px', text: t('Classement local — top 10', 'Local leaderboard — top 10') }),
          scoreList(result.store.scores, entryAt),
        ]),
      );
      window.setTimeout(() => (root?.querySelector('[data-nb-replay]') as HTMLElement | null)?.focus({ preventScroll: true }), 0);
      announce(victory ? t(`Victoire Nuit blanche, ${summary.score} points.`, `White Night victory, ${summary.score} points.`) : t(`Fiche barrée, ${summary.score} points.`, `Sheet crossed, ${summary.score} points.`), true);
    });
  };

  const renderQuestion = (): void => {
    if (!run) return;
    const night = run.nightIndex + 1;
    const stem = run.questions[run.questionIndex];
    if (!stem) {
      finishRun(false);
      return;
    }
    const meta = NightTitle(night);
    const title = meta ? (getLocale() === 'en' ? meta.title.en : meta.title.fr) : '';
    const onLastOfNight = run.questionIndex + 1 >= run.questions.length;
    mount((wrap) => {
      topbar(wrap);
      const head = h('div', { class: 'nb-head' }, [
        h('h1', { text: t(`Nuit ${night} — ${title}`, `Night ${night} — ${title}`) }),
        h('div', { class: 'nb-meters' }, [
          h('span', { class: 'nb-meter mono', 'data-nb-meter-score': '1', text: `${run!.score} ${t('PTS', 'PTS')}` }),
          h('span', { class: 'nb-meter mono', 'data-nb-meter-night': '1', text: `${t('NUIT', 'NIGHT')} ${night} / ${NUIT_BLANCHE_NIGHTS_COUNT}` }),
          h('span', { class: 'nb-meter nb-meter--life mono', 'data-nb-life': '1', text: t('FICHE — 1 VIE', 'SHEET — 1 LIFE') }),
          h('span', { class: 'nb-meter mono', 'data-nb-timer': '1', text: `${NUIT_BLANCHE_SECONDS} s` }),
        ]),
      ]);
      wrap.appendChild(head);
      const card = h('div', { class: 'nb-card', 'data-nb-question': stem.id, 'data-nb-night': String(night) });
      card.appendChild(h('div', { class: 'nb-progress mono', text: `${t('ÉCOUTE', 'LISTEN')} ${run!.questionIndex + 1} / ${NUIT_BLANCHE_QUESTIONS_PER_NIGHT}` }));
      card.appendChild(h('div', { class: 'nb-excerpt', 'data-nb-excerpt': '1', text: stem.excerpt }));
      card.appendChild(h('p', { class: 'nb-prompt', text: stem.prompt }));
      card.appendChild(h('p', { class: 'nb-subtitle mono', 'data-nb-subtitle': '1', text: stem.subtitle }));
      const options = h('div', { class: 'nb-options', role: 'group', 'aria-label': t('Votre réponse', 'Your answer'), 'data-arrow-nav': '1' });
      const feedback = h('div', { class: 'nb-feedback', role: 'status', 'aria-live': 'polite', 'data-nb-feedback': '1' });
      const actions = h('div', { class: 'nb-actions' });
      const nextBtn = h('button', { class: 'btn primary', type: 'button', 'data-nb-next': '1', text: onLastOfNight ? t('Terminer la nuit ▸', 'Finish the night ▸') : t('Écoute suivante ▸', 'Next listen ▸') });
      nextBtn.hidden = true;
      const buttons: HTMLButtonElement[] = [];
      stem.options.forEach((label, idx) => {
        const btn = h('button', { class: 'nb-option', type: 'button', 'data-nb-option': String(idx), text: label }) as HTMLButtonElement;
        btn.addEventListener('click', () => {
          if (!run || run.answered) return;
          run.answered = true;
          run.attempted += 1;
          clearTimers();
          buttons.forEach((b) => (b.disabled = true));
          const ok = idx === stem.correct;
          btn.classList.add(ok ? 'is-correct' : 'is-bad');
          if (!ok) buttons[stem.correct]?.classList.add('is-correct');
          if (ok) {
            const points = nuitBlaqueQuestionPoints(run.remainingMs);
            run.score += points;
            run.correct += 1;
            const meter = wrap.querySelector('[data-nb-meter-score]');
            if (meter) meter.textContent = `${run.score} ${t('PTS', 'PTS')}`;
            let msg = `${t('Juste', 'Correct')} +${points} ${t('points', 'points')}.`;
            if (onLastOfNight) {
              run.score += NUIT_BLANCHE_NIGHT_BONUS;
              run.nightsCleared += 1;
              msg += ` ${t(`Nuit ${night} franchie`, `Night ${night} cleared`)} +${NUIT_BLANCHE_NIGHT_BONUS} ${t('points', 'points')}.`;
              nextBtn.textContent = night >= NUIT_BLANCHE_NIGHTS_COUNT ? t('Voir le résultat ▸', 'See the result ▸') : t('Nuit suivante ▸', 'Next night ▸');
            }
            feedback.className = 'nb-feedback is-ok';
            feedback.textContent = msg;
            Audio.sfx('click');
            announce(msg);
            nextBtn.hidden = false;
            nextBtn.focus({ preventScroll: true });
          } else {
            feedback.className = 'nb-feedback is-bad';
            feedback.textContent = `${t('Faux.', 'Wrong.')} ${stem.explanation}`;
            announce(feedback.textContent, true);
            Audio.sfx('error');
            timeoutFinish = setTimeout(() => finishRun(false), 450);
          }
        });
        buttons.push(btn);
        options.appendChild(btn);
      });
      nextBtn.addEventListener('click', () => {
        if (!run) return;
        Audio.sfx('click');
        if (run.questionIndex + 1 < run.questions.length) {
          run.questionIndex += 1;
          run.questions = buildNuitBlaqueQuiz(run.nightIndex + 1);
          run.answered = false;
          renderQuestion();
          return;
        }
        if (run.nightIndex + 1 >= NUIT_BLANCHE_NIGHTS_COUNT) {
          finishRun(true);
          return;
        }
        run.nightIndex += 1;
        run.questionIndex = 0;
        run.questions = buildNuitBlaqueQuiz(run.nightIndex + 1);
        run.answered = false;
        renderQuestion();
      });
      card.append(options, feedback, actions);
      actions.appendChild(nextBtn);
      wrap.appendChild(card);
      window.setTimeout(() => buttons[0]?.focus({ preventScroll: true }), 0);

      run!.questionStart = Date.now();
      run!.remainingMs = NUIT_BLANCHE_SECONDS * 1000;
      tick = setInterval(() => {
        if (!run || run.answered || !root?.isConnected) {
          if (!root?.isConnected) clearTimers();
          return;
        }
        const elapsed = Date.now() - run.questionStart;
        run.remainingMs = Math.max(0, NUIT_BLANCHE_SECONDS * 1000 - elapsed);
        const timerEl = wrap.querySelector('[data-nb-timer]');
        if (timerEl) timerEl.textContent = `${(run.remainingMs / 1000).toFixed(1)} s`;
        if (run.remainingMs <= 0) {
          run.answered = true;
          run.attempted += 1;
          clearTimers();
          buttons.forEach((b) => (b.disabled = true));
          buttons[stem.correct]?.classList.add('is-correct');
          feedback.className = 'nb-feedback is-bad';
          feedback.textContent = t('Temps écoulé. La fiche est barrée.', 'Time is up. The sheet is crossed.');
          announce(feedback.textContent, true);
          Audio.sfx('error');
          timeoutFinish = setTimeout(() => finishRun(false), 450);
        }
      }, 100);
    });
  };

  function startRun(): void {
    clearTimers();
    run = {
      nightIndex: 0,
      questionIndex: 0,
      questions: buildNuitBlaqueQuiz(1),
      score: 0,
      correct: 0,
      attempted: 0,
      nightsCleared: 0,
      answered: false,
      remainingMs: NUIT_BLANCHE_SECONDS * 1000,
      questionStart: Date.now(),
    };
    renderQuestion();
  }

  showSetup();
}
