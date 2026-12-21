/**
 * v6.0 — NOUVELLE PARTIE + (interface autonome, chargée à la demande).
 * Onze nuits (1 à 11), trois questions par nuit, appels déjà entendus
 * signalés, score de maîtrise par nuit et top 10 local. Sauvegarde séparée
 * `tlc.ngplus.v1` : la course en cours reprend au rechargement, même hors ligne.
 */
import '../v5_8_listenline.css';
import '../v5_9_nuitblanche.css';
import '../v6_ngplus.css';
import { announce } from '../core/a11y';
import { Audio } from '../core/audio';
import { getLocale, t } from '../core/i18n';
import { h } from '../core/util';
import {
  NGPLUS_NIGHTS,
  NGPLUS_NIGHTS_COUNT,
  NGPLUS_QUESTIONS_PER_NIGHT,
  buildNgPlusQuiz,
} from '../data/ngplus';
import type { ListenQuestion } from '../data/listen-line';
import {
  completeNgPlusNight,
  emptyNgPlusStore,
  finishNgPlusRun,
  heardCallIds,
  loadNgPlusStore,
  newNgPlusRun,
  ngPlusAchievementIds,
  nightCorrectCount,
  recordNgPlusAnswer,
  saveNgPlusStore,
  type NgPlusRunState,
  type NgPlusScoreEntry,
  type NgPlusStore,
} from '../core/ngplus';

export interface NgPlusUiOptions {
  onExit: () => void;
  onAchievement?: (id: string) => void;
}

function nightMeta(index: number): { night: number; title: string } {
  const meta = NGPLUS_NIGHTS[index];
  const en = getLocale() === 'en';
  return { night: meta?.night ?? index + 1, title: meta ? (en ? meta.title.en : meta.title.fr) : '' };
}

export function renderNgPlus(container: HTMLElement, opts: NgPlusUiOptions): void {
  let root: HTMLElement | null = null;
  let store: NgPlusStore = loadNgPlusStore();
  // Reprise : une réponse en cours non validée par « écoute suivante » est rejouée sans être comptée deux fois.
  let run: NgPlusRunState | null = store.run ? { ...store.run, answered: false } : null;
  let heard = heardCallIds();
  let currentQuestions: ListenQuestion[] = [];
  let lastFeedback = '';

  const persist = (): void => {
    store = { ...store, run };
    saveNgPlusStore(store);
  };

  const mount = (builder: (wrap: HTMLElement) => void): void => {
    container.innerHTML = '';
    const screen = h('div', { class: 'screen listenline-screen ngplus-screen', 'data-ngplus-screen': '1', role: 'main', 'aria-label': t('Nouvelle partie +', 'New Game +') });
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
          h('span', { class: 'listenline-brand__title mono', text: t('NOUVELLE PARTIE +', 'NEW GAME +') }),
          h('span', { class: 'listenline-brand__sub mono', text: t('THE LAST CALL — 11 NUITS, CONNAISSANCES ACQUISES', 'THE LAST CALL — 11 NIGHTS, KNOWLEDGE KEPT') }),
        ]),
        (() => {
          const btn = h('button', { class: 'btn ghost small', type: 'button', 'data-np-exit': '1', text: t('Quitter', 'Exit') });
          btn.addEventListener('click', () => {
            Audio.sfx('click');
            opts.onExit();
          });
          return btn;
        })(),
      ]),
    );
  };

  const masteryGrid = (): HTMLElement => {
    const grid = h('div', { class: 'np-mastery-grid', 'data-np-mastery-grid': '1' });
    for (let n = 1; n <= NGPLUS_NIGHTS_COUNT; n++) {
      const meta = nightMeta(n - 1);
      const pct = store.masteryByNight[String(n)] ?? 0;
      grid.appendChild(
        h('div', { class: `np-mastery-card${pct >= 100 ? ' is-full' : pct > 0 ? ' is-partial' : ''}`, 'data-np-mastery': String(n), 'data-mastery': String(pct) }, [
          h('span', { class: 'np-mastery-night mono', text: `N${n}` }),
          h('span', { class: 'np-mastery-title', text: meta.title }),
          h('b', { class: 'np-mastery-pct mono', text: `${pct} %` }),
        ]),
      );
    }
    return grid;
  };

  const scoreList = (scores: NgPlusScoreEntry[], highlightAt = -1): HTMLElement => {
    if (!scores.length) {
      return h('p', { class: 'listenline-empty', 'data-np-scores-empty': '1', text: t('Aucun score enregistré. Terminez une Nouvelle partie + pour ouvrir le classement local.', 'No score recorded yet. Finish a New Game + run to open the local leaderboard.') });
    }
    const list = h('ol', { class: 'nb-scores', 'data-np-scores': '1', 'aria-label': t('Top 10 local Nouvelle partie +', 'New Game + local top 10') });
    scores.forEach((entry, idx) => {
      list.appendChild(
        h('li', { class: `nb-score${entry.at === highlightAt ? ' is-new' : ''}`, 'data-np-score': String(idx), 'data-score-value': String(entry.score), 'data-mastery-value': String(entry.mastery) }, [
          h('span', { class: 'nb-score__rank mono', text: `#${idx + 1}` }),
          h('span', { class: 'nb-score__score mono', text: `${entry.score} ${t('PTS', 'PTS')}` }),
          h('span', { class: 'nb-score__meta mono', text: `${entry.mastery} % ${t('MAÎTRISE', 'MASTERY')} · ${entry.nightsCleared} / ${NGPLUS_NIGHTS_COUNT} ${t('NUITS', 'NIGHTS')}` }),
        ]),
      );
    });
    return list;
  };

  const renderIntro = (): void => {
    mount((wrap) => {
      topbar(wrap);
      wrap.appendChild(
        h('div', { class: 'listenline-head' }, [
          h('h1', { text: t('Nouvelle partie +', 'New Game +') }),
          h('p', {
            text: t(
              'Rejouez les onze nuits (nuits 1 à 11) avec les connaissances acquises. Trois écoutes par nuit, sans vie unique : chaque nuit rend un score de maîtrise de 0 à 100 % et le score global entre dans un classement local top 10. Les appels déjà entendus sont signalés.',
              'Replay all eleven nights (Nights 1 to 11) with the knowledge you have acquired. Three listens per night, no single life: each night yields a mastery score from 0 to 100%, and the overall score enters a local top 10. Calls you have already heard are flagged.',
            ),
          }),
        ]),
      );
      wrap.appendChild(
        h('div', { class: 'nb-card', 'data-np-rules': '1' }, [
          h('div', { class: 'nb-head' }, [
            h('h2', { style: 'margin:0', text: t('Connaissances acquises', 'Knowledge kept') }),
            h('div', { class: 'nb-meters' }, [
              h('span', { class: 'nb-meter mono', text: t('11 NUITS', '11 NIGHTS') }),
              h('span', { class: 'nb-meter mono', text: t('33 ÉCOUTES', '33 LISTENS') }),
              h('span', { class: 'nb-meter mono', text: t('100 PTS / BONNE RÉPONSE', '100 PTS / CORRECT ANSWER') }),
              h('span', { class: 'nb-meter mono', text: t('+100 PAR NUIT PARFAITE', '+100 PER PERFECT NIGHT') }),
            ]),
          ]),
          h('ul', { class: 'nb-rules-list' }, [
            h('li', { text: t('Chaque nuit : 3 questions, 0 à 100 % de maîtrise.', 'Each night: 3 questions, 0 to 100% mastery.') }),
            h('li', { text: t('Un appel déjà entendu (Dossier, nuit 0, nuits 8 à 11) porte le badge « DÉJÀ ENTENDU ».', 'A call you have already heard (Dossier, Night 0, Nights 8 to 11) carries the “ALREADY HEARD” badge.') }),
            h('li', { text: t('Sauvegarde séparée tlc.ngplus.v1 : la course reprend après rechargement, même hors ligne.', 'Separate save tlc.ngplus.v1: the run resumes after reload, even offline.') }),
            h('li', { text: t('Meilleur score et meilleure maîtrise conservés ; top 10 local.', 'Best score and best mastery kept; local top 10.') }),
          ]),
          h('div', { class: 'nb-actions' }, [
            (() => {
              const b = h('button', { class: 'btn primary', type: 'button', 'data-np-start': '1', text: run ? t('Reprendre la Nouvelle partie +', 'Resume New Game +') : t('Commencer la Nouvelle partie +', 'Start New Game +') });
              b.addEventListener('click', () => {
                Audio.sfx('click');
                startOrResume();
              });
              return b;
            })(),
          ]),
        ]),
      );
      wrap.appendChild(
        h('div', { class: 'nb-card', style: 'margin-top:16px' }, [
          h('h2', { style: 'margin:0 0 8px', text: t('Maîtrise par nuit', 'Mastery per night') }),
          h('p', { class: 'mono small', 'data-np-best-mastery': String(store.bestMastery), text: `${t('MEILLEURE MAÎTRISE', 'BEST MASTERY')} ${store.bestMastery} % · ${t('MEILLEUR SCORE', 'BEST SCORE')} ${store.bestScore}` }),
          masteryGrid(),
        ]),
      );
      wrap.appendChild(
        h('div', { class: 'nb-card', style: 'margin-top:16px' }, [
          h('h2', { style: 'margin:0 0 4px', text: t('Classement local — top 10', 'Local leaderboard — top 10') }),
          scoreList(store.scores),
        ]),
      );
      window.setTimeout(() => (root?.querySelector('[data-np-start]') as HTMLElement | null)?.focus({ preventScroll: true }), 0);
    });
  };

  const startOrResume = (): void => {
    heard = heardCallIds();
    if (!run) {
      run = newNgPlusRun();
      store = { ...store, run };
      saveNgPlusStore(store);
    } else {
      run = { ...run, answered: false };
    }
    renderQuestion();
  };

  const finishRun = (): void => {
    if (!run) return;
    const res = finishNgPlusRun(run, store);
    store = res.store;
    run = null;
    persist();
    Audio.sfx('chime');
    for (const id of ngPlusAchievementIds(store)) opts.onAchievement?.(id);
    renderResult(res.entry, res.rank);
  };

  const renderResult = (entry: NgPlusScoreEntry, rank: number): void => {
    mount((wrap) => {
      topbar(wrap);
      wrap.appendChild(
        h('div', { class: 'listenline-head' }, [
          h('h1', { 'data-np-result-title': 'done', text: t('Onze nuits rejouées', 'Eleven nights replayed') }),
          h('p', { text: t('La Nouvelle partie + est terminée. Le score de maîtrise par nuit et le score global sont enregistrés dans le classement local.', 'The New Game + run is over. Per-night mastery and overall score are saved in the local leaderboard.') }),
        ]),
      );
      wrap.appendChild(
        h('div', { class: 'nb-card', 'data-np-result': '1' }, [
          h('div', { class: 'nb-head' }, [
            h('h2', { style: 'margin:0', text: t('Résultat de la maîtrise', 'Mastery result') }),
            h('div', { class: 'nb-meters' }, [
              h('span', { class: 'nb-meter mono', 'data-np-final-score': String(entry.score), text: `${entry.score} ${t('PTS', 'PTS')}` }),
              h('span', { class: 'nb-meter mono', 'data-np-final-mastery': String(entry.mastery), text: `${entry.mastery} % ${t('MAÎTRISE', 'MASTERY')}` }),
              h('span', { class: 'nb-meter mono', 'data-np-final-nights': String(entry.nightsCleared), text: `${entry.nightsCleared} / ${NGPLUS_NIGHTS_COUNT} ${t('NUITS', 'NIGHTS')}` }),
              h('span', { class: 'nb-meter mono', text: rank >= 0 ? `${t('RANG', 'RANK')} #${rank + 1}` : t('HORS TOP 10', 'OUTSIDE TOP 10') }),
            ]),
          ]),
          h('p', { class: 'nb-result', 'data-np-rank': String(rank + 1), text: `${entry.correct} / ${entry.total} ${t('bonnes réponses', 'correct answers')}` }),
          h('div', { class: 'np-mastery-grid-wrap' }, [masteryGrid()]),
          h('div', { class: 'nb-actions' }, [
            (() => {
              const b = h('button', { class: 'btn primary', type: 'button', 'data-np-replay': '1', text: t('Rejouer la Nouvelle partie +', 'Replay New Game +') });
              b.addEventListener('click', () => {
                Audio.sfx('click');
                run = null;
                startOrResume();
              });
              return b;
            })(),
            (() => {
              const b = h('button', { class: 'btn ghost', type: 'button', 'data-np-menu': '1', text: t('Retour au menu', 'Back to menu') });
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
          scoreList(store.scores, entry.at),
        ]),
      );
      announce(t(`Nouvelle partie + terminée, ${entry.score} points, ${entry.mastery} % de maîtrise.`, `New Game + complete, ${entry.score} points, ${entry.mastery}% mastery.`), true);
      window.setTimeout(() => (root?.querySelector('[data-np-replay]') as HTMLElement | null)?.focus({ preventScroll: true }), 0);
    });
  };

  const renderQuestion = (): void => {
    if (!run) {
      renderIntro();
      return;
    }
    const meta = nightMeta(run.nightIndex);
    currentQuestions = buildNgPlusQuiz(meta.night);
    if (!currentQuestions.length) {
      renderIntro();
      return;
    }
    const qIndex = Math.min(Math.max(0, run.questionIndex), currentQuestions.length - 1);
    const question = currentQuestions[qIndex];
    const runNow = run;
    mount((wrap) => {
      topbar(wrap);
      wrap.appendChild(
        h('div', { class: 'listenline-head' }, [
          h('h1', { text: t(`Nuit ${meta.night} — ${meta.title}`, `Night ${meta.night} — ${meta.title}`) }),
          h('p', { text: t('Répondez aux trois écoutes de la nuit. Les appels déjà entendus sont signalés ; le score de maîtrise tombe à la fin de chaque nuit.', 'Answer the three listens of the night. Calls already heard are flagged; the mastery score lands at the end of each night.') }),
        ]),
      );
      const card = h('div', { class: 'nb-card np-card', 'data-np-question': '1' });
      card.appendChild(
        h('div', { class: 'nb-head' }, [
          h('h2', { style: 'margin:0', text: `${t('Écoute', 'Listen')} ${qIndex + 1} / ${NGPLUS_QUESTIONS_PER_NIGHT}` }),
          h('div', { class: 'nb-meters' }, [
            h('span', { class: 'nb-meter mono', text: `${t('NUIT', 'NIGHT')} ${meta.night} / ${NGPLUS_NIGHTS_COUNT}` }),
            h('span', { class: 'nb-meter mono', 'data-np-score': '1', text: `${runNow.score} ${t('PTS', 'PTS')}` }),
            h('span', { class: 'nb-meter mono', 'data-np-night-correct': '1', text: `${t('JUSTES', 'CORRECT')} ${nightCorrectCount(runNow)} / ${NGPLUS_QUESTIONS_PER_NIGHT}` }),
          ]),
        ]),
      );
      const isHeard = heard.has(question.callId);
      card.appendChild(
        h('div', { class: 'np-call-badge-row' }, [
          h('span', { class: 'np-call-badge mono', text: `${t('APPEL', 'CALL')} ${question.callId}` }),
          isHeard
            ? h('span', { class: 'np-heard mono', 'data-np-heard': '1', text: t('✓ DÉJÀ ENTENDU', '✓ ALREADY HEARD') })
            : h('span', { class: 'np-new mono', 'data-np-heard': '0', text: t('NOUVEAU POUR VOUS', 'NEW TO YOU') }),
        ]),
      );
      card.appendChild(h('blockquote', { class: 'listen-excerpt', text: question.excerpt }));
      card.appendChild(h('p', { class: 'listen-prompt', text: question.prompt }));
      const feedback = h('p', { class: 'nb-feedback', 'data-np-feedback': '1', 'aria-live': 'polite', text: lastFeedback });
      const nextBtn = h('button', { class: 'btn primary', type: 'button', 'data-np-next': '1', text: qIndex + 1 >= NGPLUS_QUESTIONS_PER_NIGHT ? (meta.night >= NGPLUS_NIGHTS_COUNT ? t('Voir le résultat ▸', 'See the result ▸') : t('Nuit suivante ▸', 'Next night ▸')) : t('Écoute suivante ▸', 'Next listen ▸') }) as HTMLButtonElement;
      nextBtn.hidden = true;
      const options = h('div', { class: 'listen-options np-options' });
      const buttons: HTMLButtonElement[] = [];
      question.options.forEach((label, i) => {
        const btn = h('button', { class: 'listen-option np-option', type: 'button', 'data-np-option': String(i), text: label }) as HTMLButtonElement;
        btn.addEventListener('click', () => {
          if (runNow.answered) return;
          const correct = i === question.correct;
          runNow.answered = true;
          run = recordNgPlusAnswer(runNow, question.id, correct);
          buttons.forEach((b) => (b.disabled = true));
          buttons[question.correct]?.classList.add('is-correct');
          if (!correct) btn.classList.add('is-bad');
          feedback.className = `nb-feedback ${correct ? 'is-ok' : 'is-bad'}`;
          lastFeedback = correct
            ? `${t('Juste.', 'Correct.')} ${question.explanation}`
            : `${t('Faux.', 'Wrong.')} ${t('La bonne réponse est :', 'The right answer is:')} ${question.options[question.correct]}`;
          feedback.textContent = lastFeedback;
          Audio.sfx(correct ? 'click' : 'error');
          announce(feedback.textContent, !correct);
          nextBtn.hidden = false;
          nextBtn.focus({ preventScroll: true });
        });
        buttons.push(btn);
        options.appendChild(btn);
      });
      nextBtn.addEventListener('click', () => {
        if (!run) return;
        Audio.sfx('click');
        lastFeedback = '';
        if (run.questionIndex + 1 >= NGPLUS_QUESTIONS_PER_NIGHT) {
          const done = completeNgPlusNight(run);
          run = { ...done.run, nightIndex: run.nightIndex + 1, questionIndex: 0, answered: false };
          persist();
          if (run.nightIndex >= NGPLUS_NIGHTS_COUNT) {
            run = { ...run, nightIndex: NGPLUS_NIGHTS_COUNT - 1 };
            finishRun();
            return;
          }
          renderQuestion();
          return;
        }
        run = { ...run, questionIndex: run.questionIndex + 1, answered: false };
        persist();
        renderQuestion();
      });
      card.append(options, feedback, h('div', { class: 'nb-actions' }, [nextBtn]));
      wrap.appendChild(card);
      window.setTimeout(() => buttons[0]?.focus({ preventScroll: true }), 0);
    });
  };

  if (run) renderQuestion();
  else renderIntro();
}
