/**
 * v6.1 — MODE CAUCHEMAR (interface autonome, chargée à la demande).
 * Onze nuits enchaînées, une seule vie, indices retirés des fiches,
 * un handicap tiré au hasard à chaque nuit, top 10 local hors ligne.
 */
import '../v5_8_listenline.css';
import '../v5_9_nuitblanche.css';
import '../v6_1_cauchemar.css';
import { announce } from '../core/a11y';
import { Audio } from '../core/audio';
import { getLocale, t } from '../core/i18n';
import { h } from '../core/util';
import {
  CAUCHEMAR_BASE_POINTS,
  CAUCHEMAR_NIGHTS,
  CAUCHEMAR_NIGHTS_COUNT,
  CAUCHEMAR_NIGHT_BONUS,
  CAUCHEMAR_QUESTIONS_PER_NIGHT,
  CAUCHEMAR_SECONDS,
  CAUCHEMAR_TIME_POINTS_PER_SECOND,
  buildCauchemarQuiz,
  cauchemarHandicap,
  cauchemarQuestionPoints,
  cauchemarSeconds,
  pickCauchemarHandicap,
  type CauchemarHandicapId,
} from '../data/cauchemar';
import type { ListenQuestion } from '../data/listen-line';
import { completeCauchemarRun, loadCauchemarStore, type CauchemarScoreEntry } from '../core/cauchemar';

export interface CauchemarUiOptions {
  onExit: () => void;
  onAchievement?: (id: string) => void;
}

interface CgRun {
  nightIndex: number;
  questionIndex: number;
  questions: ListenQuestion[];
  handicaps: CauchemarHandicapId[];
  handicap: CauchemarHandicapId;
  score: number;
  correct: number;
  attempted: number;
  nightsCleared: number;
  answered: boolean;
  remainingMs: number;
  questionStart: number;
}

function nightTitle(night: number): string {
  const meta = CAUCHEMAR_NIGHTS.find((n) => n.night === night);
  if (!meta) return '';
  return getLocale() === 'en' ? meta.title.en : meta.title.fr;
}

export function renderCauchemar(container: HTMLElement, opts: CauchemarUiOptions): void {
  let root: HTMLElement | null = null;
  let tick: ReturnType<typeof setInterval> | null = null;
  let timeoutFinish: ReturnType<typeof setTimeout> | null = null;
  let run: CgRun | null = null;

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
    const screen = h('div', {
      class: 'screen listenline-screen nuitblanche-screen cauchemar-screen',
      'data-cauchemar-screen': '1',
      role: 'main',
      'aria-label': t('Mode Cauchemar', 'Nightmare mode'),
    });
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
          h('span', { class: 'listenline-brand__title mono', text: t('CAUCHEMAR', 'NIGHTMARE') }),
          h('span', { class: 'listenline-brand__sub mono', text: 'THE LAST CALL — 11 NUITS, UNE VIE' }),
        ]),
        (() => {
          const btn = h('button', { class: 'btn ghost small', type: 'button', 'data-cg-exit': '1', text: t('Quitter', 'Exit') });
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

  const scoreList = (scores: CauchemarScoreEntry[], highlightAt = -1): HTMLElement => {
    if (!scores.length) {
      return h('p', {
        class: 'listenline-empty',
        'data-cg-scores-empty': '1',
        text: t('Aucun score enregistré. Terminez une course Cauchemar pour ouvrir le classement local hors ligne.', 'No score recorded yet. Finish a Nightmare run to open the offline local leaderboard.'),
      });
    }
    const list = h('ol', { class: 'nb-scores', 'data-cg-scores': '1', 'aria-label': t('Top 10 local Cauchemar', 'Nightmare local top 10') });
    scores.forEach((entry, idx) => {
      let date = '';
      try {
        date = new Date(entry.at).toLocaleDateString(getLocale() === 'en' ? 'en-GB' : 'fr-FR', { day: '2-digit', month: '2-digit' });
      } catch {
        date = '';
      }
      list.appendChild(
        h('li', { class: `nb-score${entry.at === highlightAt ? ' is-new' : ''}`, 'data-cg-score': String(idx), 'data-score-value': String(entry.score) }, [
          h('span', { class: 'mono', text: `#${idx + 1}` }),
          h('span', {
            text: `${entry.victory ? t('Onze nuits franchies', 'All eleven nights cleared') : t(`${entry.nights} nuit${entry.nights > 1 ? 's' : ''} franchie${entry.nights > 1 ? 's' : ''}`, `${entry.nights} night${entry.nights > 1 ? 's' : ''} cleared`)} · ${entry.correct}/${entry.total}${date ? ` · ${date}` : ''}`,
          }),
          h('span', { class: 'nb-score__score mono', text: `${entry.score} ${t('pts', 'pts')}` }),
        ]),
      );
    });
    return list;
  };

  const showSetup = (): void => {
    run = null;
    const store = loadCauchemarStore();
    Audio.ambience_('cauchemar');
    Audio.music('void');
    mount((wrap) => {
      topbar(wrap);
      wrap.appendChild(
        h('div', { class: 'listenline-head' }, [
          h('h1', { text: t('Cauchemar', 'Nightmare') }),
          h('p', {
            text: t(
              'Les onze nuits enchaînées, trois écoutes par nuit. Une seule vie : une mauvaise réponse ou le temps écoulé met fin à la course. Les indices sont retirés des fiches et un handicap est tiré au hasard à chaque nuit. Le score entre dans le classement local top 10, conservé hors ligne.',
              'All eleven nights chained, three listens per night. One single life: one wrong answer or running out of time ends the run. Clues are removed from the sheets and a handicap is drawn at random for each night. Your score enters the local top 10, kept offline.',
            ),
          }),
        ]),
      );
      wrap.appendChild(
        h('div', { class: 'nb-card', 'data-cg-rules': '1' }, [
          h('div', { class: 'nb-head' }, [
            h('h2', { style: 'margin:0', text: t('Règles du Cauchemar', 'Nightmare rules') }),
            h('div', { class: 'nb-meters' }, [
              h('span', { class: 'nb-meter mono', text: t('11 NUITS', '11 NIGHTS') }),
              h('span', { class: 'nb-meter mono', text: t('33 ÉCOUTES', '33 LISTENS') }),
              h('span', { class: 'nb-meter nb-meter--life mono', text: t('1 SEULE VIE', '1 SINGLE LIFE') }),
              h('span', { class: 'nb-meter mono', text: t('INDICES RETIRÉS', 'CLUES REMOVED') }),
              h('span', { class: 'nb-meter mono', text: t('HANDICAP ALÉATOIRE', 'RANDOM HANDICAP') }),
            ]),
          ]),
          h('ul', { class: 'nb-rules-list' }, [
            h('li', { text: t(`Bonne réponse : ${CAUCHEMAR_BASE_POINTS} points + ${CAUCHEMAR_TIME_POINTS_PER_SECOND} par seconde restante.`, `Correct answer: ${CAUCHEMAR_BASE_POINTS} points + ${CAUCHEMAR_TIME_POINTS_PER_SECOND} per remaining second.`) }),
            h('li', { text: t(`Nuit franchie : +${CAUCHEMAR_NIGHT_BONUS} points (sauf handicap « sans renfort »).`, `Night cleared: +${CAUCHEMAR_NIGHT_BONUS} points (except “no backup” handicap).`) }),
            h('li', { text: t(`Handicaps tirés au hasard : sans journal, horloge réduite (${cauchemarSeconds('horloge_reduite')} s), sans explication, sans renfort.`, `Random handicaps: no notebook, reduced clock (${cauchemarSeconds('horloge_reduite')} s), no explanation, no backup.`) }),
            h('li', { text: t('Indices retirés des fiches : ni sous-titre d’aide, ni titre de l’appel, ni explication avant la réponse.', 'Clues removed from the sheets: no helper subtitle, no call title, no explanation before answering.') }),
            h('li', { text: t('Top 10 local conservé hors ligne, séparé des sauvegardes tlc.*.v1.', 'Local top 10 kept offline, separate from the tlc.*.v1 saves.') }),
          ]),
          h('div', { class: 'nb-actions' }, [
            (() => {
              const b = h('button', { class: 'btn primary', type: 'button', 'data-cg-start': '1', text: t('Commencer le Cauchemar', 'Start Nightmare') });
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
          h('h2', { style: 'margin:0 0 4px', text: t('Classement local — top 10 hors ligne', 'Local leaderboard — offline top 10') }),
          scoreList(store.scores),
        ]),
      );
      window.setTimeout(() => (root?.querySelector('[data-cg-start]') as HTMLElement | null)?.focus({ preventScroll: true }), 0);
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
    const result = completeCauchemarRun(summary, run.handicaps);
    for (const id of result.achievementIds) opts.onAchievement?.(id);
    Audio.sfx(victory ? 'chime' : 'error');
    if (victory) announce(t(`Cauchemar vaincu, ${summary.score} points.`, `Nightmare cleared, ${summary.score} points.`), true);
    else announce(t(`Cauchemar perdu, ${summary.score} points.`, `Nightmare lost, ${summary.score} points.`), true);
    const entryAt = result.store.scores[result.rank]?.at ?? -1;
    mount((wrap) => {
      topbar(wrap);
      wrap.appendChild(
        h('div', { class: 'listenline-head' }, [
          h('h1', { 'data-cg-result-title': victory ? 'victory' : 'failed', text: victory ? t('Les onze nuits du Cauchemar', 'All eleven Nightmare nights') : t('La vie est perdue', 'The life is lost') }),
          h('p', {
            text: victory
              ? t('Vous avez traversé les onze nuits sans une seule erreur, avec les indices retirés et un handicap différent à chaque nuit. Le classement local garde votre score, même hors ligne.', 'You crossed all eleven nights without a single mistake, with clues removed and a different handicap every night. The local leaderboard keeps your score, even offline.')
              : t(`La course s’arrête à la nuit ${summary.endedAtNight}. Une seule vie : il faut tout refaire pour améliorer le score.`, `The run stops at Night ${summary.endedAtNight}. One single life: you must start over to improve the score.`),
          }),
        ]),
      );
      wrap.appendChild(
        h('div', { class: 'nb-card', 'data-cg-result': victory ? 'victory' : 'failed' }, [
          h('div', { class: 'nb-head' }, [
            h('h2', { style: 'margin:0', text: t('Résultat du Cauchemar', 'Nightmare result') }),
            h('div', { class: 'nb-meters' }, [
              h('span', { class: 'nb-meter mono', 'data-cg-final-score': String(summary.score), text: `${summary.score} ${t('PTS', 'PTS')}` }),
              h('span', { class: 'nb-meter mono', 'data-cg-final-nights': String(summary.nights), text: `${summary.nights} / ${CAUCHEMAR_NIGHTS_COUNT} ${t('NUITS', 'NIGHTS')}` }),
              h('span', { class: 'nb-meter mono', text: `${summary.correct} / ${summary.total} ${t('ÉCOUTES', 'LISTENS')}` }),
              h('span', { class: 'nb-meter mono', text: result.rank >= 0 ? `${t('RANG', 'RANK')} #${result.rank + 1}` : t('HORS TOP 10', 'OUTSIDE TOP 10') }),
            ]),
          ]),
          h('p', {
            class: 'nb-result',
            'data-cg-rank': String(result.rank + 1),
            text: result.rank >= 0 ? t(`Score enregistré à la ${result.rank + 1}e place du classement local hors ligne.`, `Score saved at rank ${result.rank + 1} in the offline local leaderboard.`) : t('Score enregistré, mais hors du top 10 local.', 'Score saved, but outside the local top 10.'),
          }),
          h('div', { class: 'nb-actions' }, [
            (() => {
              const b = h('button', { class: 'btn primary', type: 'button', 'data-cg-replay': '1', text: t('Rejouer le Cauchemar', 'Replay Nightmare') });
              b.addEventListener('click', () => {
                Audio.sfx('click');
                startRun();
              });
              return b;
            })(),
            (() => {
              const b = h('button', { class: 'btn ghost', type: 'button', 'data-cg-menu': '1', text: t('Retour au menu', 'Back to menu') });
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
          h('h2', { style: 'margin:0 0 4px', text: t('Classement local — top 10 hors ligne', 'Local leaderboard — offline top 10') }),
          scoreList(result.store.scores, entryAt),
        ]),
      );
      window.setTimeout(() => (root?.querySelector('[data-cg-replay]') as HTMLElement | null)?.focus({ preventScroll: true }), 0);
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
    const def = cauchemarHandicap(run.handicap);
    const handiTitle = getLocale() === 'en' ? def.title.en : def.title.fr;
    const handiDesc = getLocale() === 'en' ? def.desc.en : def.desc.fr;
    const seconds = cauchemarSeconds(run.handicap);
    const showJournal = run.handicap !== 'sans_journal';
    const onLastOfNight = run.questionIndex + 1 >= run.questions.length;
    mount((wrap) => {
      topbar(wrap);
      wrap.appendChild(
        h('div', { class: 'nb-head' }, [
          h('h1', { text: t(`Nuit ${night} — ${nightTitle(night)}`, `Night ${night} — ${nightTitle(night)}`) }),
          h('div', { class: 'nb-meters' }, [
            h('span', { class: 'nb-meter mono', 'data-cg-score': '1', text: `${run!.score} ${t('PTS', 'PTS')}` }),
            h('span', { class: 'nb-meter mono', 'data-cg-meter-night': '1', text: `${t('NUIT', 'NIGHT')} ${night} / ${CAUCHEMAR_NIGHTS_COUNT}` }),
            h('span', { class: 'nb-meter nb-meter--life mono', 'data-cg-life': '1', text: t('VIE — 1 SEULE', 'LIFE — ONLY 1') }),
            h('span', { class: 'nb-meter mono', 'data-cg-timer': '1', text: `${seconds} s` }),
          ]),
        ]),
      );
      wrap.appendChild(
        h('div', { class: 'cg-handicap', 'data-cg-handicap': run!.handicap, role: 'status' }, [
          h('span', { class: 'cg-handicap__tag mono', text: `${t('HANDICAP DE LA NUIT', 'NIGHT HANDICAP')} — ${handiTitle.toUpperCase()}` }),
          h('span', { class: 'cg-handicap__desc', text: handiDesc }),
        ]),
      );
      if (showJournal) {
        wrap.appendChild(
          h('p', { class: 'cg-journal mono', 'data-cg-journal': '1', text: `${t('HANDICAPS', 'HANDICAPS')} : ${run!.handicaps.map((id) => (getLocale() === 'en' ? cauchemarHandicap(id).title.en : cauchemarHandicap(id).title.fr)).join(' · ')}` }),
        );
      } else {
        wrap.appendChild(h('p', { class: 'cg-journal mono', 'data-cg-journal-hidden': '1', text: t('Handicap « sans journal » : historique masqué.', '“No notebook” handicap: history hidden.') }));
      }
      const card = h('div', { class: 'nb-card', 'data-cg-question': stem.id, 'data-cg-night': String(night), 'data-cg-handicap': run!.handicap });
      card.appendChild(h('div', { class: 'nb-progress mono', text: `${t('ÉCOUTE', 'LISTEN')} ${run!.questionIndex + 1} / ${CAUCHEMAR_QUESTIONS_PER_NIGHT} — ${t('INDICES RETIRÉS DES FICHES', 'CLUES REMOVED FROM THE SHEET')}` }));
      card.appendChild(h('div', { class: 'nb-excerpt', 'data-cg-excerpt': '1', text: stem.excerpt }));
      card.appendChild(h('p', { class: 'nb-prompt', text: stem.prompt }));
      const options = h('div', { class: 'nb-options', role: 'group', 'aria-label': t('Votre réponse', 'Your answer'), 'data-arrow-nav': '1' });
      const feedback = h('div', { class: 'nb-feedback', role: 'status', 'aria-live': 'polite', 'data-cg-feedback': '1' });
      const actions = h('div', { class: 'nb-actions' });
      const nextBtn = h('button', { class: 'btn primary', type: 'button', 'data-cg-next': '1', text: onLastOfNight ? t('Terminer la nuit ▸', 'Finish the night ▸') : t('Écoute suivante ▸', 'Next listen ▸') });
      nextBtn.hidden = true;
      const buttons: HTMLButtonElement[] = [];
      stem.options.forEach((label, idx) => {
        const btn = h('button', { class: 'nb-option', type: 'button', 'data-cg-option': String(idx), text: label }) as HTMLButtonElement;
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
            const points = cauchemarQuestionPoints(run.remainingMs);
            run.score += points;
            run.correct += 1;
            const meter = wrap.querySelector('[data-cg-score]');
            if (meter) meter.textContent = `${run.score} ${t('PTS', 'PTS')}`;
            let msg = `${t('Juste', 'Correct')} +${points} ${t('points', 'points')}.`;
            if (onLastOfNight) {
              const bonus = run.handicap === 'sans_renfort' ? 0 : CAUCHEMAR_NIGHT_BONUS;
              run.score += bonus;
              run.nightsCleared += 1;
              msg += ` ${t(`Nuit ${night} franchie`, `Night ${night} cleared`)}${bonus ? ` +${bonus} ${t('points', 'points')}` : ` — ${t('sans bonus (sans renfort)', 'no bonus (no backup)')}`}.`;
              nextBtn.textContent = night >= CAUCHEMAR_NIGHTS_COUNT ? t('Voir le résultat ▸', 'See the result ▸') : t('Nuit suivante ▸', 'Next night ▸');
              if (meter) meter.textContent = `${run.score} ${t('PTS', 'PTS')}`;
            }
            feedback.className = 'nb-feedback is-ok';
            feedback.textContent = msg;
            Audio.sfx('click');
            announce(msg);
            nextBtn.hidden = false;
            nextBtn.focus({ preventScroll: true });
          } else {
            feedback.className = 'nb-feedback is-bad';
            feedback.textContent = `${t('Faux. La vie est perdue.', 'Wrong. The life is lost.')}${run.handicap === 'sans_explication' ? ` ${t('Handicap « sans explication » : correction masquée.', '“No explanation” handicap: correction hidden.')}` : ` ${stem.explanation}`}`;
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
          run.remainingMs = cauchemarSeconds(run.handicap) * 1000;
          run.answered = false;
          renderQuestion();
          return;
        }
        if (run.nightIndex + 1 >= CAUCHEMAR_NIGHTS_COUNT) {
          finishRun(true);
          return;
        }
        run.nightIndex += 1;
        run.questionIndex = 0;
        const nextHandicap = pickCauchemarHandicap(run.handicap);
        run.handicap = nextHandicap;
        run.handicaps.push(nextHandicap);
        run.questions = buildCauchemarQuiz(run.nightIndex + 1);
        run.remainingMs = cauchemarSeconds(run.handicap) * 1000;
        run.answered = false;
        renderQuestion();
      });
      card.append(options, feedback, actions);
      actions.appendChild(nextBtn);
      wrap.appendChild(card);
      window.setTimeout(() => buttons[0]?.focus({ preventScroll: true }), 0);

      run!.questionStart = Date.now();
      run!.remainingMs = seconds * 1000;
      tick = setInterval(() => {
        if (!run || run.answered || !root?.isConnected) {
          if (!root?.isConnected) clearTimers();
          return;
        }
        const elapsed = Date.now() - run.questionStart;
        run.remainingMs = Math.max(0, seconds * 1000 - elapsed);
        const timerEl = wrap.querySelector('[data-cg-timer]');
        if (timerEl) timerEl.textContent = `${(run.remainingMs / 1000).toFixed(1)} s`;
        if (run.remainingMs <= 0) {
          run.answered = true;
          run.attempted += 1;
          clearTimers();
          buttons.forEach((b) => (b.disabled = true));
          buttons[stem.correct]?.classList.add('is-correct');
          feedback.className = 'nb-feedback is-bad';
          feedback.textContent = t('Temps écoulé. La vie est perdue.', 'Time is up. The life is lost.');
          announce(feedback.textContent, true);
          Audio.sfx('error');
          timeoutFinish = setTimeout(() => finishRun(false), 450);
        }
      }, 100);
    });
  };

  function startRun(): void {
    clearTimers();
    Audio.sfx('nightmare');
    const firstHandicap = pickCauchemarHandicap(null);
    run = {
      nightIndex: 0,
      questionIndex: 0,
      questions: buildCauchemarQuiz(1),
      handicaps: [firstHandicap],
      handicap: firstHandicap,
      score: 0,
      correct: 0,
      attempted: 0,
      nightsCleared: 0,
      answered: false,
      remainingMs: cauchemarSeconds(firstHandicap) * 1000,
      questionStart: Date.now(),
    };
    renderQuestion();
  }

  showSetup();
}
