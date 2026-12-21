/**
 * v6.4 — NUIT 13 « LA RELÈVE » (interface chargée à la demande).
 *
 * Six appels, six indices, deux nouveaux lieux, une piste qui s'appuie sur les
 * trois indices cachés de la Deuxième écoute, et le mode Doute : suivre la
 * rumeur du relais fait perdre la piste et change le dialogue, mais il est
 * possible de revenir sur la déduction. Sauvegarde séparée `tlc.night13.v1`.
 */
import '../v6_4_night13.css';
import { Audio } from '../core/audio';
import { ensureContentDictionary, getLocale, t } from '../core/i18n';
import { emptyNight13State, loadNight13State, saveNight13State, type Night13State } from '../core/night13';
import { secondListenEndingReady } from '../core/second-listen';
import { loadPlateauState, markPlateauDoubtCorrected, recordPlateau } from '../core/plateau';
import { profileGet } from '../core/profile';
import type { Settings } from '../core/types';
import { h } from '../core/util';
import {
  NIGHT13_BRIEFING,
  NIGHT13_CALLS,
  NIGHT13_CLUE_COUNT,
  NIGHT13_CLUES,
  NIGHT13_META,
  night13Node,
  type Night13Call,
  type Night13Choice,
  type Night13Text,
} from '../data/night13';
import { button } from './common';

export interface Night13Options {
  settings: Settings;
  onExit: () => void;
  onAchievement?: (id: string) => void;
  onComplete?: () => string | void | Promise<string | void>;
}

const WHO: Record<string, [string, string]> = {
  vous: ['VOUS', 'YOU'],
  appelant: ['APPELANT', 'CALLER'],
  standard: ['LE STANDARD', 'THE SWITCHBOARD'],
  systeme: ['SYSTÈME', 'SYSTEM'],
};

const TAGS: Record<string, [string, string]> = {
  lire: ['LIRE', 'READ'],
  ferme: ['FERME', 'FIRM'],
  ecoute: ['ÉCOUTE', 'LISTEN'],
  presse: ['PRESSE', 'RUSH'],
  noter: ['NOTER', 'NOTE'],
  suivre: ['SUIVRE', 'FOLLOW'],
  verifier: ['VÉRIFIER', 'CHECK'],
  revenir: ['REVENIR', 'STEP BACK'],
  continuer: ['CONTINUER', 'CONTINUE'],
  doux: ['DOUX', 'GENTLE'],
  question: ['QUESTION', 'QUESTION'],
  releve: ['RELÈVE', 'RELIEF'],
  corriger: ['RÉPARER', 'REPAIR'],
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function readEndings(): string[] {
  try {
    const raw = profileGet('tlc.endings');
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export async function renderNight13(host: HTMLElement, opts: Night13Options): Promise<void> {
  await ensureContentDictionary();
  const pick = (value: Night13Text): string => (getLocale() === 'en' ? value.en : value.fr);
  const whoLabel = (who: string): string => {
    const row = WHO[who];
    return row ? t(row[0], row[1]) : who.toUpperCase();
  };
  Audio.init(opts.settings);
  Audio.music('menu');
  Audio.setNight(13);
  Audio.ambience_('night');
  Audio.setRain(true);

  host.innerHTML = '';
  let st: Night13State = loadNight13State();
  let pendingAwards: string[] | null = null;
  let completionRequested = false;
  let completionMsg = '';
  const hiddenReady = (): boolean => secondListenEndingReady();

  let liveRegion: HTMLElement | null = null;
  const root = h('div', {
    class: 'night0 n13-root',
    role: 'main',
    'data-night13-screen': '1',
    'aria-label': t('Nuit 13 — La relève', 'Night 13 — The Relief'),
  });
  host.appendChild(root);

  const persist = (): void => {
    st = saveNight13State(st);
  };

  const announce = (text: string): void => {
    if (liveRegion) liveRegion.textContent = text;
  };

  const exit = (): void => {
    Audio.sfx('click');
    opts.onExit();
  };

  const startFresh = (): void => {
    Audio.setNight(13);
    Audio.ambience_('night');
    Audio.setRain(true);
    const fresh = emptyNight13State();
    fresh.started = true;
    fresh.stage = 'briefing';
    fresh.callIndex = 0;
    fresh.nodeId = null;
    fresh.startedAt = Date.now();
    st = fresh;
    pendingAwards = null;
    completionRequested = false;
    completionMsg = '';
    persist();
    render();
  };

  const topbar = (): HTMLElement =>
    h('div', { class: 'n0-top' }, [
      h('div', { class: 'n0-brand' }, [
        h('span', { class: 'n0-brand__title', text: 'THE LAST CALL' }),
        h('span', { class: 'n0-brand__sub mono', text: t('NUIT 13 — LA RELÈVE', 'NIGHT 13 — THE RELIEF') }),
      ]),
      h('div', { class: 'n0-top__right' }, [
        h('span', { class: 'n0-separate mono', 'data-night13-separate': '1', text: t('SAUVEGARDE SÉPARÉE', 'SEPARATE SAVE') }),
        button(t('Quitter', 'Exit'), 'ghost small n0-exit', () => exit()),
      ]),
    ]);

  const choiceAvailable = (choice: Night13Choice): boolean => {
    if (choice.requiresHiddenClues && !hiddenReady()) return false;
    if (choice.final === 'corrige' && !st.doubtCorrected) return false;
    if (choice.doubt && st.doubtCorrected) return false;
    return true;
  };

  // ── Accueil ───────────────────────────────────────────────────────────────
  const renderWelcome = (): void => {
    const wrap = h('div', { class: 'night0-welcome' }, [
      h('div', { class: 'night0-welcome__bg', style: `background-image:url('${import.meta.env.BASE_URL}art/scenes/n11-dawn.svg')`, 'aria-hidden': 'true' }),
      h('div', { class: 'night0-welcome__scrim', 'aria-hidden': 'true' }),
      h('div', { class: 'night0-welcome__inner' }, [
        topbar(),
        h('div', { class: 'night0-welcome__main' }, [
          h('div', { class: 'n0-eyebrow mono', text: t('APRÈS LA NUIT 11 — NOUVELLE GARDE', 'AFTER NIGHT 11 — NEW SHIFT') }),
          h('h1', { class: 'n0-title', text: pick(NIGHT13_META.title) }),
          h('div', { class: 'n0-subtitle mono', text: pick(NIGHT13_META.subtitle) }),
          h('p', {
            class: 'n0-lead',
            text: t(
              'Le centre 911 de Bellgrave rouvre pour une garde : un standard neuf, le poste 15, et six appels qui parlent tous de « relève ». Une piste s’appuie sur les trois indices cachés de la Deuxième écoute ; un indice est faux, et une déduction fragile peut être corrigée en cours de nuit.',
              'The Bellgrave 911 centre reopens for one shift: a new switchboard, desk 15, and six calls that all speak of a “relief”. One lead relies on the three hidden clues of the Second Listen; one clue is false, and a fragile deduction can be repaired during the night.',
            ),
          }),
          h('div', { class: 'n0-facts' }, [
            h('span', { class: 'n0-fact' }, [h('b', { text: '6' }), h('small', { text: t('APPELS', 'CALLS') })]),
            h('span', { class: 'n0-fact' }, [h('b', { text: '6' }), h('small', { text: t('INDICES', 'CLUES') })]),
            h('span', { class: 'n0-fact' }, [h('b', { text: '2' }), h('small', { text: t('LIEUX', 'PLACES') })]),
            h('span', { class: 'n0-fact' }, [h('b', { text: '2' }), h('small', { text: t('FINS', 'ENDINGS') })]),
            h('span', { class: 'n0-fact' }, [h('b', { text: pick(NIGHT13_META.duration) }), h('small', { text: t('DE JEU', 'PLAY TIME') })]),
          ]),
          h('p', {
            class: 'n0-note',
            text: t(
              'Débloquée après la nuit 11. La 23e fin « La relève » couronne la garde ; la 24e fin « Le fil réparé » n’est accessible que si vous suivez la piste d’un indice faux, perdez le fil, puis revenez sur votre déduction pour la corriger avant 05 h 58. Le panneau de fiabilité du plateau annonce les indices fragiles sans révéler lesquels sont faux. Votre progression est enregistrée dans tlc.night13.v1, sans toucher aux sauvegardes tlc.night0.v1 à tlc.night11.v1.',
              'Unlocked after Night 11. The 23rd ending “The Relief” crowns the shift; the 24th ending “The Repaired Thread” is only accessible if you follow a false clue’s lead, lose the thread, then step back on your deduction to repair it before 05:58. The board’s reliability panel announces fragile clues without revealing which are false. Your progress is saved in tlc.night13.v1, without touching saves tlc.night0.v1 to tlc.night11.v1.',
            ),
          }),
          h('p', {
            class: `n0-note n13-hidden-note${hiddenReady() ? ' is-ready' : ''}`,
            'data-n13-hidden-state': hiddenReady() ? '1' : '0',
            text: hiddenReady()
              ? t('Les 3 indices cachés de la Deuxième écoute sont réunis : la piste du souffle sera disponible à l’appel 2.', 'The 3 hidden clues of the Second Listen are gathered: the breath lead will be available on call 2.')
              : t('Les 3 indices cachés de la Deuxième écoute ne sont pas tous réunis : la piste du souffle restera verrouillée à l’appel 2 (voir Écoute libre et Dossier).', 'The 3 hidden clues of the Second Listen are not all gathered: the breath lead will stay locked on call 2 (see Free Listen and Dossier).'),
          }),
          h('div', { class: 'n0-actions' }, [
            (() => {
              const startBtn = button(t('Commencer la nuit 13', 'Start Night 13'), 'primary n0-start', () => {
                Audio.sfx('click');
                startFresh();
              });
              startBtn.dataset.n13Start = '1';
              return startBtn;
            })(),
          ]),
        ]),
      ]),
    ]);
    root.appendChild(wrap);
    window.setTimeout(() => (root.querySelector('[data-n13-start], [data-n13-replay]') as HTMLElement | null)?.focus({ preventScroll: true }), 0);
  };

  // ── Briefing ──────────────────────────────────────────────────────────────
  const renderBriefing = (): void => {
    const wrap = h('div', { class: 'night0-stage' }, [
      topbar(),
      h('div', { class: 'night0-stage__inner' }, [
        h('div', { class: 'n0-eyebrow mono', text: t('14 MARS 2027 — 23 H 58', '14 MARCH 2027 — 23:58') }),
        h('h2', { class: 'n0-stage__title', text: t('La relève commence.', 'The relief begins.') }),
        h('div', { class: 'n0-briefing' }, NIGHT13_BRIEFING.map((line) => h('p', { class: 'n0-briefing__line', text: pick(line) }))),
        h('div', { class: 'n0-actions' }, [
          (() => {
            const take = button(t('Prendre le poste 15', 'Take desk 15'), 'primary n0-take-desk', () => {
              Audio.sfx('pickup');
              const first = NIGHT13_CALLS[0];
              st.stage = 'calls';
              st.callIndex = 0;
              st.nodeId = first?.start ?? 'a';
              st.lineIndex = 0;
              pendingAwards = null;
              persist();
              render();
            });
            take.dataset.n13TakeDesk = '1';
            return take;
          })(),
        ]),
      ]),
    ]);
    root.appendChild(wrap);
    window.setTimeout(() => (root.querySelector('[data-n13-take-desk]') as HTMLElement | null)?.focus({ preventScroll: true }), 0);
  };

  // ── Appels ────────────────────────────────────────────────────────────────
  const endCall = (call: Night13Call): void => {
    const gained = call.clues.filter((id) => !st.clues.includes(id));
    st.clues.push(...gained);
    if (!st.callsDone.includes(call.id)) st.callsDone.push(call.id);
    pendingAwards = gained;
    st.callIndex += 1;
    if (st.callIndex >= NIGHT13_CALLS.length) {
      st.stage = 'calls';
      st.nodeId = null;
      st.lineIndex = 0;
    } else {
      const next = NIGHT13_CALLS[st.callIndex];
      st.nodeId = next?.start ?? 'a';
      st.lineIndex = 0;
    }
    persist();
    Audio.sfx('click');
    render();
  };

  const choose = (call: Night13Call, nodeId: string, choiceIndex: number): void => {
    const node = night13Node(call, nodeId);
    const choice = node?.choices?.[choiceIndex];
    if (!choice || !choiceAvailable(choice)) return;
    st.choices[`${call.id}:${nodeId}`] = String(choiceIndex);
    if (choice.final) st.choices.n13_final = choice.final;
    if (choice.doubt) {
      st.doubtRoute = true;
      st.doubtLost = false;
    }
    if (choice.correctDoubt) {
      st.doubtRoute = false;
      st.doubtLost = false;
      st.doubtCorrected = true;
      const plateau = markPlateauDoubtCorrected(loadPlateauState());
      for (const id of recordPlateau(plateau)) opts.onAchievement?.(id);
      opts.onAchievement?.('doute_corrige');
    }
    if (choice.doubtLost) {
      st.doubtRoute = true;
      st.doubtLost = true;
    }
    if (choice.requiresHiddenClues) st.hiddenRoute = true;
    if (choice.note) {
      const note = pick(choice.note);
      if (!st.notes.includes(note)) st.notes.push(note);
    }
    st.nodeId = choice.next;
    st.lineIndex = 0;
    persist();
    Audio.sfx('pickup');
    render();
  };

  const renderAward = (): void => {
    const ids = pendingAwards ?? [];
    const wrap = h('div', { class: 'night0-stage' }, [
      topbar(),
      h('div', { class: 'night0-stage__inner n0-award', 'data-n13-award': '1' }, [
        h('div', { class: 'n0-eyebrow mono', text: t('INDICE AJOUTÉ AU CARNET', 'CLUE ADDED TO THE NOTEBOOK') }),
        h('h2', { class: 'n0-stage__title', text: t('Une pièce de la relève.', 'A piece of the relief.') }),
        h('div', { class: 'n0-award__list' }, ids.map((id) => {
          const clue = NIGHT13_CLUES[id];
          if (!clue) return null;
          return h('article', { class: 'n0-clue-card', 'data-n13-clue': id }, [
            h('div', { class: 'n0-clue-card__tag mono', text: `${t('INDICE', 'CLUE')} ${pad2(Math.max(1, st.clues.indexOf(id) + 1))} / ${pad2(NIGHT13_CLUE_COUNT)}` }),
            h('h3', { text: pick(clue.title) }),
            h('p', { text: pick(clue.text) }),
          ]);
        })),
        h('div', { class: 'n0-actions' }, [
          (() => {
            const last = st.callIndex >= NIGHT13_CALLS.length;
            const nextBtn = button(last ? t('Rejoindre 05 h 58 ▸', 'Go to 05:58 ▸') : t('Appel suivant ▸', 'Next call ▸'), 'primary n0-award-next', () => {
              Audio.sfx('click');
              pendingAwards = null;
              if (st.callIndex >= NIGHT13_CALLS.length) {
                st.stage = 'done';
                st.finished = true;
                st.finishedAt = Date.now();
                persist();
              }
              render();
            });
            nextBtn.dataset.n13AwardNext = '1';
            return nextBtn;
          })(),
        ]),
      ]),
    ]);
    root.appendChild(wrap);
    window.setTimeout(() => (root.querySelector('[data-n13-award-next]') as HTMLElement | null)?.focus({ preventScroll: true }), 0);
  };

  const renderDoubtBanner = (): HTMLElement | null => {
    if (!st.doubtRoute && !st.doubtCorrected && !st.doubtLost) return null;
    const mode = st.doubtCorrected ? 'corrected' : st.doubtLost ? 'lost' : 'route';
    const text = st.doubtCorrected
      ? t('DOUTE CORRIGÉ — vous êtes revenu sur la déduction fausse. Le dialogue a retrouvé son fil ; la 24e fin « Le fil réparé » est ouverte.', 'DOUBT REPAIRED — you stepped back on the false deduction. Dialogue has recovered its thread; the 24th ending “The Repaired Thread” is open.')
      : st.doubtLost
        ? t('PISTE PERDUE — vous avez continué malgré l’indice faux. Le dialogue reste modifié ; le doute n’a pas été corrigé.', 'LEAD LOST — you went on despite the false clue. Dialogue stays changed; the doubt was not repaired.')
        : t('PISTE PERDUE — la rumeur du relais était un indice faux. Le dialogue a changé ; revenez sur votre déduction pour corriger le fil.', 'LEAD LOST — the repeater rumour was a false clue. Dialogue has changed; step back on your deduction to repair the thread.');
    return h('div', { class: `n13-doubt-banner n13-doubt-banner--${mode}`, 'data-n13-doubt-status': mode, role: 'status' }, [h('strong', { text: t('MODE DOUTE', 'DOUBT MODE') }), h('span', { text })]);
  };

  const renderCalls = (): void => {
    if (pendingAwards) {
      renderAward();
      return;
    }
    const call = NIGHT13_CALLS[st.callIndex];
    if (!call) {
      st.stage = 'done';
      st.finished = true;
      st.finishedAt = Date.now();
      persist();
      render();
      return;
    }
    let node = night13Node(call, st.nodeId);
    if (!node) {
      st.nodeId = call.start;
      st.lineIndex = 0;
      node = night13Node(call, st.nodeId);
      persist();
    }
    if (!node) return;
    const total = call.nodes.length;
    const lineIndex = Math.min(Math.max(0, st.lineIndex), Math.max(0, node.lines.length - 1));
    const atLastLine = lineIndex >= node.lines.length - 1;
    const log = h('div', { class: 'n0-log', 'aria-live': 'polite' }, node.lines.slice(0, lineIndex + 1).map((line, i) =>
      h('div', { class: `n0-line${i === lineIndex ? ' is-current' : ''}`, 'data-who': line.who }, [
        h('span', { class: 'n0-who mono', text: whoLabel(line.who) }),
        h('p', { class: 'n0-text', text: pick(line.text) }),
      ]),
    ));

    const controls = h('div', { class: 'n0-controls' });
    if (atLastLine && node.choices?.length) {
      const visibleChoices = node.choices.map((choice, i) => ({ choice, i })).filter(({ choice }) => choiceAvailable(choice));
      controls.appendChild(h('div', { class: 'n0-choices', role: 'group', 'aria-label': t('Votre réponse', 'Your answer') }, visibleChoices.map(({ choice, i }) => {
        const tag = choice.tag ? TAGS[choice.tag] : undefined;
        const btn = h('button', {
          class: `n0-choice${choice.doubt ? ' n13-choice--doubt' : ''}${choice.correctDoubt ? ' n13-choice--correct' : ''}${choice.final === 'corrige' ? ' n13-choice--correct' : ''}`,
          type: 'button',
          'data-n13-choice': String(i),
          'data-n13-final': choice.final ?? '',
          'data-n13-doubt-choice': choice.doubt ? '1' : '0',
          'data-n13-hidden-choice': choice.requiresHiddenClues ? '1' : '0',
        }, [
          tag ? h('span', { class: 'n0-choice__tag mono', text: t(tag[0], tag[1]) }) : null,
          h('span', { class: 'n0-choice__label', text: pick(choice.label) }),
        ]);
        btn.addEventListener('click', () => choose(call, node!.id, i));
        return btn;
      })));
      if (call.id === 'n13_c02' && !hiddenReady()) {
        controls.appendChild(h('p', { class: 'small n13-hidden-hint', 'data-n13-hidden-hint': '1', text: t('Piste cachée verrouillée : il manque des indices de la Deuxième écoute (2e écoute de n1_c01, n4_c01 et n9_c02).', 'Hidden lead locked: Second Listen clues are missing (2nd listen of n1_c01, n4_c01 and n9_c02).') }));
      }
    } else if (!atLastLine) {
      const next = button(t('Suite ▸', 'Next ▸'), 'primary n0-next-line', () => {
        st.lineIndex += 1;
        persist();
        Audio.sfx('click');
        render();
      });
      next.dataset.n13NextLine = '1';
      controls.appendChild(next);
    } else if (node.next) {
      const next = button(t('Continuer ▸', 'Continue ▸'), 'primary n0-next-node', () => {
        st.nodeId = node!.next ?? null;
        st.lineIndex = 0;
        persist();
        Audio.sfx('click');
        render();
      });
      next.dataset.n13NextNode = '1';
      controls.appendChild(next);
    } else {
      const end = button(t('Raccrocher — classer l’appel', 'Hang up — file the call'), 'primary n0-end-call', () => endCall(call));
      end.dataset.n13EndCall = '1';
      controls.appendChild(end);
    }
    if (node.id === 'b_doute') {
      const back = controls.querySelector<HTMLButtonElement>('[data-n13-choice]');
      if (back) back.dataset.n13Back = '1';
    }

    const callPanel = h('section', { class: 'n0-call', 'data-n13-call': call.id, 'data-n13-node': node.id, 'aria-label': pick(call.label) }, [
      h('div', { class: 'n0-call__head' }, [
        h('div', { class: 'n0-call__clock mono', text: call.clock }),
        h('div', { class: 'n0-call__id' }, [
          h('span', { class: 'n0-call__tag mono amber', text: `${t('APPEL', 'CALL')} ${st.callIndex + 1} / ${NIGHT13_CALLS.length}` }),
          h('h2', { class: 'n0-call__label', text: pick(call.label) }),
        ]),
        h('div', { class: 'n0-call__from' }, [
          h('span', { text: pick(call.from) }),
          h('span', { class: 'mono n0-call__number', text: call.number }),
        ]),
      ]),
      log,
      h('div', { class: 'n0-call__progress mono', text: `${t('SÉQUENCE', 'SEQUENCE')} ${pad2(nodeIndex(call, node.id) + 1)} / ${pad2(total)}` }),
      controls,
    ]);

    const cluesEl = h('aside', { class: 'n0-aside', 'aria-label': t('Carnet d’indices', 'Clue notebook') }, [
      h('div', { class: 'n0-aside__block' }, [
        h('div', { class: 'n0-aside__head mono' }, [
          h('span', { text: t('CARNET D’INDICES', 'CLUE NOTEBOOK') }),
          h('b', { text: `${st.clues.length} / ${NIGHT13_CLUE_COUNT}` }),
        ]),
        st.clues.length
          ? h('ul', { class: 'n0-clue-list' }, st.clues.map((id) => {
              const clue = NIGHT13_CLUES[id];
              return clue ? h('li', { 'data-n13-clue-item': id }, [h('b', { text: pick(clue.title) }), h('span', { text: pick(clue.text) })]) : null;
            }))
          : h('p', { class: 'n0-aside__empty', text: t('Les indices apparaissent ici après chaque appel classé.', 'Clues appear here after each filed call.') }),
      ]),
      h('div', { class: 'n0-aside__block' }, [
        h('div', { class: 'n0-aside__head mono' }, [h('span', { text: t('NOTES D’OPÉRATEUR', 'OPERATOR NOTES') })]),
        st.notes.length
          ? h('ul', { class: 'n0-notes' }, st.notes.slice(-3).map((note) => h('li', { text: note })))
          : h('p', { class: 'n0-aside__empty', text: t('Vos réponses et vos observations restent ici.', 'Your answers and observations stay here.') }),
      ]),
      h('div', { class: 'n0-aside__block n0-aside__save' }, [
        h('div', { class: 'n0-aside__head mono' }, [h('span', { text: t('SAUVEGARDE SÉPARÉE', 'SEPARATE SAVE') })]),
        h('p', { text: t('La nuit 13 est enregistrée dans tlc.night13.v1. Les sauvegardes des nuits 0 à 11 ne sont pas modifiées.', 'Night 13 is stored in tlc.night13.v1. Saves for Nights 0 to 11 are not modified.') }),
      ]),
    ]);

    const wrap = h('div', { class: 'night0-console' }, [
      h('div', { class: 'n0-top' }, [
        h('div', { class: 'n0-brand' }, [
          h('span', { class: 'n0-brand__title', text: 'THE LAST CALL' }),
          h('span', { class: 'n0-brand__sub mono', text: t('NUIT 13 — LA RELÈVE', 'NIGHT 13 — THE RELIEF') }),
        ]),
        h('div', { class: 'n0-meters' }, [
          h('span', { class: 'n0-meter mono', 'data-n13-calls-meter': '1', text: `${t('APPELS', 'CALLS')} ${st.callsDone.length} / ${NIGHT13_CALLS.length}` }),
          h('span', { class: 'n0-meter mono', 'data-n13-clues-meter': '1', text: `${t('INDICES', 'CLUES')} ${st.clues.length} / ${NIGHT13_CLUE_COUNT}` }),
        ]),
        h('div', { class: 'n0-top__right' }, [
          h('span', { class: 'n0-separate mono', 'data-night13-separate': '1', text: t('SAUVEGARDE SÉPARÉE', 'SEPARATE SAVE') }),
          button(t('Quitter', 'Exit'), 'ghost small n0-exit', () => exit()),
        ]),
      ]),
      renderDoubtBanner(),
      h('div', { class: 'n0-body' }, [callPanel, cluesEl]),
    ]);
    root.appendChild(wrap);
    const focusTarget = controls.querySelector('button') as HTMLElement | null;
    window.setTimeout(() => focusTarget?.focus({ preventScroll: true }), 0);
  };

  const nodeIndex = (call: Night13Call, nodeId: string): number => {
    const i = call.nodes.findIndex((n) => n.id === nodeId);
    return i < 0 ? 0 : i;
  };

  // ── Fin de la nuit 13 ─────────────────────────────────────────────────────
  const renderDone = (secretMsg = ''): void => {
    root.innerHTML = '';
    const endings = readEndings();
    const isRepaired = st.doubtCorrected && st.choices.n13_final === 'corrige' && st.finished;
    const endingId = isRepaired ? 'fil_repare' : st.finished ? 'relais_tenu' : '';
    const bgArt = isRepaired ? 'art/scenes/n11-dawn.svg' : 'art/scenes/n11-thread.svg';
    const wrap = h('div', {
      class: `night0-done n11-done n13-done${isRepaired ? ' n13-ending--repaired' : ''}${st.finished ? ' n13-ending--relief' : ''}`,
      'data-night13-done': '1',
      'data-n13-ending': endingId,
      'data-n13-repaired': isRepaired ? '1' : '0',
      'data-n13-final': st.choices.n13_final ?? '',
    }, [
      h('div', { class: 'night0-welcome__bg n11-done__bg', style: `background-image:url('${import.meta.env.BASE_URL}${bgArt}')`, 'aria-hidden': 'true' }),
      h('div', { class: 'night0-welcome__scrim', 'aria-hidden': 'true' }),
      isRepaired ? h('div', { class: 'n11-done__rays', 'aria-hidden': 'true' }) : null,
      h('div', { class: 'night0-welcome__inner' }, [
        topbar(),
        h('div', { class: 'night0-welcome__main' }, [
          h('div', {
            class: 'n0-eyebrow mono',
            text: isRepaired
              ? t('FIN RÉPARÉE — 24 / 24', 'REPAIRED ENDING — 24 / 24')
              : t('NUIT 13 TERMINÉE — 23 / 24', 'NIGHT 13 COMPLETE — 23 / 24'),
          }),
          h('h1', { class: 'n0-title', text: isRepaired ? t('LE FIL RÉPARÉ', 'THE REPAIRED THREAD') : t('LA RELÈVE', 'THE RELIEF') }),
          h('div', {
            class: 'n0-subtitle mono',
            text: isRepaired
              ? t('Fin réparée — une déduction fausse a été reconnue et corrigée en cours de nuit', 'Repaired ending — a false deduction was recognised and repaired during the night')
              : t('Fin secrète — le poste 15 rend le combiné à 05 h 58', 'Secret ending — desk 15 gives the handset back at 05:58'),
          }),
          isRepaired
            ? h('div', { class: 'n11-perfect n13-repaired', 'data-n13-repaired-stage': '1' }, [
                h('p', { class: 'n11-perfect__line', text: t('Vous avez suivi la rumeur du relais, vu la piste se perdre et le dialogue changer, puis vous êtes revenu sur votre déduction. Le doute a été corrigé avant 05 h 58.', 'You followed the repeater rumour, saw the lead get lost and dialogue change, then stepped back on your deduction. The doubt was repaired before 05:58.') }),
                h('p', { class: 'n11-perfect__line', text: t('Le poste 15 se tait sans dette : chaque indice fragile a retrouvé sa place, et le mot TILLEULS tient droit sur le quai de la relève.', 'Desk 15 falls silent debt-free: every fragile clue is back in place, and the word TILLEULS stands upright on the relief quay.') }),
                h('p', { class: 'n11-perfect__line', text: t('Vingt-quatre fins, vingt-quatre pages : la garde n’a pas seulement été tenue, elle a été réparée.', 'Twenty-four endings, twenty-four pages: the shift was not only held, it was repaired.') }),
              ])
            : h('p', {
                class: 'n0-lead',
                text: t(
                  'La garde est terminée. Le poste 15 rend le combiné à voix haute ; le quai de la relève s’éclaire et Bellgrave s’éveille. Le doute n’a pas été corrigé : la 24e fin « Le fil réparé » attend encore.',
                  'The shift is over. Desk 15 gives the handset back out loud; the relief quay lights up and Bellgrave wakes. The doubt was not repaired: the 24th ending “The Repaired Thread” is still waiting.',
                ),
              }),
          h('div', { class: 'n0-done__grid' }, [
            h('div', { class: 'n0-done__stat' }, [h('b', { text: String(st.callsDone.length) }), h('span', { text: t('appels classés', 'calls filed') })]),
            h('div', { class: 'n0-done__stat' }, [h('b', { text: `${st.clues.length} / ${NIGHT13_CLUE_COUNT}` }), h('span', { text: t('indices au carnet', 'clues in the notebook') })]),
            h('div', { class: 'n0-done__stat' }, [h('b', { text: st.doubtCorrected ? t('CORRIGÉ', 'REPAIRED') : st.doubtLost ? t('PERDU', 'LOST') : t('AUCUN', 'NONE') }), h('span', { text: t('doute', 'doubt') })]),
            h('div', { class: 'n0-done__stat' }, [h('b', { text: st.hiddenRoute ? t('OUI', 'YES') : t('NON', 'NO') }), h('span', { text: t('piste 2e écoute', '2nd-listen lead') })]),
          ]),
          secretMsg ? h('div', { class: 'n0-secret', 'data-n13-secret': '1', text: secretMsg }) : null,
          isRepaired
            ? h('div', { class: 'n11-perfect__seal mono', 'data-n13-repaired-seal': '1', text: t('24 / 24 FINS — GALERIE COMPLÈTE 100 %', '24 / 24 ENDINGS — GALLERY COMPLETE 100%') })
            : h('div', { class: 'n11-perfect__seal mono', 'data-n13-relief-seal': '1', text: t('23 / 24 FINS — LE FIL RÉPARÉ RESTE À DÉCOUVRIR', '23 / 24 ENDINGS — THE REPAIRED THREAD REMAINS TO BE FOUND') }),
          h('p', {
            class: 'n0-note',
            text: t(
              'Sauvegarde séparée tlc.night13.v1 conservée. Les sauvegardes tlc.night0.v1 à tlc.night11.v1, le plateau tlc.plateau.v1, les profils, les réglages et les clés tlc.*.v1 n’ont pas été modifiés.',
              'Separate save tlc.night13.v1 kept. Saves tlc.night0.v1 to tlc.night11.v1, the tlc.plateau.v1 board, profiles, settings and tlc.*.v1 keys were not modified.',
            ),
          }),
          h('div', { class: 'n0-actions' }, [
            (() => {
              const replayBtn = button(t('Rejouer la nuit 13', 'Replay Night 13'), 'primary n0-replay', () => {
                Audio.sfx('click');
                startFresh();
              });
              replayBtn.dataset.n13Replay = '1';
              return replayBtn;
            })(),
            (() => {
              const exitBtn = button(t('Retour au menu', 'Back to menu'), 'ghost n0-exit', () => exit());
              exitBtn.dataset.n13Exit = '1';
              return exitBtn;
            })(),
          ]),
        ]),
      ]),
    ]);
    root.appendChild(wrap);
    if (isRepaired) {
      Audio.ambience_('aube');
      Audio.sfx('dawn');
    } else {
      Audio.sfx('chime');
    }
    window.setTimeout(() => (root.querySelector('[data-n13-replay], [data-n13-exit]') as HTMLElement | null)?.focus({ preventScroll: true }), 0);
    void endings;
  };

  const finishNight13 = (): void => {
    if (completionRequested) {
      renderDone(completionMsg);
      return;
    }
    completionRequested = true;
    const res = opts.onComplete?.();
    if (res && typeof (res as Promise<string | void>).then === 'function') {
      renderDone('');
      void (res as Promise<string | void>).then(
        (resolved) => {
          completionMsg = typeof resolved === 'string' ? resolved : '';
          renderDone(completionMsg);
        },
        () => renderDone(''),
      );
    } else {
      completionMsg = typeof res === 'string' ? res : '';
      renderDone(completionMsg);
    }
  };

  // ── Aiguillage ────────────────────────────────────────────────────────────
  const render = (): void => {
    root.innerHTML = '';
    liveRegion = h('div', { class: 'n0-sr', 'aria-live': 'polite', style: 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)' });
    if (!st.started) {
      renderWelcome();
      return;
    }
    if (st.finished) {
      finishNight13();
      return;
    }
    if (st.stage === 'briefing') {
      renderBriefing();
      return;
    }
    if (st.stage === 'calls') {
      renderCalls();
      return;
    }
    finishNight13();
  };

  render();
  void liveRegion;
  void announce;
  void root;
}
