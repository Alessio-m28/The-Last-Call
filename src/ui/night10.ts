/**
 * v5.9 — NUIT 10 « L’ÉMETTEUR » (interface, chargée à la demande).
 *
 * Dernier appel de l'arc : 9 appels entrants, 8 indices, 2 cinématiques,
 * 1 choix final (émettre ou éteindre) et 18e fin cachée « L'Émetteur ».
 * Sauvegarde séparée `tlc.night10.v1`, sans toucher aux sauvegardes 1–9.
 */
import '../v5_6_night0.css';
import '../v5_8_night9.css';
import '../v5_9_night10.css';
import { Audio } from '../core/audio';
import { ensureContentDictionary, getLocale, t, tr } from '../core/i18n';
import { emptyNight10State, loadNight10State, saveNight10State, type Night10State } from '../core/night10';
import { recordProjectionSeen } from '../core/projection';
import type { Settings } from '../core/types';
import { h } from '../core/util';
import {
  NIGHT10_BRIEFING,
  NIGHT10_CALLS,
  NIGHT10_CINEMATICS,
  NIGHT10_CLUE_COUNT,
  NIGHT10_CLUES,
  NIGHT10_META,
  night10Node,
  type Night10Call,
  type Night10Text,
} from '../data/night10';
import { button } from './common';
import { markCineNight, paintCineArt } from '../core/cine-art';

export interface Night10Options {
  settings: Settings;
  onExit: () => void;
  /** Appelé une seule fois à la fin de la nuit 10 ; peut retourner un message (fin secrète). */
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
  rester: ['RELEVER', 'TAKE OVER'],
  partir: ['RACCROCHER', 'HANG UP'],
  relier: ['RELIER', 'LINK'],
  couper: ['COUPER', 'CUT'],
  emettre: ['ÉMETTRE', 'BROADCAST'],
  eteindre: ['ÉTEINDRE', 'SHUT DOWN'],
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export async function renderNight10(host: HTMLElement, opts: Night10Options): Promise<void> {
  await ensureContentDictionary();
  const pick = (value: Night10Text): string => (getLocale() === 'en' ? value.en : value.fr);
  const whoLabel = (who: string): string => {
    const row = WHO[who];
    return row ? t(row[0], row[1]) : who.toUpperCase();
  };
  Audio.init(opts.settings);
  Audio.music('menu');
  Audio.setNight(10);
  Audio.ambience_('night');
  Audio.setRain(true);

  host.innerHTML = '';
  let st: Night10State = loadNight10State();
  let pendingAwards: string[] | null = null;
  let disposeCine: (() => void) | null = null;
  let liveRegion: HTMLElement | null = null;

  const root = h('div', {
    class: 'night0',
    role: 'main',
    'data-night10-screen': '1',
    'aria-label': t('Nuit 10 — L’émetteur', 'Night 10 — The Transmitter'),
  });
  host.appendChild(root);

  const persist = (): void => {
    st = saveNight10State(st);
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
    const fresh = emptyNight10State();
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
        h('span', { class: 'n0-brand__sub mono', text: t('NUIT 10 — L’ÉMETTEUR', 'NIGHT 10 — THE TRANSMITTER') }),
      ]),
      h('div', { class: 'n0-top__right' }, [
        ...(extra ?? []),
        h('span', { class: 'n0-separate mono', 'data-night10-separate': '1', text: t('SAUVEGARDE SÉPARÉE', 'SEPARATE SAVE') }),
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
          h('div', { class: 'n0-eyebrow mono', text: t('DERNIER APPEL — APRÈS LA NUIT 9', 'LAST CALL — AFTER NIGHT 9') }),
          h('h1', { class: 'n0-title', text: pick(NIGHT10_META.title) }),
          h('div', { class: 'n0-subtitle mono', text: pick(NIGHT10_META.subtitle) }),
          h('p', {
            class: 'n0-lead',
            text: t(
              'Le centre est vide, mais le poste 04 capte une porteuse sur 04,4 MHz : un émetteur de secours SUTURE diffuse en boucle la voix de Nora Vasseur depuis 2011. Neuf appels, huit indices, et une dernière émission à trancher.',
              'The centre is empty, yet desk 04 picks up a carrier on 04.4 MHz: a SUTURE backup transmitter has been looping Nora Vasseur’s voice since 2011. Nine calls, eight clues, and one final broadcast to decide.',
            ),
          }),
          h('div', { class: 'n0-facts' }, [
            h('span', { class: 'n0-fact' }, [h('b', { text: '9' }), h('small', { text: t('APPELS', 'CALLS') })]),
            h('span', { class: 'n0-fact' }, [h('b', { text: '8' }), h('small', { text: t('INDICES', 'CLUES') })]),
            h('span', { class: 'n0-fact' }, [h('b', { text: '2' }), h('small', { text: t('CINÉMATIQUES', 'CUTSCENES') })]),
            h('span', { class: 'n0-fact' }, [h('b', { text: '1' }), h('small', { text: t('FIN CACHÉE', 'HIDDEN ENDING') })]),
            h('span', { class: 'n0-fact' }, [h('b', { text: pick(NIGHT10_META.duration) }), h('small', { text: t('DE JEU', 'PLAY TIME') })]),
          ]),
          h('p', {
            class: 'n0-note',
            text: t(
              'Débloquée après la nuit 9. La fin cachée exige les sept hypothèses justes du Fil rouge. Votre progression est enregistrée à part : elle ne touche pas aux sauvegardes des nuits 1 à 7, à la nuit 0, aux nuits 8 et 9 ni à celles des autres profils.',
              'Unlocked after Night 9. The hidden ending requires all seven true Red Thread hypotheses. Your progress is saved separately: it does not touch the nights 1–7 saves, Night 0, Nights 8 and 9 or those of other profiles.',
            ),
          }),
          h('div', { class: 'n0-actions' }, [
            (() => {
              const startBtn = button(t('Commencer la nuit 10', 'Start Night 10'), 'primary n0-start', () => {
                Audio.sfx('click');
                startFresh();
              });
              startBtn.dataset.n10Start = '1';
              return startBtn;
            })(),
          ]),
        ]),
      ]),
    ]);
    root.appendChild(wrap);
    window.setTimeout(() => (root.querySelector('[data-n10-start], [data-n10-replay]') as HTMLElement | null)?.focus({ preventScroll: true }), 0);
  };

  // ── Cinématiques de la nuit 10 ─────────────────────────────────────────────
  const showCine = (id: 'n10_intro' | 'n10_outro', after: () => void): void => {
    const def = NIGHT10_CINEMATICS[id];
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
    const skipBtn = h('button', { class: 'cine__skip', type: 'button', 'data-n10-cine-skip': '1', text: t('Passer ▸', 'Skip ▸') });
    const nextBtn = button(t('Continuer ▸', 'Continue ▸'), 'primary small n0-cine__next', () => advance());
    nextBtn.dataset.n10CineNext = '1';
    const overlay = h('div', {
      class: 'cine n0-cine',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': `${t('Cinématique', 'Cutscene')} — ${tr(def.title)}`,
      'data-n10-cine': id,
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
        h('div', { class: 'n0-eyebrow mono', text: t('21 NOVEMBRE 2026 — 22 H 04', '21 NOVEMBER 2026 — 22:04') }),
        h('h2', { class: 'n0-stage__title', text: t('La porteuse est ouverte.', 'The carrier is open.') }),
        h('div', { class: 'n0-briefing' }, NIGHT10_BRIEFING.map((line) =>
          h('p', { class: 'n0-briefing__line', text: pick(line) }),
        )),
        h('div', { class: 'n0-actions' }, [
          button(t('Prendre le poste 04', 'Take desk 04'), 'primary n0-take-desk', () => {
            Audio.sfx('pickup');
            const first = NIGHT10_CALLS[0];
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
    window.setTimeout(() => (root.querySelector('[data-night10-screen] .n0-take-desk') as HTMLElement | null)?.focus({ preventScroll: true }), 0);
  };

  // ── Appels ────────────────────────────────────────────────────────────────
  const endCall = (call: Night10Call): void => {
    const gained = call.clues.filter((id) => !st.clues.includes(id));
    st.clues.push(...gained);
    if (!st.callsDone.includes(call.id)) st.callsDone.push(call.id);
    pendingAwards = gained;
    st.callIndex += 1;
    if (st.callIndex >= NIGHT10_CALLS.length) {
      // L'écran d'indice s'affiche d'abord ; le passage à l'aube se fait ensuite.
      st.stage = 'calls';
      st.nodeId = null;
      st.lineIndex = 0;
    } else {
      const next = NIGHT10_CALLS[st.callIndex];
      st.nodeId = next?.start ?? 'a';
      st.lineIndex = 0;
    }
    persist();
    Audio.sfx('click');
    render();
  };

  const choose = (call: Night10Call, nodeId: string, choiceIndex: number): void => {
    const node = night10Node(call, nodeId);
    const choice = node?.choices?.[choiceIndex];
    if (!choice) return;
    st.choices[`${call.id}:${nodeId}`] = String(choiceIndex);
    if (choice.final) st.choices.n10_final = choice.final;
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
    const lastCall = st.stage === 'outro' || st.callIndex >= NIGHT10_CALLS.length;
    const wrap = h('div', { class: 'night0-stage' }, [
      topbar(),
      h('div', { class: 'night0-stage__inner n0-award', 'data-n10-award': '1' }, [
        h('div', { class: 'n0-eyebrow mono', text: ids.length > 1 ? t('INDICES AJOUTÉS AU CARNET', 'CLUES ADDED TO THE NOTEBOOK') : t('INDICE AJOUTÉ AU CARNET', 'CLUE ADDED TO THE NOTEBOOK') }),
        h('h2', { class: 'n0-stage__title', text: ids.length > 1 ? t('Deux pièces du puzzle.', 'Two pieces of the puzzle.') : t('Une pièce du puzzle.', 'One piece of the puzzle.') }),
        h('div', { class: 'n0-award__list' }, ids.map((id) => {
          const clue = NIGHT10_CLUES[id];
          if (!clue) return null;
          return h('article', { class: 'n0-clue-card', 'data-n10-clue': id }, [
            h('div', { class: 'n0-clue-card__tag mono', text: `${t('INDICE', 'CLUE')} ${pad2(Math.max(1, st.clues.indexOf(id) + 1))} / ${pad2(NIGHT10_CLUE_COUNT)}` }),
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
                if (st.callIndex >= NIGHT10_CALLS.length) {
                  st.stage = 'outro';
                  persist();
                }
                render();
              },
            );
            nextBtn.dataset.n10AwardNext = '1';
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
    const call = NIGHT10_CALLS[st.callIndex];
    if (!call) {
      st.stage = 'outro';
      persist();
      render();
      return;
    }
    let node = night10Node(call, st.nodeId);
    if (!node) {
      st.nodeId = call.start;
      st.lineIndex = 0;
      node = night10Node(call, st.nodeId);
      persist();
    }
    if (!node) return;
    const total = call.nodes.length;
    const scriptedSeen = NIGHT10_CALLS.slice(0, st.callIndex + 1).filter((c) => !c.ambient).length;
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
        const btn = h('button', { class: 'n0-choice', type: 'button', 'data-n10-choice': String(i) }, [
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
      next.dataset.n10NextLine = '1';
      controls.appendChild(next);
    } else if (node.next) {
      const next = button(t('Continuer ▸', 'Continue ▸'), 'primary n0-next-node', () => {
        st.nodeId = node!.next ?? null;
        st.lineIndex = 0;
        persist();
        Audio.sfx('click');
        render();
      });
      next.dataset.n10NextNode = '1';
      controls.appendChild(next);
    } else {
      const end = button(
        call.ambient ? t('Classer l’ambiance', 'File the ambience') : t('Raccrocher — classer l’appel', 'Hang up — file the call'),
        'primary n0-end-call',
        () => endCall(call),
      );
      end.dataset.n10EndCall = '1';
      controls.appendChild(end);
    }

    const callPanel = h('section', {
      class: `n0-call${call.ambient ? ' is-ambient' : ''}`,
      'data-n10-call': call.id,
      'aria-label': pick(call.label),
    }, [
      h('div', { class: 'n0-call__head' }, [
        h('div', { class: 'n0-call__clock mono', text: call.clock }),
        h('div', { class: 'n0-call__id' }, [
          h('span', { class: `n0-call__tag mono${call.ambient ? ' teal' : ' amber'}`, text: call.ambient ? t('AMBIANCE', 'AMBIENCE') : `${t('APPEL', 'CALL')} ${scriptedSeen} / ${NIGHT10_CALLS.length}` }),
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
          h('b', { text: `${st.clues.length} / ${NIGHT10_CLUE_COUNT}` }),
        ]),
        st.clues.length
          ? h('ul', { class: 'n0-clue-list' }, st.clues.map((id) => {
              const clue = NIGHT10_CLUES[id];
              return clue ? h('li', { 'data-n10-clue-item': id }, [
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
            'La nuit 10 est enregistrée dans son propre emplacement. Les sauvegardes des nuits 1 à 7, de la nuit 0, de la nuit 8 et de la nuit 9 ne sont pas modifiées.',
            'Night 10 is stored in its own slot. Nights 1–7, Night 0, Night 8 and Night 9 saves are not modified.',
          ),
        }),
      ]),
    ]);

    const wrap = h('div', { class: 'night0-console' }, [
      h('div', { class: 'n0-top' }, [
        h('div', { class: 'n0-brand' }, [
          h('span', { class: 'n0-brand__title', text: 'THE LAST CALL' }),
          h('span', { class: 'n0-brand__sub mono', text: t('NUIT 10 — L’ÉMETTEUR', 'NIGHT 10 — THE TRANSMITTER') }),
        ]),
        h('div', { class: 'n0-meters' }, [
          h('span', { class: 'n0-meter mono', 'data-n10-calls-meter': '1', text: `${t('APPELS', 'CALLS')} ${st.callsDone.length} / ${NIGHT10_CALLS.length}` }),
          h('span', { class: 'n0-meter mono', 'data-n10-clues-meter': '1', text: `${t('INDICES', 'CLUES')} ${st.clues.length} / ${NIGHT10_CLUE_COUNT}` }),
        ]),
        h('div', { class: 'n0-top__right' }, [
          h('span', { class: 'n0-separate mono', 'data-night10-separate': '1', text: t('SAUVEGARDE SÉPARÉE', 'SEPARATE SAVE') }),
          button(t('Quitter', 'Exit'), 'ghost small n0-exit', () => exit()),
        ]),
      ]),
      h('div', { class: 'n0-body' }, [callPanel, cluesEl]),
    ]);
    root.appendChild(wrap);
    const focusTarget = controls.querySelector('button') as HTMLElement | null;
    window.setTimeout(() => focusTarget?.focus({ preventScroll: true }), 0);
  };

  const nodeIndex = (call: Night10Call, nodeId: string): number => {
    const i = call.nodes.findIndex((n) => n.id === nodeId);
    return i < 0 ? 0 : i;
  };

  // ── Fin de la nuit 10 ──────────────────────────────────────────────────────
  const renderDone = (secretMsg = ''): void => {
    const wrap = h('div', { class: 'night0-done', 'data-night10-done': '1' }, [
      h('div', { class: 'night0-welcome__bg', style: `background-image:url('${import.meta.env.BASE_URL}art/dawn.jpg')`, 'aria-hidden': 'true' }),
      h('div', { class: 'night0-welcome__scrim', 'aria-hidden': 'true' }),
      h('div', { class: 'night0-welcome__inner' }, [
        topbar(),
        h('div', { class: 'night0-welcome__main' }, [
          h('div', { class: 'n0-eyebrow mono', text: t('NUIT 10 TERMINÉE', 'NIGHT 10 COMPLETE') }),
          h('h1', { class: 'n0-title', text: pick(NIGHT10_META.title) }),
          h('div', { class: 'n0-subtitle mono', text: pick(NIGHT10_META.subtitle) }),
          h('p', {
            class: 'n0-lead',
            text: t(
              'La porteuse 04,4 MHz s’est tue. La boucle de Nora est refermée, ou son enregistrement a cessé d’être diffusé — c’est vous qui avez tranché. Le poste 04 ne sonne plus.',
              'The 04.4 MHz carrier has fallen silent. Nora’s loop is closed, or her recording has stopped broadcasting — you made the choice. Desk 04 no longer rings.',
            ),
          }),
          h('div', { class: 'n0-done__grid' }, [
            h('div', { class: 'n0-done__stat' }, [h('b', { text: String(st.callsDone.length) }), h('span', { text: t('appels entrants classés', 'incoming calls filed') })]),
            h('div', { class: 'n0-done__stat' }, [h('b', { text: `${st.clues.length} / ${NIGHT10_CLUE_COUNT}` }), h('span', { text: t('indices au carnet', 'clues in the notebook') })]),
            h('div', { class: 'n0-done__stat' }, [h('b', { text: `${st.cinematics.length} / 2` }), h('span', { text: t('cinématiques vues', 'cutscenes watched') })]),
          ]),
          secretMsg ? h('div', { class: 'n0-secret', 'data-n10-secret': '1', text: secretMsg }) : null,
          h('p', {
            class: 'n0-note',
            text: t(
              'Sauvegarde séparée conservée. Les deux cinématiques de la nuit 10 sont débloquées dans la salle de projection. Les sauvegardes des nuits 1 à 7, de la nuit 0, de la nuit 8 et de la nuit 9 n’ont pas été touchées.',
              'Separate save kept. Both Night 10 cutscenes are unlocked in the projection room. Nights 1–7, Night 0, Night 8 and Night 9 saves were not touched.',
            ),
          }),
          h('div', { class: 'n0-actions' }, [
            (() => {
              const replayBtn = button(t('Rejouer la nuit 10', 'Replay Night 10'), 'primary n0-replay', () => {
                Audio.sfx('click');
                startFresh();
              });
              replayBtn.dataset.n10Replay = '1';
              return replayBtn;
            })(),
            (() => {
              const exitBtn = button(t('Retour au menu', 'Back to menu'), 'ghost n0-exit', () => exit());
              exitBtn.dataset.n10Exit = '1';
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
          h('div', { class: 'n0-eyebrow mono', text: t('NUIT 10 — CINÉMATIQUE 1 / 2', 'NIGHT 10 — CUTSCENE 1 / 2') }),
          h('h2', { class: 'n0-stage__title', text: pick(NIGHT10_META.title) }),
        ]),
      ]);
      root.appendChild(shell);
      showCine('n10_intro', () => {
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
          h('div', { class: 'n0-eyebrow mono', text: t('NUIT 10 — CINÉMATIQUE 2 / 2', 'NIGHT 10 — CUTSCENE 2 / 2') }),
          h('h2', { class: 'n0-stage__title', text: t('L’émetteur se tait', 'The transmitter falls silent') }),
        ]),
      ]);
      root.appendChild(shell);
      showCine('n10_outro', () => {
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
  void NIGHT10_CLUES;
  void root;
}
