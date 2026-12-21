/**
 * v5.6 — NUIT 0 « LE PREMIER APPEL » (interface, chargée à la demande).
 *
 * Prologue jouable court avant la nuit 1 : 6 appels (5 voix + 1 ambiance),
 * 7 indices, 2 cinématiques, 1 ambiance. Sauvegarde séparée `tlc.night0.v1` :
 * aucune sauvegarde des nuits 1 à 7 n'est lue en écriture ni modifiée.
 */
import '../v5_6_night0.css';
import { Audio } from '../core/audio';
import { ensureContentDictionary, getLocale, t, tr } from '../core/i18n';
import { emptyNight0State, loadNight0State, saveNight0State, type Night0State } from '../core/night0';
import { recordProjectionSeen } from '../core/projection';
import type { Settings } from '../core/types';
import { h } from '../core/util';
import {
  NIGHT0_BRIEFING,
  NIGHT0_CALLS,
  NIGHT0_CINEMATICS,
  NIGHT0_CLUE_COUNT,
  NIGHT0_CLUES,
  NIGHT0_META,
  night0Node,
  type Night0Call,
  type Night0Text,
} from '../data/night0';
import { button } from './common';
import { markCineNight, paintCineArt } from '../core/cine-art';

export interface Night0Options {
  settings: Settings;
  onExit: () => void;
  /** Appelé une seule fois à la fin de la nuit 0 ; peut retourner un message (fin secrète). */
  onComplete?: () => string | void | Promise<string | void>;
}

const WHO: Record<string, [string, string]> = {
  vous: ['VOUS', 'YOU'],
  appelant: ['APPELANT', 'CALLER'],
  voix: ['VOIX', 'VOICE'],
  enfant: ['L’ENFANT', 'THE CHILD'],
  standard: ['LE STANDARD', 'THE SWITCHBOARD'],
  systeme: ['SYSTÈME', 'SYSTEM'],
};

const TAGS: Record<string, [string, string]> = {
  question: ['QUESTION', 'QUESTION'],
  calme: ['CALME', 'CALM'],
  ferme: ['FERME', 'FIRM'],
  doux: ['DOUX', 'GENTLE'],
  answer: ['RÉPONDRE', 'ANSWER'],
  hangup: ['RACCROCHER', 'HANG UP'],
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export async function renderNight0(host: HTMLElement, opts: Night0Options): Promise<void> {
  await ensureContentDictionary();
  const pick = (value: Night0Text): string => (getLocale() === 'en' ? value.en : value.fr);
  const whoLabel = (who: string): string => {
    const row = WHO[who];
    return row ? t(row[0], row[1]) : who.toUpperCase();
  };
  Audio.init(opts.settings);
  Audio.music('menu');
  Audio.setNight(0);
  Audio.ambience_('night');
  Audio.setRain(true);

  host.innerHTML = '';
  let st: Night0State = loadNight0State();
  let pendingAwards: string[] | null = null;
  let disposeCine: (() => void) | null = null;
  let liveRegion: HTMLElement | null = null;

  const root = h('div', {
    class: 'night0',
    role: 'main',
    'data-night0-screen': '1',
    'aria-label': t('Nuit 0 — Le premier appel', 'Night 0 — The First Call'),
  });
  host.appendChild(root);

  const persist = (): void => {
    st = saveNight0State(st);
  };

  const announce = (text: string): void => {
    if (liveRegion) liveRegion.textContent = text;
  };

  const exit = (): void => {
    Audio.sfx('click');
    if (disposeCine) {
      const d = disposeCine;
      disposeCine = null;
      d();
    }
    opts.onExit();
  };

  const startFresh = (): void => {
    if (disposeCine) {
      const d = disposeCine;
      disposeCine = null;
      d();
    }
    const fresh = emptyNight0State();
    fresh.started = true;
    fresh.stage = 'intro';
    fresh.callIndex = 0;
    fresh.nodeId = null;
    fresh.startedAt = Date.now();
    st = fresh;
    pendingAwards = null;
    persist();
    render();
  };

  const topbar = (extra?: HTMLElement[]): HTMLElement =>
    h('div', { class: 'n0-top' }, [
      h('div', { class: 'n0-brand' }, [
        h('span', { class: 'n0-brand__title', text: 'THE LAST CALL' }),
        h('span', { class: 'n0-brand__sub mono', text: t('NUIT 0 — LE PREMIER APPEL', 'NIGHT 0 — THE FIRST CALL') }),
      ]),
      h('div', { class: 'n0-top__right' }, [
        ...(extra ?? []),
        h('span', { class: 'n0-separate mono', 'data-night0-separate': '1', text: t('SAUVEGARDE SÉPARÉE', 'SEPARATE SAVE') }),
        button(t('Quitter', 'Exit'), 'ghost small n0-exit', () => exit()),
      ]),
    ]);

  // ── Accueil ───────────────────────────────────────────────────────────────
  const renderWelcome = (): void => {
    const wrap = h('div', { class: 'night0-welcome' }, [
      h('div', { class: 'night0-welcome__bg', style: `background-image:url('${import.meta.env.BASE_URL}art/v3-menu.jpg')`, 'aria-hidden': 'true' }),
      h('div', { class: 'night0-welcome__scrim', 'aria-hidden': 'true' }),
      h('div', { class: 'night0-welcome__inner' }, [
        topbar(),
        h('div', { class: 'night0-welcome__main' }, [
          h('div', { class: 'n0-eyebrow mono', text: t('PROLOGUE JOUEABLE — AVANT LA NUIT 1', 'PLAYABLE PROLOGUE — BEFORE NIGHT 1') }),
          h('h1', { class: 'n0-title', text: pick(NIGHT0_META.title) }),
          h('div', { class: 'n0-subtitle mono', text: pick(NIGHT0_META.subtitle) }),
          h('p', {
            class: 'n0-lead',
            text: t(
              'La veille de sa première garde, Léo Vasseur monte au centre 911 signer son contrat. Kessler doit vérifier un vieux standard au sous-sol. Seul dans la salle des opérateurs, Léo entend le poste 04 sonner — alors qu’aucun câble ne le relie.',
              'On the eve of his first shift, Léo Vasseur comes to the 911 centre to sign his contract. Kessler has to check an old switchboard in the basement. Alone in the operators’ room, Léo hears desk 04 ring — though no cable connects it.',
            ),
          }),
          h('div', { class: 'n0-facts' }, [
            h('span', { class: 'n0-fact' }, [h('b', { text: '6' }), h('small', { text: t('APPELS', 'CALLS') })]),
            h('span', { class: 'n0-fact' }, [h('b', { text: '7' }), h('small', { text: t('INDICES', 'CLUES') })]),
            h('span', { class: 'n0-fact' }, [h('b', { text: '2' }), h('small', { text: t('CINÉMATIQUES', 'CUTSCENES') })]),
            h('span', { class: 'n0-fact' }, [h('b', { text: '1' }), h('small', { text: t('AMBIANCE', 'AMBIENCE') })]),
            h('span', { class: 'n0-fact' }, [h('b', { text: pick(NIGHT0_META.duration) }), h('small', { text: t('DE JEU', 'PLAY TIME') })]),
          ]),
          h('p', {
            class: 'n0-note',
            text: t(
              'Débloquée après la nuit 1. Votre progression est enregistrée à part : elle ne touche pas aux sauvegardes des nuits 1 à 7 ni à celles des autres profils.',
              'Unlocked after Night 1. Your progress is saved separately: it does not touch the nights 1–7 saves or those of other profiles.',
            ),
          }),
          h('div', { class: 'n0-actions' }, [
            (() => {
              const startBtn = button(t('Commencer la nuit 0', 'Start Night 0'), 'primary n0-start', () => {
                Audio.sfx('click');
                startFresh();
              });
              startBtn.dataset.n0Start = '1';
              return startBtn;
            })(),
          ]),
        ]),
      ]),
    ]);
    root.appendChild(wrap);
    window.setTimeout(() => (root.querySelector('[data-n0-start], [data-n0-replay]') as HTMLElement | null)?.focus({ preventScroll: true }), 0);
  };

  // ── Cinématiques de la nuit 0 ─────────────────────────────────────────────
  const showCine = (id: 'n0_intro' | 'n0_outro', after: () => void): void => {
    const def = NIGHT0_CINEMATICS[id];
    if (!def) {
      after();
      return;
    }
    if (disposeCine) {
      const old = disposeCine;
      disposeCine = null;
      old();
    }
    let idx = 0;
    let closed = false;
    const art = h('div', { class: 'n0-cine__art', 'aria-hidden': 'true' });
    const chapterEl = h('div', { class: 'cine__chapter' });
    const countEl = h('div', { class: 'cine__count' });
    const textEl = h('div', { class: 'cine__text' });
    const dots = h('div', { class: 'cine__progress', 'aria-hidden': 'true' });
    const skipBtn = h('button', { class: 'cine__skip', type: 'button', 'data-n0-cine-skip': '1', text: t('Passer ▸', 'Skip ▸') });
    const nextBtn = button(t('Continuer ▸', 'Continue ▸'), 'primary small n0-cine__next', () => advance());
    nextBtn.dataset.n0CineNext = '1';
    const overlay = h('div', {
      class: 'cine n0-cine',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': `${t('Cinématique', 'Cutscene')} — ${tr(def.title)}`,
      'data-n0-cine': id,
    }, [
      art,
      h('div', { class: 'cine__bar top', 'aria-hidden': 'true' }),
      h('div', { class: 'cine__bar bottom', 'aria-hidden': 'true' }),
      h('div', { class: 'cine__grain', 'aria-hidden': 'true' }),
      h('div', { class: 'cine__top' }, [
        h('div', {}, [
          chapterEl,
          h('div', { class: 'cine__title', text: tr(def.title) }),
          def.subtitle ? h('div', { class: 'mono small', text: tr(def.subtitle) }) : null,
          countEl,
        ]),
        skipBtn,
      ]),
      h('div', { class: 'cine__caption' }, [
        textEl,
        dots,
        h('div', { class: 'n0-cine__foot' }, [
          h('div', { class: 'cine__hint', text: t('Touchez, ou appuyez sur Entrée / Espace pour continuer', 'Tap, or press Enter / Space to continue') }),
          nextBtn,
        ]),
      ]),
    ]);

    const onKey = (e: KeyboardEvent): void => {
      if (closed) return;
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopImmediatePropagation();
        advance();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        finish();
      }
    };

    const paint = (): void => {
      const scene = def.scenes[idx];
      if (!scene) {
        finish();
        return;
      }
      const total = def.scenes.length;
      chapterEl.textContent = `${t('CHAPITRE', 'CHAPTER')} ${pad2(idx + 1)} / ${pad2(total)}`;
      countEl.textContent = `${pad2(idx + 1)} / ${pad2(total)}`;
      dots.innerHTML = '';
      def.scenes.forEach((_, i) => dots.appendChild(h('i', { class: i <= idx ? 'on' : '' })));
      markCineNight(overlay, def.night);
      paintCineArt(art, id, def.night, scene.art);
      overlay.classList.toggle('red', scene.tone === 'red');
      overlay.classList.toggle('thought', scene.tone === 'dark');
      overlay.classList.toggle('mono', scene.tone === 'mono');
      textEl.textContent = tr(scene.text);
      if (scene.sfx) Audio.sfx(scene.sfx);
      nextBtn.textContent = idx + 1 >= total ? t('Terminer ▸', 'Finish ▸') : t('Continuer ▸', 'Continue ▸');
    };

    const advance = (): void => {
      if (closed) return;
      if (idx + 1 >= def.scenes.length) finish();
      else {
        idx++;
        paint();
      }
    };

    const finish = (): void => {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey, true);
      overlay.remove();
      if (disposeCine) disposeCine = null;
      if (!st.cinematics.includes(id)) st.cinematics.push(id);
      persist();
      recordProjectionSeen(id);
      after();
    };

    disposeCine = () => {
      closed = true;
      document.removeEventListener('keydown', onKey, true);
      overlay.remove();
    };
    skipBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      Audio.sfx('click');
      finish();
    });
    overlay.addEventListener('click', (e) => {
      if ((e.target as HTMLElement | null)?.closest('button')) return;
      advance();
    });
    document.addEventListener('keydown', onKey, true);
    root.appendChild(overlay);
    paint();
    window.setTimeout(() => nextBtn.focus({ preventScroll: true }), 0);
  };

  // ── Briefing ──────────────────────────────────────────────────────────────
  const renderBriefing = (): void => {
    const wrap = h('div', { class: 'night0-stage' }, [
      topbar(),
      h('div', { class: 'night0-stage__inner' }, [
        h('div', { class: 'n0-eyebrow mono', text: t('11 NOVEMBRE 2026 — 22 H 10', '11 NOVEMBER 2026 — 22:10') }),
        h('h2', { class: 'n0-stage__title', text: t('Vous n’êtes pas encore de service.', 'You are not on duty yet.') }),
        h('div', { class: 'n0-briefing' }, NIGHT0_BRIEFING.map((line) =>
          h('p', { class: 'n0-briefing__line', text: pick(line) }),
        )),
        h('div', { class: 'n0-actions' }, [
          button(t('Prendre le poste 04', 'Take desk 04'), 'primary n0-take-desk', () => {
            Audio.sfx('pickup');
            const first = NIGHT0_CALLS[0];
            st.stage = 'calls';
            st.callIndex = 0;
            st.nodeId = first?.start ?? 'a';
            st.lineIndex = 0;
            pendingAwards = null;
            persist();
            render();
          }),
        ]),
      ]),
    ]);
    root.appendChild(wrap);
    window.setTimeout(() => (root.querySelector('[data-night0-screen] .n0-take-desk') as HTMLElement | null)?.focus({ preventScroll: true }), 0);
  };

  // ── Appels ────────────────────────────────────────────────────────────────
  const endCall = (call: Night0Call): void => {
    const gained = call.clues.filter((id) => !st.clues.includes(id));
    st.clues.push(...gained);
    if (!st.callsDone.includes(call.id)) st.callsDone.push(call.id);
    pendingAwards = gained;
    st.callIndex += 1;
    if (st.callIndex >= NIGHT0_CALLS.length) {
      // L'écran d'indice s'affiche d'abord ; le passage à l'aube se fait ensuite.
      st.stage = 'calls';
      st.nodeId = null;
      st.lineIndex = 0;
    } else {
      const next = NIGHT0_CALLS[st.callIndex];
      st.nodeId = next?.start ?? 'a';
      st.lineIndex = 0;
    }
    persist();
    Audio.sfx('click');
    render();
  };

  const choose = (call: Night0Call, nodeId: string, choiceIndex: number): void => {
    const node = night0Node(call, nodeId);
    const choice = node?.choices?.[choiceIndex];
    if (!choice) return;
    st.choices[`${call.id}:${nodeId}`] = String(choiceIndex);
    if (choice.final) st.choices.n0_final = choice.final;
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
    const lastCall = st.stage === 'outro' || st.callIndex >= NIGHT0_CALLS.length;
    const wrap = h('div', { class: 'night0-stage' }, [
      topbar(),
      h('div', { class: 'night0-stage__inner n0-award', 'data-n0-award': '1' }, [
        h('div', { class: 'n0-eyebrow mono', text: ids.length > 1 ? t('INDICES AJOUTÉS AU CARNET', 'CLUES ADDED TO THE NOTEBOOK') : t('INDICE AJOUTÉ AU CARNET', 'CLUE ADDED TO THE NOTEBOOK') }),
        h('h2', { class: 'n0-stage__title', text: ids.length > 1 ? t('Deux pièces du puzzle.', 'Two pieces of the puzzle.') : t('Une pièce du puzzle.', 'One piece of the puzzle.') }),
        h('div', { class: 'n0-award__list' }, ids.map((id) => {
          const clue = NIGHT0_CLUES[id];
          if (!clue) return null;
          return h('article', { class: 'n0-clue-card', 'data-n0-clue': id }, [
            h('div', { class: 'n0-clue-card__tag mono', text: `${t('INDICE', 'CLUE')} ${pad2(Math.max(1, st.clues.indexOf(id) + 1))} / ${pad2(NIGHT0_CLUE_COUNT)}` }),
            h('h3', { text: pick(clue.title) }),
            h('p', { text: pick(clue.text) }),
          ]);
        })),
        h('div', { class: 'n0-actions' }, [
          (() => {
            const nextBtn = button(
              lastCall ? t('Rejoindre l’aube ▸', 'Go to dawn ▸') : t('Appel suivant ▸', 'Next call ▸'),
              'primary n0-award-next',
              () => {
                Audio.sfx('click');
                pendingAwards = null;
                if (st.callIndex >= NIGHT0_CALLS.length) {
                  st.stage = 'outro';
                  persist();
                }
                render();
              },
            );
            nextBtn.dataset.n0AwardNext = '1';
            return nextBtn;
          })(),
        ]),
      ]),
    ]);
    root.appendChild(wrap);
    window.setTimeout(() => (root.querySelector('.n0-award-next') as HTMLElement | null)?.focus({ preventScroll: true }), 0);
  };

  const renderCalls = (): void => {
    if (pendingAwards) {
      renderAward();
      return;
    }
    const call = NIGHT0_CALLS[st.callIndex];
    if (!call) {
      st.stage = 'outro';
      persist();
      render();
      return;
    }
    let node = night0Node(call, st.nodeId);
    if (!node) {
      st.nodeId = call.start;
      st.lineIndex = 0;
      node = night0Node(call, st.nodeId);
      persist();
    }
    if (!node) return;
    const total = call.nodes.length;
    const scriptedSeen = NIGHT0_CALLS.slice(0, st.callIndex + 1).filter((c) => !c.ambient).length;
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
      controls.appendChild(h('div', { class: 'n0-choices', role: 'group', 'aria-label': t('Votre réponse', 'Your answer') }, node.choices.map((choice, i) => {
        const tag = choice.tag ? TAGS[choice.tag] : undefined;
        const btn = h('button', { class: 'n0-choice', type: 'button', 'data-n0-choice': String(i) }, [
          tag ? h('span', { class: 'n0-choice__tag mono', text: t(tag[0], tag[1]) }) : null,
          h('span', { class: 'n0-choice__label', text: pick(choice.label) }),
        ]);
        btn.addEventListener('click', () => choose(call, node!.id, i));
        return btn;
      })));
    } else if (!atLastLine) {
      const next = button(t('Suite ▸', 'Next ▸'), 'primary n0-next-line', () => {
        st.lineIndex += 1;
        persist();
        Audio.sfx('click');
        render();
      });
      next.dataset.n0NextLine = '1';
      controls.appendChild(next);
    } else if (node.next) {
      const next = button(t('Continuer ▸', 'Continue ▸'), 'primary n0-next-node', () => {
        st.nodeId = node!.next ?? null;
        st.lineIndex = 0;
        persist();
        Audio.sfx('click');
        render();
      });
      next.dataset.n0NextNode = '1';
      controls.appendChild(next);
    } else {
      const end = button(
        call.ambient ? t('Classer l’ambiance', 'File the ambience') : t('Raccrocher — classer l’appel', 'Hang up — file the call'),
        'primary n0-end-call',
        () => endCall(call),
      );
      end.dataset.n0EndCall = '1';
      controls.appendChild(end);
    }

    const callPanel = h('section', {
      class: `n0-call${call.ambient ? ' is-ambient' : ''}`,
      'data-n0-call': call.id,
      'aria-label': pick(call.label),
    }, [
      h('div', { class: 'n0-call__head' }, [
        h('div', { class: 'n0-call__clock mono', text: call.clock }),
        h('div', { class: 'n0-call__id' }, [
          h('span', { class: `n0-call__tag mono${call.ambient ? ' teal' : ' amber'}`, text: call.ambient ? t('AMBIANCE', 'AMBIENCE') : `${t('APPEL', 'CALL')} ${scriptedSeen} / 5` }),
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
          h('b', { text: `${st.clues.length} / ${NIGHT0_CLUE_COUNT}` }),
        ]),
        st.clues.length
          ? h('ul', { class: 'n0-clue-list' }, st.clues.map((id) => {
              const clue = NIGHT0_CLUES[id];
              return clue ? h('li', { 'data-n0-clue-item': id }, [
                h('b', { text: pick(clue.title) }),
                h('span', { text: pick(clue.text) }),
              ]) : null;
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
        h('p', {
          text: t(
            'Nuit 0 est enregistrée dans son propre emplacement. Les sauvegardes des nuits 1 à 7 ne sont pas modifiées.',
            'Night 0 is stored in its own slot. Nights 1–7 saves are not modified.',
          ),
        }),
      ]),
    ]);

    const wrap = h('div', { class: 'night0-console' }, [
      h('div', { class: 'n0-top' }, [
        h('div', { class: 'n0-brand' }, [
          h('span', { class: 'n0-brand__title', text: 'THE LAST CALL' }),
          h('span', { class: 'n0-brand__sub mono', text: t('NUIT 0 — LE PREMIER APPEL', 'NIGHT 0 — THE FIRST CALL') }),
        ]),
        h('div', { class: 'n0-meters' }, [
          h('span', { class: 'n0-meter mono', 'data-n0-calls-meter': '1', text: `${t('APPELS', 'CALLS')} ${st.callsDone.length} / ${NIGHT0_CALLS.length}` }),
          h('span', { class: 'n0-meter mono', 'data-n0-clues-meter': '1', text: `${t('INDICES', 'CLUES')} ${st.clues.length} / ${NIGHT0_CLUE_COUNT}` }),
        ]),
        h('div', { class: 'n0-top__right' }, [
          h('span', { class: 'n0-separate mono', 'data-night0-separate': '1', text: t('SAUVEGARDE SÉPARÉE', 'SEPARATE SAVE') }),
          button(t('Quitter', 'Exit'), 'ghost small n0-exit', () => exit()),
        ]),
      ]),
      h('div', { class: 'n0-body' }, [callPanel, cluesEl]),
    ]);
    root.appendChild(wrap);
    const focusTarget = controls.querySelector('button') as HTMLElement | null;
    window.setTimeout(() => focusTarget?.focus({ preventScroll: true }), 0);
  };

  const nodeIndex = (call: Night0Call, nodeId: string): number => {
    const i = call.nodes.findIndex((n) => n.id === nodeId);
    return i < 0 ? 0 : i;
  };

  // ── Fin de la nuit 0 ──────────────────────────────────────────────────────
  const renderDone = (secretMsg = ''): void => {
    const wrap = h('div', { class: 'night0-done', 'data-night0-done': '1' }, [
      h('div', { class: 'night0-welcome__bg', style: `background-image:url('${import.meta.env.BASE_URL}art/dawn.jpg')`, 'aria-hidden': 'true' }),
      h('div', { class: 'night0-welcome__scrim', 'aria-hidden': 'true' }),
      h('div', { class: 'night0-welcome__inner' }, [
        topbar(),
        h('div', { class: 'night0-welcome__main' }, [
          h('div', { class: 'n0-eyebrow mono', text: t('NUIT 0 TERMINÉE', 'NIGHT 0 COMPLETE') }),
          h('h1', { class: 'n0-title', text: pick(NIGHT0_META.title) }),
          h('div', { class: 'n0-subtitle mono', text: pick(NIGHT0_META.subtitle) }),
          h('p', {
            class: 'n0-lead',
            text: t(
              'Vous avez écouté les six appels jusqu’au bout. Le standard de 1974 a entendu votre nom ; la ligne 0 reste allumée. Demain soir, le poste 04 sera à vous.',
              'You listened to all six calls to the end. The 1974 switchboard has heard your name; line 0 stays lit. Tomorrow night, desk 04 will be yours.',
            ),
          }),
          h('div', { class: 'n0-done__grid' }, [
            h('div', { class: 'n0-done__stat' }, [h('b', { text: String(st.callsDone.length) }), h('span', { text: t('appels classés — 5 voix et 1 ambiance', 'calls filed — 5 voices and 1 ambience') })]),
            h('div', { class: 'n0-done__stat' }, [h('b', { text: `${st.clues.length} / ${NIGHT0_CLUE_COUNT}` }), h('span', { text: t('indices au carnet', 'clues in the notebook') })]),
            h('div', { class: 'n0-done__stat' }, [h('b', { text: `${st.cinematics.length} / 2` }), h('span', { text: t('cinématiques vues', 'cutscenes watched') })]),
          ]),
          secretMsg ? h('div', { class: 'n0-secret', 'data-n0-secret': '1', text: secretMsg }) : null,
          h('p', {
            class: 'n0-note',
            text: t(
              'Sauvegarde séparée conservée. Les deux cinématiques de la nuit 0 sont débloquées dans la salle de projection. Les nuits 1 à 7 n’ont pas été touchées.',
              'Separate save kept. Both Night 0 cutscenes are unlocked in the projection room. Nights 1–7 were not touched.',
            ),
          }),
          h('div', { class: 'n0-actions' }, [
            (() => {
              const replayBtn = button(t('Rejouer la nuit 0', 'Replay Night 0'), 'primary n0-replay', () => {
                Audio.sfx('click');
                startFresh();
              });
              replayBtn.dataset.n0Replay = '1';
              return replayBtn;
            })(),
            (() => {
              const exitBtn = button(t('Retour au menu', 'Back to menu'), 'ghost n0-exit', () => exit());
              exitBtn.dataset.n0Exit = '1';
              return exitBtn;
            })(),
          ]),
        ]),
      ]),
    ]);
    root.appendChild(wrap);
    window.setTimeout(() => (root.querySelector('.n0-replay, .n0-exit') as HTMLElement | null)?.focus({ preventScroll: true }), 0);
  };

  // ── Aiguillage ────────────────────────────────────────────────────────────
  const render = (): void => {
    if (disposeCine) {
      const d = disposeCine;
      disposeCine = null;
      d();
    }
    root.innerHTML = '';
    liveRegion = h('div', { class: 'n0-sr', 'aria-live': 'polite', style: 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)' });
    if (!st.started) {
      renderWelcome();
      return;
    }
    if (st.finished) {
      renderDone();
      return;
    }
    if (st.stage === 'intro') {
      const shell = h('div', { class: 'night0-stage n0-stage--cine' }, [
        topbar(),
        h('div', { class: 'night0-stage__inner' }, [
          h('div', { class: 'n0-eyebrow mono', text: t('NUIT 0 — CINÉMATIQUE 1 / 2', 'NIGHT 0 — CUTSCENE 1 / 2') }),
          h('h2', { class: 'n0-stage__title', text: pick(NIGHT0_META.title) }),
        ]),
      ]);
      root.appendChild(shell);
      showCine('n0_intro', () => {
        st.stage = 'briefing';
        persist();
        render();
      });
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
    if (st.stage === 'outro') {
      const shell = h('div', { class: 'night0-stage n0-stage--cine' }, [
        topbar(),
        h('div', { class: 'night0-stage__inner' }, [
          h('div', { class: 'n0-eyebrow mono', text: t('NUIT 0 — CINÉMATIQUE 2 / 2', 'NIGHT 0 — CUTSCENE 2 / 2') }),
          h('h2', { class: 'n0-stage__title', text: t('L’aube du premier appel', 'The dawn of the first call') }),
        ]),
      ]);
      root.appendChild(shell);
      showCine('n0_outro', () => {
        st.stage = 'done';
        st.finished = true;
        st.finishedAt = Date.now();
        persist();
        const msg = opts.onComplete?.();
        if (msg && typeof (msg as Promise<string | void>).then === 'function') {
          void (msg as Promise<string | void>).then(
            (resolved) => renderDone(typeof resolved === 'string' ? resolved : ''),
            () => renderDone(),
          );
        } else {
          renderDone(typeof msg === 'string' ? msg : '');
        }
      });
      return;
    }
    renderDone();
  };

  render();
  void liveRegion;
  void announce;
  void NIGHT0_CLUES;
  void root;
}
