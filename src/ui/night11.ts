/**
 * v6.0 — NUIT 11 « LA DERNIÈRE NUIT » (interface, chargée à la demande).
 *
 * Conclusion de la saison 1 : 10 appels, 8 indices, 3 cinématiques, trois
 * choix décisifs (émetteur, fil, passé) et un choix final conditionnel.
 * Deux fins secrètes : `la_derniere_nuit` (19e) et `aube_claire` (20e, parfaite).
 * Sauvegarde séparée `tlc.night11.v1`, sans toucher aux sauvegardes 0–10.
 */
import '../v5_6_night0.css';
import '../v5_8_night9.css';
import '../v5_9_night11.css';
import { Audio } from '../core/audio';
import { ensureContentDictionary, getLocale, t, tr } from '../core/i18n';
import { emptyNight11State, loadNight11State, night10Flawless, night11DecisiveOk, redThreadComplete11, saveNight11State, type Night11State } from '../core/night11';
import { secondListenEndingReady, secondListenPerfectCoreReady } from '../core/second-listen';
import { profileGet } from '../core/profile';
import { recordProjectionSeen } from '../core/projection';
import type { Settings } from '../core/types';
import { h } from '../core/util';
import {
  NIGHT11_BRIEFING,
  NIGHT11_CALLS,
  NIGHT11_CINEMATICS,
  NIGHT11_CLUE_COUNT,
  NIGHT11_CLUES,
  NIGHT11_META,
  night11Node,
  type Night11Call,
  type Night11Choice,
  type Night11Text,
} from '../data/night11';
import { button } from './common';
import { markCineNight, paintCineArt } from '../core/cine-art';

export interface Night11Options {
  settings: Settings;
  onExit: () => void;
  /** Appelé une seule fois à la fin de la nuit 11 ; retourne le message des fins. */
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
  verite: ['VÉRITÉ', 'TRUTH'],
  silence: ['SILENCE', 'SILENCE'],
  nom: ['NOM', 'NAME'],
  oublier: ['OUBLI', 'ERASE'],
  page: ['PAGE', 'PAGE'],
  aube: ['AUBE', 'DAWN'],
  ecoute: ['ÉCOUTE', 'LISTEN'],
  double: ['DOUBLE AUBE', 'DOUBLE DAWN'],
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export async function renderNight11(host: HTMLElement, opts: Night11Options): Promise<void> {
  await ensureContentDictionary();
  const pick = (value: Night11Text): string => (getLocale() === 'en' ? value.en : value.fr);
  const whoLabel = (who: string): string => {
    const row = WHO[who];
    return row ? t(row[0], row[1]) : who.toUpperCase();
  };
  Audio.init(opts.settings);
  Audio.music('menu');
  Audio.setNight(11);
  Audio.ambience_('night');
  Audio.setRain(true);

  host.innerHTML = '';
  let st: Night11State = loadNight11State();
  let pendingAwards: string[] | null = null;
  let disposeCine: (() => void) | null = null;
  let liveRegion: HTMLElement | null = null;
  const readEndings = (): string[] => {
    try {
      const raw = profileGet('tlc.endings');
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  };
  const choiceAvailable = (choice: Night11Choice): boolean => {
    if (choice.requiresThread && !redThreadComplete11()) return false;
    if (choice.requiresEnding && !readEndings().includes(choice.requiresEnding)) return false;
    if (choice.requiresN10Flawless && !night10Flawless()) return false;
    // Le 8e indice (n11_derniere_page) est remis à la fin de l'appel 10 : au moment du choix, il faut les 7 précédents et aucune erreur.
    if (choice.requiresPerfect && !(st.errors === 0 && st.clues.length >= NIGHT11_CLUE_COUNT - 1)) return false;
    // v6.3 — Deuxième écoute : indices cachés et hypothèses cachées du plateau.
    if (choice.requiresHiddenClues && !secondListenEndingReady()) return false;
    if (choice.requiresHiddenBoard && !secondListenPerfectCoreReady()) return false;
    if (choice.final === 'double' && !night11DecisiveOk(st)) return false;
    return true;
  };

  const root = h('div', {
    class: 'night0',
    role: 'main',
    'data-night11-screen': '1',
    'aria-label': t('Nuit 11 — La dernière nuit', 'Night 11 — The Last Night'),
  });
  host.appendChild(root);

  const persist = (): void => {
    st = saveNight11State(st);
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
    Audio.setNight(11);
    Audio.ambience_('night');
    Audio.setRain(true);
    const fresh = emptyNight11State();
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
        h('span', { class: 'n0-brand__sub mono', text: t('NUIT 11 — LA DERNIÈRE NUIT', 'NIGHT 11 — THE LAST NIGHT') }),
      ]),
      h('div', { class: 'n0-top__right' }, [
        ...(extra ?? []),
        h('span', { class: 'n0-separate mono', 'data-night11-separate': '1', text: t('SAUVEGARDE SÉPARÉE', 'SEPARATE SAVE') }),
        button(t('Quitter', 'Exit'), 'ghost small n0-exit', () => exit()),
      ]),
    ]);

  // ── Accueil ───────────────────────────────────────────────────────────────
  const renderWelcome = (): void => {
    const wrap = h('div', { class: 'night0-welcome' }, [
      h('div', { class: 'night0-welcome__bg', style: `background-image:url('${import.meta.env.BASE_URL}art/scenes/n11-dawn.svg')`, 'aria-hidden': 'true' }),
      h('div', { class: 'night0-welcome__scrim', 'aria-hidden': 'true' }),
      h('div', { class: 'night0-welcome__inner' }, [
        topbar(),
        h('div', { class: 'night0-welcome__main' }, [
          h('div', { class: 'n0-eyebrow mono', text: t('DERNIÈRE NUIT — APRÈS LA NUIT 10', 'LAST NIGHT — AFTER NIGHT 10') }),
          h('h1', { class: 'n0-title', text: pick(NIGHT11_META.title) }),
          h('div', { class: 'n0-subtitle mono', text: pick(NIGHT11_META.subtitle) }),
          h('p', {
            class: 'n0-lead',
            text: t(
              'Dix appels ferment la saison : l’émetteur, le Fil, le passé du joueur et ce que SUTURE doit à Nora Vasseur. Trois décisions et un choix final, sous condition des hypothèses justes et de la fin déjà atteinte.',
              'Ten calls close the season: the transmitter, the Thread, the player’s past and what SUTURE owes Nora Vasseur. Three decisions and a final choice, conditioned by the true hypotheses and the ending already reached.',
            ),
          }),
          h('div', { class: 'n0-facts' }, [
            h('span', { class: 'n0-fact' }, [h('b', { text: '10' }), h('small', { text: t('APPELS', 'CALLS') })]),
            h('span', { class: 'n0-fact' }, [h('b', { text: '8' }), h('small', { text: t('INDICES', 'CLUES') })]),
            h('span', { class: 'n0-fact' }, [h('b', { text: '3' }), h('small', { text: t('CINÉMATIQUES', 'CUTSCENES') })]),
            h('span', { class: 'n0-fact' }, [h('b', { text: '4' }), h('small', { text: t('FINS', 'ENDINGS') })]),
            h('span', { class: 'n0-fact' }, [h('b', { text: pick(NIGHT11_META.duration) }), h('small', { text: t('DE JEU', 'PLAY TIME') })]),
          ]),
          h('p', {
            class: 'n0-note',
            text: t(
              'Débloquée après la nuit 10. La 19e fin « La dernière nuit » couronne la nuit 11 ; la 20e fin « Aube claire » exige la nuit 10 et la nuit 11 sans erreur, le Fil rouge complet et le choix de l’aube. Les 21e et 22e fins, « La deuxième écoute » et « Double aube », s’ouvrent uniquement avec les trois indices cachés révélés à la 2e écoute des appels. Votre progression est enregistrée à part : elle ne touche pas aux sauvegardes tlc.night0.v1 à tlc.night10.v1 ni à celles des autres profils.',
              'Unlocked after Night 10. The 19th ending “The Last Night” crowns Night 11; the 20th ending “Clear Dawn” requires Nights 10 and 11 without a mistake, the complete Red Thread and the dawn choice. The 21st and 22nd endings, “The Second Listen” and “Double Dawn”, only open with the three hidden clues revealed on each call’s 2nd listen. Your progress is saved separately: it does not touch saves tlc.night0.v1 to tlc.night10.v1 or those of other profiles.',
            ),
          }),
          h('div', { class: 'n0-actions' }, [
            (() => {
              const startBtn = button(t('Commencer la nuit 11', 'Start Night 11'), 'primary n0-start', () => {
                Audio.sfx('click');
                startFresh();
              });
              startBtn.dataset.n11Start = '1';
              return startBtn;
            })(),
          ]),
        ]),
      ]),
    ]);
    root.appendChild(wrap);
    window.setTimeout(() => (root.querySelector('[data-n11-start], [data-n11-replay]') as HTMLElement | null)?.focus({ preventScroll: true }), 0);
  };

  // ── Cinématiques de la nuit 11 ─────────────────────────────────────────────
  const showCine = (id: 'n11_intro' | 'n11_mid' | 'n11_outro', after: () => void): void => {
    const def = NIGHT11_CINEMATICS[id];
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
    const skipBtn = h('button', { class: 'cine__skip', type: 'button', 'data-n11-cine-skip': '1', text: t('Passer ▸', 'Skip ▸') });
    const nextBtn = button(t('Continuer ▸', 'Continue ▸'), 'primary small n0-cine__next', () => advance());
    nextBtn.dataset.n11CineNext = '1';
    const overlay = h('div', {
      class: 'cine n0-cine',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': `${t('Cinématique', 'Cutscene')} — ${tr(def.title)}`,
      'data-n11-cine': id,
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
        h('div', { class: 'n0-eyebrow mono', text: t('22 NOVEMBRE 2026 — 23 H 02', '22 NOVEMBER 2026 — 23:02') }),
        h('h2', { class: 'n0-stage__title', text: t('La dernière nuit commence.', 'The last night begins.') }),
        h('div', { class: 'n0-briefing' }, NIGHT11_BRIEFING.map((line) =>
          h('p', { class: 'n0-briefing__line', text: pick(line) }),
        )),
        h('div', { class: 'n0-actions' }, [
          button(t('Prendre le poste 04', 'Take desk 04'), 'primary n0-take-desk', () => {
            Audio.sfx('pickup');
            const first = NIGHT11_CALLS[0];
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
    window.setTimeout(() => (root.querySelector('[data-night11-screen] .n0-take-desk') as HTMLElement | null)?.focus({ preventScroll: true }), 0);
  };

  // ── Appels ────────────────────────────────────────────────────────────────
  const endCall = (call: Night11Call): void => {
    const gained = call.clues.filter((id) => !st.clues.includes(id));
    st.clues.push(...gained);
    if (!st.callsDone.includes(call.id)) st.callsDone.push(call.id);
    pendingAwards = gained;
    st.callIndex += 1;
    if (st.callIndex >= NIGHT11_CALLS.length) {
      // L'écran d'indice s'affiche d'abord ; le passage à l'aube se fait ensuite.
      st.stage = 'calls';
      st.nodeId = null;
      st.lineIndex = 0;
    } else {
      const next = NIGHT11_CALLS[st.callIndex];
      st.nodeId = next?.start ?? 'a';
      st.lineIndex = 0;
    }
    persist();
    Audio.sfx('click');
    render();
  };

  const choose = (call: Night11Call, nodeId: string, choiceIndex: number): void => {
    const node = night11Node(call, nodeId);
    const choice = node?.choices?.[choiceIndex];
    if (!choice) return;
    st.choices[`${call.id}:${nodeId}`] = String(choiceIndex);
    if (choice.decisive && choice.value) st.choices[`n11_${choice.decisive}`] = choice.value;
    if (choice.wrong) st.errors += 1;
    if (choice.final) st.choices.n11_final = choice.final;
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
    const lastCall = st.stage === 'outro' || st.callIndex >= NIGHT11_CALLS.length;
    const wrap = h('div', { class: 'night0-stage' }, [
      topbar(),
      h('div', { class: 'night0-stage__inner n0-award', 'data-n11-award': '1' }, [
        h('div', { class: 'n0-eyebrow mono', text: ids.length > 1 ? t('INDICES AJOUTÉS AU CARNET', 'CLUES ADDED TO THE NOTEBOOK') : t('INDICE AJOUTÉ AU CARNET', 'CLUE ADDED TO THE NOTEBOOK') }),
        h('h2', { class: 'n0-stage__title', text: ids.length > 1 ? t('Deux pièces du puzzle.', 'Two pieces of the puzzle.') : t('Une pièce du puzzle.', 'One piece of the puzzle.') }),
        h('div', { class: 'n0-award__list' }, ids.map((id) => {
          const clue = NIGHT11_CLUES[id];
          if (!clue) return null;
          return h('article', { class: 'n0-clue-card', 'data-n11-clue': id }, [
            h('div', { class: 'n0-clue-card__tag mono', text: `${t('INDICE', 'CLUE')} ${pad2(Math.max(1, st.clues.indexOf(id) + 1))} / ${pad2(NIGHT11_CLUE_COUNT)}` }),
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
                if (st.callIndex >= NIGHT11_CALLS.length) {
                  st.stage = 'outro';
                  persist();
                } else if (st.callIndex === 5 && !st.cinematics.includes('n11_mid')) {
                  st.stage = 'mid';
                  persist();
                }
                render();
              },
            );
            nextBtn.dataset.n11AwardNext = '1';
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
    const call = NIGHT11_CALLS[st.callIndex];
    if (!call) {
      st.stage = 'outro';
      persist();
      render();
      return;
    }
    let node = night11Node(call, st.nodeId);
    if (!node) {
      st.nodeId = call.start;
      st.lineIndex = 0;
      node = night11Node(call, st.nodeId);
      persist();
    }
    if (!node) return;
    const total = call.nodes.length;
    const scriptedSeen = NIGHT11_CALLS.slice(0, st.callIndex + 1).filter((c) => !c.ambient).length;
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
        const btn = h('button', { class: `n0-choice${choice.final === 'aube' ? ' n11-choice--aube' : ''}${choice.wrong ? ' n11-choice--wrong' : ''}`, type: 'button', 'data-n11-choice': String(i), 'data-n11-final': choice.final ?? '' }, [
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
      next.dataset.n11NextLine = '1';
      controls.appendChild(next);
    } else if (node.next) {
      const next = button(t('Continuer ▸', 'Continue ▸'), 'primary n0-next-node', () => {
        st.nodeId = node!.next ?? null;
        st.lineIndex = 0;
        persist();
        Audio.sfx('click');
        render();
      });
      next.dataset.n11NextNode = '1';
      controls.appendChild(next);
    } else {
      const end = button(
        call.ambient ? t('Classer l’ambiance', 'File the ambience') : t('Raccrocher — classer l’appel', 'Hang up — file the call'),
        'primary n0-end-call',
        () => endCall(call),
      );
      end.dataset.n11EndCall = '1';
      controls.appendChild(end);
    }

    const callPanel = h('section', {
      class: `n0-call${call.ambient ? ' is-ambient' : ''}`,
      'data-n11-call': call.id,
      'aria-label': pick(call.label),
    }, [
      h('div', { class: 'n0-call__head' }, [
        h('div', { class: 'n0-call__clock mono', text: call.clock }),
        h('div', { class: 'n0-call__id' }, [
          h('span', { class: `n0-call__tag mono${call.ambient ? ' teal' : ' amber'}`, text: call.ambient ? t('AMBIANCE', 'AMBIENCE') : `${t('APPEL', 'CALL')} ${scriptedSeen} / ${NIGHT11_CALLS.length}` }),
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
          h('b', { text: `${st.clues.length} / ${NIGHT11_CLUE_COUNT}` }),
        ]),
        st.clues.length
          ? h('ul', { class: 'n0-clue-list' }, st.clues.map((id) => {
              const clue = NIGHT11_CLUES[id];
              return clue ? h('li', { 'data-n11-clue-item': id }, [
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
          h('span', { class: 'n0-brand__sub mono', text: t('NUIT 11 — LA DERNIÈRE NUIT', 'NIGHT 11 — THE LAST NIGHT') }),
        ]),
        h('div', { class: 'n0-meters' }, [
          h('span', { class: 'n0-meter mono', 'data-n11-calls-meter': '1', text: `${t('APPELS', 'CALLS')} ${st.callsDone.length} / ${NIGHT11_CALLS.length}` }),
          h('span', { class: 'n0-meter mono', 'data-n11-clues-meter': '1', text: `${t('INDICES', 'CLUES')} ${st.clues.length} / ${NIGHT11_CLUE_COUNT}` }),
        ]),
        h('div', { class: 'n0-top__right' }, [
          h('span', { class: 'n0-separate mono', 'data-night11-separate': '1', text: t('SAUVEGARDE SÉPARÉE', 'SEPARATE SAVE') }),
          button(t('Quitter', 'Exit'), 'ghost small n0-exit', () => exit()),
        ]),
      ]),
      h('div', { class: 'n0-body' }, [callPanel, cluesEl]),
    ]);
    root.appendChild(wrap);
    const focusTarget = controls.querySelector('button') as HTMLElement | null;
    window.setTimeout(() => focusTarget?.focus({ preventScroll: true }), 0);
  };

  const nodeIndex = (call: Night11Call, nodeId: string): number => {
    const i = call.nodes.findIndex((n) => n.id === nodeId);
    return i < 0 ? 0 : i;
  };

  // ── Fin de la nuit 10 ──────────────────────────────────────────────────────
  const renderDone = (secretMsg = ''): void => {
    const isDouble = st.choices.n11_final === 'double' && st.errors === 0 && st.finished;
    const isSecond = st.choices.n11_final === 'ecoute' && st.finished;
    const isPerfect = st.choices.n11_final === 'aube' && st.errors === 0;
    const isLast = st.finished;
    const endingId = isDouble ? 'aube_double' : isSecond ? 'seconde_ecoute' : isPerfect ? 'aube_claire' : isLast ? 'la_derniere_nuit' : '';
    const bgArt = isDouble || isPerfect ? 'art/scenes/n11-dawn.svg' : 'art/scenes/n11-thread.svg';
    const wrap = h('div', {
      class: `night0-done n11-done${isDouble ? ' n11-ending--double' : ''}${isSecond ? ' n11-ending--second' : ''}${isPerfect ? ' n11-ending--perfect' : ''}${isLast ? ' n11-ending--last' : ''}`,
      'data-night11-done': '1',
      'data-n11-ending': endingId,
      'data-n11-perfect': isDouble || isPerfect ? '1' : '0',
      'data-n11-double': isDouble ? '1' : '0',
      'data-n11-second': isSecond ? '1' : '0',
    }, [
      h('div', { class: 'night0-welcome__bg n11-done__bg', style: `background-image:url('${import.meta.env.BASE_URL}${bgArt}')`, 'aria-hidden': 'true' }),
      h('div', { class: 'night0-welcome__scrim', 'aria-hidden': 'true' }),
      isDouble || isPerfect ? h('div', { class: 'n11-done__rays', 'aria-hidden': 'true' }) : null,
      h('div', { class: 'night0-welcome__inner' }, [
        topbar(),
        h('div', { class: 'night0-welcome__main' }, [
          h('div', {
            class: 'n0-eyebrow mono',
            text: isDouble
              ? t('FIN PARFAITE — 22 / 22', 'PERFECT ENDING — 22 / 22')
              : isSecond
                ? t('FIN SECRÈTE — 21 / 22', 'SECRET ENDING — 21 / 22')
                : isPerfect
                  ? t('FIN PARFAITE — 20 / 22', 'PERFECT ENDING — 20 / 22')
                  : t('NUIT 11 TERMINÉE — 19 / 22', 'NIGHT 11 COMPLETE — 19 / 22'),
          }),
          h('h1', {
            class: 'n0-title',
            text: isDouble
              ? t('DOUBLE AUBE', 'DOUBLE DAWN')
              : isSecond
                ? t('LA DEUXIÈME ÉCOUTE', 'THE SECOND LISTEN')
                : isPerfect
                  ? t('AUBE CLAIRE', 'CLEAR DAWN')
                  : t('LA DERNIÈRE NUIT', 'THE LAST NIGHT'),
          }),
          h('div', {
            class: 'n0-subtitle mono',
            text: isDouble
              ? t('Fin parfaite exigeante — la ligne a parlé deux fois, la saison se referme deux fois', 'Demanding perfect ending — the line spoke twice, the season closes twice')
              : isSecond
                ? t('Fin secrète — ce que la ligne taisait à la première écoute', 'Secret ending — what the line kept from the first listen')
                : isPerfect
                  ? t('Fin parfaite — la saison 1 se referme sans dette', 'Perfect ending — season 1 closes debt-free')
                  : t('Fin secrète — la dernière ligne se coupe', 'Secret ending — the last line cuts out'),
          }),
          isDouble
            ? h('div', { class: 'n11-perfect', 'data-n11-double-stage': '1' }, [
                h('p', { class: 'n11-perfect__line', text: t('Vous avez réuni les trois indices cachés, validé leurs trois hypothèses au plateau, puis réussi la nuit 10 et la nuit 11 sans aucune erreur. Au dernier appel, vous avez tenu la double aube.', 'You gathered the three hidden clues, validated their three hypotheses on the board, then cleared Nights 10 and 11 without a single mistake. At the last call, you held the double dawn.') }),
                h('p', { class: 'n11-perfect__line', text: t('Le registre rouge se referme sur sept pages justes et trois recoupements cachés. La porteuse 04,4 MHz se tait deux fois : une fois pour Nora, une fois pour ceux qui ont su réécouter.', 'The red register closes on seven true pages and three hidden links. The 04.4 MHz carrier falls silent twice: once for Nora, once for those who listened again.') }),
                h('p', { class: 'n11-perfect__line', text: t('Vingt-deux fins, vingt-deux pages : la saison 1 est refermée sans dette, et la deuxième écoute appartient enfin au jour.', 'Twenty-two endings, twenty-two pages: Season 1 is closed debt-free, and the second listen finally belongs to daylight.') }),
              ])
            : isSecond
              ? h('div', { class: 'n11-second', 'data-n11-second-stage': '1' }, [
                  h('p', { class: 'n11-perfect__line', text: t('Vous avez écouté chaque appel deux fois et retrouvé les trois indices cachés : le souffle avant Berthe, l’hésitation sur le prénom de Nora, le mot à l’envers dans le registre.', 'You listened to every call twice and found the three hidden clues: the breath before Berthe, the hesitation over Nora’s name, the backward word in the register.') }),
                  h('p', { class: 'n11-perfect__line', text: t('Au dernier appel, vous avez laissé la page ouverte et vous avez écouté la seconde ligne. Le standard noir a parlé deux fois : la saison 1 s’arrête sur une voix qui ne cache plus rien.', 'At the last call, you left the page open and listened to the second line. The black switchboard spoke twice: Season 1 ends on a voice that hides nothing anymore.') }),
                ])
              : isPerfect
                ? h('div', { class: 'n11-perfect', 'data-n11-perfect-stage': '1' }, [
                    h('p', { class: 'n11-perfect__line', text: t('Vous avez rendu la voix de Nora, relié les sept fils justes, dit votre nom et tenu l’aube. Aucune erreur dans la nuit 10, aucune dans la nuit 11.', 'You gave Nora’s voice back, linked the seven true threads, said your name and held the dawn. No mistake in Night 10, none in Night 11.') }),
                    h('p', { class: 'n11-perfect__line', text: t('Le registre rouge se referme sur sept pages justes. La porteuse 04,4 MHz ne tourne plus. Le relais de Mireval est froid avant le lever du jour.', 'The red register closes on seven true pages. The 04.4 MHz carrier no longer turns. The Mireval repeater is cold before sunrise.') }),
                    h('p', { class: 'n11-perfect__line', text: t('Maëlle Voss écoute la voix de Nora une dernière fois, puis la rend à sa mère. Léo Vasseur sort du centre 911 au matin, sans badge et sans ligne ouverte. La saison 1 est finie.', 'Maëlle Voss hears Nora’s voice one last time, then gives it back to her mother. Léo Vasseur leaves the 911 centre in the morning, with no badge and no open line. Season 1 is over.') }),
                  ])
                : h('p', {
                    class: 'n0-lead',
                    text: t(
                      'La dernière ligne se coupe. Le registre rouge se referme avec ses noms et ses dettes ; Bellgrave garde la trace de ce que vous avez répondu. La saison 1 s’arrête ici.',
                      'The last line cuts out. The red register closes with its names and debts; Bellgrave keeps the trace of what you answered. Season 1 stops here.',
                    ),
                  }),
          h('div', { class: 'n0-done__grid' }, [
            h('div', { class: 'n0-done__stat' }, [h('b', { text: String(st.callsDone.length) }), h('span', { text: t('appels classés', 'calls filed') })]),
            h('div', { class: 'n0-done__stat' }, [h('b', { text: `${st.clues.length} / ${NIGHT11_CLUE_COUNT}` }), h('span', { text: t('indices au carnet', 'clues in the notebook') })]),
            h('div', { class: 'n0-done__stat' }, [h('b', { text: `${st.cinematics.length} / 3` }), h('span', { text: t('cinématiques vues', 'cutscenes watched') })]),
            h('div', { class: 'n0-done__stat' }, [h('b', { text: String(st.errors) }), h('span', { text: t('erreurs', 'mistakes') })]),
          ]),
          secretMsg ? h('div', { class: 'n0-secret', 'data-n11-secret': '1', text: secretMsg }) : null,
          isDouble
            ? h('div', { class: 'n11-perfect__seal mono', 'data-n11-double-seal': '1', text: t('22 / 22 FINS — COMPLÉTION DE LA GALERIE 100 %', '22 / 22 ENDINGS — GALLERY COMPLETION 100%') })
            : isSecond
              ? h('div', { class: 'n11-perfect__seal mono', 'data-n11-second-seal': '1', text: t('21 / 22 FINS — ÉCOUTE LIBRE ET ACCESSIBILITÉ', '21 / 22 ENDINGS — FREE LISTEN AND ACCESSIBILITY') })
              : isPerfect
                ? h('div', { class: 'n11-perfect__seal mono', 'data-n11-perfect-seal': '1', text: t('20 / 22 FINS — DEUX FINS CACHÉES À DÉCOUVRIR', '20 / 22 ENDINGS — TWO HIDDEN ENDINGS TO FIND') })
                : null,
          h('p', {
            class: 'n0-note',
            text: t(
              'Sauvegarde séparée tlc.night11.v1 conservée. Les trois cinématiques de la nuit 11 sont débloquées dans la salle de projection. Les sauvegardes tlc.night0.v1 à tlc.night10.v1, les profils, les Archives, La Boucle, la Nuit blanche, les sous-titres et l’accessibilité n’ont pas été touchés.',
              'Separate save tlc.night11.v1 kept. All three Night 11 cutscenes are unlocked in the projection room. Saves tlc.night0.v1 to tlc.night10.v1, profiles, Archives, The Loop, White Night, subtitles and accessibility were not touched.',
            ),
          }),
          h('div', { class: 'n0-actions' }, [
            (() => {
              const replayBtn = button(t('Rejouer la nuit 11', 'Replay Night 11'), 'primary n0-replay', () => {
                Audio.sfx('click');
                startFresh();
              });
              replayBtn.dataset.n11Replay = '1';
              return replayBtn;
            })(),
            (() => {
              const exitBtn = button(t('Retour au menu', 'Back to menu'), 'ghost n0-exit', () => exit());
              exitBtn.dataset.n11Exit = '1';
              return exitBtn;
            })(),
          ]),
        ]),
      ]),
    ]);
    root.appendChild(wrap);
    if (isDouble || isPerfect) {
      Audio.ambience_('aube');
      Audio.sfx('dawn');
    } else if (isSecond) {
      Audio.sfx('chime');
    }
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
          h('div', { class: 'n0-eyebrow mono', text: t('NUIT 11 — CINÉMATIQUE 1 / 3', 'NIGHT 11 — CUTSCENE 1 / 3') }),
          h('h2', { class: 'n0-stage__title', text: pick(NIGHT11_META.title) }),
        ]),
      ]);
      root.appendChild(shell);
      showCine('n11_intro', () => {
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
    if (st.stage === 'mid') {
      const shell = h('div', { class: 'night0-stage n0-stage--cine', 'data-n11-mid-shell': '1' }, [
        topbar(),
        h('div', { class: 'night0-stage__inner' }, [
          h('div', { class: 'n0-eyebrow mono', text: t('NUIT 11 — CINÉMATIQUE 2 / 3', 'NIGHT 11 — CUTSCENE 2 / 3') }),
          h('h2', { class: 'n0-stage__title', text: t('Le registre rouge s’ouvre', 'The red register opens') }),
        ]),
      ]);
      root.appendChild(shell);
      showCine('n11_mid', () => {
        st.stage = 'calls';
        const next = NIGHT11_CALLS[st.callIndex];
        st.nodeId = next?.start ?? 'a';
        st.lineIndex = 0;
        persist();
        render();
      });
      return;
    }
    if (st.stage === 'outro') {
      const shell = h('div', { class: 'night0-stage n0-stage--cine' }, [
        topbar(),
        h('div', { class: 'night0-stage__inner' }, [
          h('div', { class: 'n0-eyebrow mono', text: t('NUIT 11 — CINÉMATIQUE 3 / 3', 'NIGHT 11 — CUTSCENE 3 / 3') }),
          h('h2', { class: 'n0-stage__title', text: t('La dernière nuit se termine', 'The last night ends') }),
        ]),
      ]);
      root.appendChild(shell);
      showCine('n11_outro', () => {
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
  void NIGHT11_CLUES;
  void root;
}
