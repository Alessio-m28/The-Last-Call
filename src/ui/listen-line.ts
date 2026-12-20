/**
 * v5.8 — LIGNE D'ÉCOUTE (interface autonome, chargée à la demande).
 * Menu → choix de la nuit (1–9) et du handicap → QCM dérivé des appels/indices
 * → score local top 10 et succès par handicap réussi. Clavier, tactile, aria-live.
 */
import '../v5_8_listenline.css';
import { announce } from '../core/a11y';
import { Audio } from '../core/audio';
import { getLocale, t } from '../core/i18n';
import { h } from '../core/util';
import {
  LISTEN_BASE_POINTS,
  LISTEN_HANDICAPS,
  LISTEN_NIGHTS,
  LISTEN_TOP_MAX,
  buildListenQuiz,
  listenHandicap,
  listenQuestionCount,
  pickListenText,
  type ListenHandicapId,
  type ListenQuestion,
} from '../data/listen-line';
import {
  completeListenRun,
  listenAnswerPoints,
  listenRankLabel,
  listenSeconds,
  loadListenStore,
  type ListenScoreEntry,
} from '../core/listen-line';

export interface ListenLineUiOptions {
  onExit: () => void;
  onAchievement?: (id: string) => void;
}

interface RunState {
  night: number;
  handicap: ListenHandicapId;
  questions: ListenQuestion[];
  index: number;
  correct: number;
  timeBonus: number;
  score: number;
  timeLimit: number;
  remainingMs: number;
  answered: boolean;
  journal: Array<{ index: number; ok: boolean; points: number }>;
}

export function renderListenLine(container: HTMLElement, opts: ListenLineUiOptions): void {
  let root: HTMLElement | null = null;
  let tickTimer: ReturnType<typeof setInterval> | null = null;
  let questionStart = 0;
  let run: RunState | null = null;
  let selectedNight = 9;
  let selectedHandicap: ListenHandicapId = 'sans_journal';

  function clearTick(): void {
    if (tickTimer !== null) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
  }

  function mount(builder: (wrap: HTMLElement) => void): void {
    clearTick();
    container.innerHTML = '';
    const screen = h('div', { class: 'screen listenline-screen', 'data-listenline-screen': '1' });
    const wrap = h('div', { class: 'listenline-wrap' });
    screen.appendChild(wrap);
    container.appendChild(screen);
    root = screen;
    builder(wrap);
    screen.focus?.();
  }

  function topbar(wrap: HTMLElement, onExit: () => void): void {
    wrap.appendChild(
      h('div', { class: 'listenline-topbar' }, [
        h('div', { class: 'listenline-brand' }, [
          h('span', { class: 'listenline-brand__title mono', text: t('LIGNE D’ÉCOUTE', 'LISTEN LINE') }),
          h('span', { class: 'listenline-brand__sub mono', text: 'THE LAST CALL — HORS PARCOURS' }),
        ]),
        (() => {
          const btn = h('button', { class: 'btn ghost small', type: 'button', 'data-ll-exit': '1', text: t('Quitter', 'Exit') });
          btn.addEventListener('click', () => {
            clearTick();
            onExit();
          });
          return btn;
        })(),
      ]),
    );
  }

  function scoreList(scores: ListenScoreEntry[], highlightAt = -1): HTMLElement {
    if (!scores.length) {
      return h('p', { class: 'listenline-empty', 'data-ll-scores-empty': '1', text: t('Aucun score enregistré pour l’instant. Terminez une nuit pour ouvrir le classement local.', 'No score recorded yet. Finish a night to open the local leaderboard.') });
    }
    const list = h('ol', { class: 'listenline-scores', 'data-ll-scores': '1', 'aria-label': t('Top 10 local', 'Local top 10') });
    scores.forEach((entry, idx) => {
      const nightMeta = LISTEN_NIGHTS.find((n) => n.night === entry.night);
      const hDef = listenHandicap(entry.handicap);
      const date = (() => {
        try {
          return new Date(entry.at).toLocaleDateString(getLocale() === 'en' ? 'en-GB' : 'fr-FR', { day: '2-digit', month: '2-digit' });
        } catch {
          return '';
        }
      })();
      list.appendChild(
        h('li', { class: `listenline-score${entry.at === highlightAt ? ' is-new' : ''}`, 'data-ll-score': String(idx), 'data-score-value': String(entry.score) }, [
          h('span', { class: 'listenline-score__rank mono', text: `#${idx + 1}` }),
          h('span', { text: `${t('Nuit', 'Night')} ${entry.night} — ${nightMeta ? pickListenText(nightMeta.title) : ''} · ${pickListenText(hDef.title)}${date ? ` · ${date}` : ''}` }),
          h('span', { class: 'listenline-score__score mono', text: `${entry.score} ${t('pts', 'pts')}` }),
        ]),
      );
    });
    return list;
  }

  function showSetup(): void {
    run = null;
    mount((wrap) => {
      topbar(wrap, opts.onExit);
      wrap.appendChild(
        h('div', { class: 'listenline-head' }, [
          h('h1', { text: t('Ligne d’écoute', 'Listen Line') }),
          h('p', {
            text: t(
              'Rejouez une nuit entière en QCM, avec un handicap choisi. Chaque écoute est tirée des appels et des indices existants. Un score local top 10 garde vos meilleures nuits, et chaque handicap réussi débloque son succès.',
              'Replay a whole night as a quiz, with a handicap of your choice. Each listen is drawn from existing calls and clues. A local top 10 keeps your best nights, and each completed handicap unlocks its achievement.',
            ),
          }),
        ]),
      );
      const nightSelect = h('select', { id: 'll-night', 'data-ll-night': '1', 'aria-label': t('Nuit à rejouer', 'Night to replay') }) as HTMLSelectElement;
      for (const meta of LISTEN_NIGHTS) {
        const count = listenQuestionCount(meta.night);
        nightSelect.appendChild(
          h('option', {
            value: String(meta.night),
            ...(meta.night === selectedNight ? { selected: 'selected' } : {}),
            text: t(`Nuit ${meta.night} — ${pickListenText(meta.title)} (${count} écoutes)`, `Night ${meta.night} — ${pickListenText(meta.title)} (${count} listens)`),
          }),
        );
      }
      nightSelect.addEventListener('change', () => {
        selectedNight = Number(nightSelect.value) || 1;
      });
      const handiBox = h('div', { class: 'listenline-handicaps', role: 'radiogroup', 'aria-label': t('Handicap choisi', 'Chosen handicap') });
      for (const def of LISTEN_HANDICAPS) {
        const inputId = `ll-handicap-${def.id}`;
        const input = h('input', {
          type: 'radio',
          name: 'll-handicap',
          id: inputId,
          value: def.id,
          ...(def.id === selectedHandicap ? { checked: 'checked' } : {}),
        }) as HTMLInputElement;
        input.addEventListener('change', () => {
          if (input.checked) selectedHandicap = def.id;
        });
        handiBox.appendChild(
          h('label', { class: 'listenline-handicap', for: inputId, 'data-ll-handicap': def.id }, [
            input,
            h('span', {}, [
              h('b', { text: pickListenText(def.title) }),
              h('small', { text: `${pickListenText(def.desc)} (+${def.bonus} ${t('pts', 'pts')})` }),
            ]),
          ]),
        );
      }
      const startBtn = h('button', {
        class: 'listenline-start',
        type: 'button',
        'data-ll-start': '1',
        text: t('Décrocher et commencer', 'Pick up and start'),
      });
      startBtn.addEventListener('click', () => {
        Audio.sfx('pickup');
        startRun(selectedNight, selectedHandicap);
      });
      wrap.appendChild(
        h('div', { class: 'listenline-setup-grid' }, [
          h('section', { class: 'listenline-card' }, [
            h('h2', { text: t('1. Choisissez la nuit', '1. Pick the night') }),
            h('label', { class: 'listenline-field', for: 'll-night' }, [h('span', { text: t('Nuit (1 à 9)', 'Night (1 to 9)') }), nightSelect]),
            h('h2', { text: t('2. Choisissez le handicap', '2. Pick the handicap') }),
            handiBox,
            h('div', { class: 'listenline-actions' }, [startBtn]),
          ]),
          h('section', { class: 'listenline-card' }, [
            h('h2', { text: t(`Top ${LISTEN_TOP_MAX} local`, `Local top ${LISTEN_TOP_MAX}`) }),
            scoreList(loadListenStore().scores),
          ]),
        ]),
      );
    });
  }

  function failRun(): void {
    clearTick();
    if (!run) return;
    run.answered = true;
    const failed = { night: run.night, handicap: run.handicap, index: run.index, total: run.questions.length, correct: run.correct };
    Audio.sfx('error');
    announce(t('Ligne coupée. Une seule chance : la nuit s’arrête ici.', 'Line cut. One chance only: the night stops here.'), true);
    mount((wrap) => {
      topbar(wrap, opts.onExit);
      wrap.appendChild(
        h('section', { class: 'listenline-card', 'data-ll-failed': '1', role: 'alert' }, [
          h('h2', { text: t('LIGNE COUPÉE', 'LINE CUT') }),
          h('p', { class: 'listenline-result-sub', text: t(`Handicap « une seule chance » : l’écoute ${failed.index + 1} sur ${failed.total} a mis fin à la nuit. Aucun score n’est enregistré.`, `“One chance” handicap: listen ${failed.index + 1} of ${failed.total} ended the night. No score is recorded.`) }),
          h('div', { class: 'listenline-result-grid' }, [
            h('div', { class: 'listenline-result-stat' }, [h('b', { text: `${failed.correct} / ${failed.total}` }), h('span', { text: t('ÉCOUTES JUSTES', 'CORRECT LISTENS') })]),
            h('div', { class: 'listenline-result-stat' }, [h('b', { text: `Nuit ${failed.night}` }), h('span', { text: t('NUIT CHOISIE', 'CHOSEN NIGHT') })]),
          ]),
          h('div', { class: 'listenline-actions' }, [
            (() => {
              const b = h('button', { class: 'listenline-start', type: 'button', 'data-ll-retry': '1', text: t('Réessayer', 'Try again') });
              b.addEventListener('click', () => startRun(failed.night, failed.handicap));
              return b;
            })(),
            (() => {
              const b = h('button', { class: 'listenline-ghost', type: 'button', 'data-ll-menu': '1', text: t('Changer de nuit ou de handicap', 'Change night or handicap') });
              b.addEventListener('click', () => showSetup());
              return b;
            })(),
          ]),
        ]),
      );
    });
  }

  function showResult(res: ReturnType<typeof completeListenRun>): void {
    const nightMeta = LISTEN_NIGHTS.find((n) => n.night === res.night);
    const def = listenHandicap(res.handicap);
    mount((wrap) => {
      topbar(wrap, opts.onExit);
      wrap.appendChild(
        h('section', { class: 'listenline-card', 'data-ll-done': '1' }, [
          h('h2', { text: t('NUIT TERMINÉE', 'NIGHT COMPLETE') }),
          h('p', { class: 'listenline-result-score mono', 'data-ll-final-score': '1', text: `${res.score} ${t('pts', 'pts')}` }),
          h('p', {
            class: 'listenline-result-sub',
            text: t(
              `Nuit ${res.night} — ${nightMeta ? pickListenText(nightMeta.title) : ''} · Handicap : ${pickListenText(def.title)} · ${res.rank >= 0 ? `rang ${listenRankLabel(res.rank)} du top ${LISTEN_TOP_MAX}` : `hors du top ${LISTEN_TOP_MAX}`} · succès « ${pickListenText(def.title)} » validé.`,
              `Night ${res.night} — ${nightMeta ? pickListenText(nightMeta.title) : ''} · Handicap: ${pickListenText(def.title)} · ${res.rank >= 0 ? `rank ${listenRankLabel(res.rank)} in the top ${LISTEN_TOP_MAX}` : `outside the top ${LISTEN_TOP_MAX}`} · achievement “${pickListenText(def.title)}” completed.`,
            ),
          }),
          h('div', { class: 'listenline-result-grid' }, [
            h('div', { class: 'listenline-result-stat' }, [h('b', { text: `${res.correct} / ${res.total}` }), h('span', { text: t('ÉCOUTES JUSTES', 'CORRECT LISTENS') })]),
            h('div', { class: 'listenline-result-stat' }, [h('b', { text: `${res.correct * LISTEN_BASE_POINTS}` }), h('span', { text: t('POINTS DE BASE', 'BASE POINTS') })]),
            h('div', { class: 'listenline-result-stat' }, [h('b', { text: `+${res.timeBonus}` }), h('span', { text: t('BONUS DE TEMPS', 'TIME BONUS') })]),
            h('div', { class: 'listenline-result-stat' }, [h('b', { text: `+${res.handicapBonus}` }), h('span', { text: t('BONUS HANDICAP', 'HANDICAP BONUS') })]),
          ]),
          h('h2', { text: t(`Top ${LISTEN_TOP_MAX} local`, `Local top ${LISTEN_TOP_MAX}`) }),
          scoreList(res.scores, res.rank >= 0 ? res.scores[res.rank]?.at ?? -1 : -1),
          h('div', { class: 'listenline-actions' }, [
            (() => {
              const b = h('button', { class: 'listenline-start', type: 'button', 'data-ll-again': '1', text: t('Rejouer', 'Play again') });
              b.addEventListener('click', () => showSetup());
              return b;
            })(),
          ]),
        ]),
      );
    });
  }

  function finishRun(): void {
    clearTick();
    if (!run) return;
    run.answered = true;
    const completed = completeListenRun({ night: run.night, handicap: run.handicap, correct: run.correct, total: run.questions.length, timeBonus: run.timeBonus });
    Audio.sfx('chime');
    announce(
      t(`Nuit terminée : ${completed.score} points, ${completed.correct} sur ${completed.total}.`, `Night complete: ${completed.score} points, ${completed.correct} of ${completed.total}.`),
    );
    opts.onAchievement?.(completed.achievementId);
    showResult(completed);
  }

  function renderQuestion(): void {
    if (!run) return;
    const q = run.questions[run.index];
    if (!q) {
      finishRun();
      return;
    }
    const def = listenHandicap(run.handicap);
    const total = run.questions.length;
    const current = run.index;
    mount((wrap) => {
      topbar(wrap, () => {
        clearTick();
        opts.onExit();
      });
      wrap.appendChild(
        h('div', { class: 'listenline-run-head' }, [
          h('div', { class: 'listenline-run-meta mono', 'data-ll-progress': '1' }, [
            h('span', { text: `${t('ÉCOUTE', 'LISTEN')} ${current + 1} / ${total}` }),
            h('span', { class: 'listenline-tag', text: pickListenText(def.title) }),
            h('span', { text: `${run!.score} ${t('pts', 'pts')}` }),
          ]),
          h('span', { class: 'mono small dim', text: `${t('NUIT', 'NIGHT')} ${run!.night}` }),
        ]),
      );
      const timerWrap = h('div', { class: 'listenline-timer', 'data-ll-timer': '1', 'data-ll-limit': String(run!.timeLimit), role: 'timer', 'aria-label': t('Temps restant', 'Time left') }, [
        h('div', { class: 'listenline-timer__bar', 'aria-hidden': 'true' }, [h('i', { 'data-ll-bar': '1' })]),
        h('span', { class: 'listenline-timer__secs mono', 'data-ll-secs': '1', text: `${Math.ceil(run!.remainingMs / 1000)} s` }),
      ]);
      const feedbackEl = h('div', { class: 'listenline-feedback', 'data-ll-feedback': '1', role: 'status', 'aria-live': 'polite' });
      const nextBtn = h('button', {
        class: 'listenline-next',
        type: 'button',
        'data-ll-next': '1',
        hidden: 'hidden',
        text: current + 1 >= total ? t('Voir le résultat', 'See the result') : t('Écoute suivante', 'Next listen'),
      }) as HTMLButtonElement;
      nextBtn.addEventListener('click', () => {
        if (!run) return;
        if (run.index + 1 >= run.questions.length) finishRun();
        else {
          run.index += 1;
          run.answered = false;
          renderQuestion();
        }
      });

      const optionsEl = h('div', { class: 'listenline-options', role: 'group', 'aria-label': t('Propositions', 'Choices') });
      const optionBtns: HTMLButtonElement[] = [];
      const letters = ['A', 'B', 'C'];
      q.options.forEach((label, i) => {
        const btn = h('button', { class: 'listenline-option', type: 'button', 'data-ll-option': String(i), 'aria-label': `${letters[i] ?? i + 1}. ${label}` }, [
          h('span', { class: 'listenline-option__key mono', 'aria-hidden': 'true', text: letters[i] ?? String(i + 1) }),
          h('span', { text: label }),
        ]) as HTMLButtonElement;
        btn.addEventListener('click', () => choose(i));
        optionBtns.push(btn);
        optionsEl.appendChild(btn);
      });

      const card = h('section', { class: 'listenline-card listenline-layout', 'data-ll-question': q.id, 'data-ll-index': String(current) }, [
        h('div', {}, [
          h('div', { class: 'listenline-question' }, [
            h('p', { class: 'listenline-excerpt', text: q.excerpt }),
            run!.handicap !== 'sans_sous_titres' ? h('p', { class: 'listenline-subtitle', 'data-ll-subtitle': '1', text: q.subtitle }) : null,
            h('p', { class: 'listenline-prompt', text: q.prompt }),
            optionsEl,
            feedbackEl,
            nextBtn,
          ]),
        ]),
        run!.handicap !== 'sans_journal'
          ? h('aside', { class: 'listenline-journal', 'data-ll-journal': '1', 'aria-label': t('Carnet de nuit', 'Night notebook') }, [buildJournal()])
          : h('aside', { class: 'listenline-journal', 'data-ll-journal-hidden': '1', 'aria-label': t('Carnet masqué', 'Notebook hidden') }, [
              h('h3', { text: t('CARNET MASQUÉ', 'NOTEBOOK HIDDEN') }),
              h('p', { class: 'listenline-journal__none', text: t('Handicap « sans journal » : le suivi des écoutes précédentes est caché.', '“No notebook” handicap: previous listens are hidden.') }),
            ]),
      ]);
      wrap.appendChild(timerWrap);
      wrap.appendChild(card);

      function buildJournal(): HTMLElement {
        const aside = h('aside', { class: 'listenline-journal', 'data-ll-journal': '1', 'aria-label': t('Carnet de nuit', 'Night notebook') });
        aside.appendChild(h('h3', { text: t('CARNET DE NUIT', 'NIGHT NOTEBOOK') }));
        if (!run || run.journal.length === 0) {
          aside.appendChild(h('p', { class: 'listenline-journal__none', text: t('Les écoutes précédentes s’inscriront ici.', 'Previous listens will be written here.') }));
          return aside;
        }
        const ol = h('ol');
        for (const row of run.journal) {
          ol.appendChild(h('li', { class: row.ok ? 'ok' : 'bad', text: `${t('Écoute', 'Listen')} ${row.index + 1} — ${row.ok ? `✓ +${row.points}` : '✗'}` }));
        }
        aside.appendChild(ol);
        return aside;
      }

      function updateTimerUi(): void {
        if (!run) return;
        const rem = Math.max(0, run.remainingMs);
        const totalMs = run.timeLimit * 1000;
        const pct = Math.max(0, Math.min(100, (rem / totalMs) * 100));
        const bar = timerWrap.querySelector('[data-ll-bar]') as HTMLElement | null;
        if (bar) bar.style.width = `${pct}%`;
        const secs = timerWrap.querySelector('[data-ll-secs]') as HTMLElement | null;
        if (secs) secs.textContent = `${Math.ceil(rem / 1000)} s`;
        timerWrap.classList.toggle('is-low', rem <= 5000);
      }

      function choose(picked: number): void {
        if (!run || run.answered) return;
        run.answered = true;
        clearTick();
        const elapsed = Date.now() - questionStart;
        run.remainingMs = Math.max(0, run.remainingMs - elapsed);
        const ok = picked === q.correct;
        let points = 0;
        if (ok) {
          points = listenAnswerPoints(run.remainingMs);
          run.correct += 1;
          run.timeBonus += points - LISTEN_BASE_POINTS;
          run.score += points;
        }
        run.journal.push({ index: current, ok, points });
        optionBtns.forEach((btn, i) => {
          btn.disabled = true;
          if (i === q.correct) btn.classList.add('is-correct');
          if (i === picked && !ok) btn.classList.add('is-wrong');
        });
        nextBtn.hidden = false;
        if (ok) {
          Audio.sfx('click');
          feedbackEl.className = 'listenline-feedback is-ok';
          feedbackEl.textContent = `${t('Bonne écoute', 'Correct')} : +${points} ${t('pts', 'pts')}. ${q.explanation}`;
          announce(`${t('Bonne écoute', 'Correct')}. +${points} ${t('points', 'points')}.`);
        } else {
          feedbackEl.className = 'listenline-feedback is-bad';
          feedbackEl.textContent = `${run.handicap === 'une_seule_chance' ? t('Mauvaise écoute. La ligne se coupe.', 'Wrong listen. The line cuts.') : t('Mauvaise écoute.', 'Wrong listen.')} ${q.explanation}`;
          if (run.handicap === 'une_seule_chance') {
            optionBtns.forEach((b) => (b.disabled = true));
            nextBtn.hidden = true;
            announce(feedbackEl.textContent, true);
            window.setTimeout(() => failRun(), 900);
            return;
          }
          Audio.sfx('error');
          announce(feedbackEl.textContent);
        }
        updateTimerUi();
        renderJournalNow();
      }

      function renderJournalNow(): void {
        const old = card.querySelector('[data-ll-journal]');
        if (!old || !run) return;
        const holder = old as HTMLElement;
        holder.innerHTML = '';
        holder.appendChild(h('h3', { text: t('CARNET DE NUIT', 'NIGHT NOTEBOOK') }));
        const ol = h('ol');
        for (const row of run.journal) {
          ol.appendChild(h('li', { class: row.ok ? 'ok' : 'bad', text: `${t('Écoute', 'Listen')} ${row.index + 1} — ${row.ok ? `✓ +${row.points}` : '✗'}` }));
        }
        holder.appendChild(ol);
      }

      // Minuterie réelle : le temps continue de descendre tant que la question n'est pas répondue.
      questionStart = Date.now();
      run!.remainingMs = run!.timeLimit * 1000;
      updateTimerUi();
      clearTick();
      tickTimer = setInterval(() => {
        if (!run || run.answered || !root?.isConnected) {
          if (!root?.isConnected) clearTick();
          return;
        }
        const elapsed = Date.now() - questionStart;
        run.remainingMs = Math.max(0, run.timeLimit * 1000 - elapsed);
        updateTimerUi();
        if (run.remainingMs <= 0) {
          clearTick();
          run.answered = true;
          optionBtns.forEach((btn, i) => {
            btn.disabled = true;
            if (i === q.correct) btn.classList.add('is-correct');
          });
          run.journal.push({ index: current, ok: false, points: 0 });
          if (run.handicap === 'une_seule_chance') {
            feedbackEl.className = 'listenline-feedback is-bad';
            feedbackEl.textContent = t('Temps écoulé. La ligne se coupe.', 'Time is up. The line cuts.');
            announce(feedbackEl.textContent, true);
            window.setTimeout(() => failRun(), 600);
            return;
          }
          feedbackEl.className = 'listenline-feedback is-bad';
          feedbackEl.textContent = `${t('Temps écoulé.', 'Time is up.')} ${q.explanation}`;
          nextBtn.hidden = false;
          Audio.sfx('error');
          announce(`${t('Temps écoulé.', 'Time is up.')} ${q.explanation}`);
          renderJournalNow();
        }
      }, 100);
    });
  }

  function startRun(night: number, handicap: ListenHandicapId): void {
    clearTick();
    const questions = buildListenQuiz(night);
    if (!questions.length) return;
    run = {
      night,
      handicap,
      questions,
      index: 0,
      correct: 0,
      timeBonus: 0,
      score: 0,
      timeLimit: listenSeconds(handicap),
      remainingMs: listenSeconds(handicap) * 1000,
      answered: false,
      journal: [],
    };
    renderQuestion();
  }

  showSetup();
  void getLocale;
}
