/**
 * v5.4 — LES APPELS MANQUÉS (onglet du Dossier).
 * Six appels récupérables après la nuit correspondante ; chacun donne un
 * indice et un morceau d'histoire. Lecteur accessible (clavier, doigt).
 */
import { announce } from '../core/a11y';
import { choiceTag, getLocale, t } from '../core/i18n';
import { h } from '../core/util';
import { MISSED_CALLS } from '../data/calls/missed';
import {
  MISSED_CALL_IDS,
  isMissedUnlocked,
  loadMissedStore,
  recordMissedPlayed,
} from '../core/missed';
import { CLUES } from '../data/clues';
import { speakerName } from '../data/characters';
import type { CallDef, CallNode, Speaker } from '../core/types';
import { button } from './common';

export interface MissedUiOptions {
  /** Nuits terminées par le profil actif (déblocage des appels manqués). */
  completedNights: number[];
  /** Un appel vient d'être écouté (indice ajouté au profil, à la sauvegarde active). */
  onPlayed?: (callId: string, clueId: string | undefined, first: boolean) => void;
  /** Succès v5.4 à débloquer (toast + stockage). */
  onAchievement?: (id: string) => void;
}

export function renderMissed(host: HTMLElement, opts: MissedUiOptions): void {
  host.innerHTML = '';
  host.classList.add('codex-grid--missed');
  const root = h('div', { class: 'missed-ui', 'data-missed': '1' });
  host.appendChild(root);
  let cleanupKey: (() => void) | null = null;

  function clearKey(): void {
    cleanupKey?.();
    cleanupKey = null;
  }

  function lineSpeaker(who: string, caller: string): string {
    if (who === 'appelant') return caller;
    if (who === 'narrateur') return '';
    if (who === 'vous') return t('Vous', 'You');
    try {
      return speakerName(who as Speaker, caller) || who;
    } catch {
      return who;
    }
  }

  function showList(): void {
    clearKey();
    root.innerHTML = '';
    const store = loadMissedStore();
    const played = store.played.length;
    const unlockedCount = MISSED_CALL_IDS.filter((_, i) => isMissedUnlocked(i + 1, opts.completedNights)).length;
    root.append(
      h('div', { class: 'missed-head' }, [
        h('div', { class: 'missed-head__stats', role: 'status', 'aria-live': 'polite' }, [
          h('span', { class: 'board-chip', 'data-missed-count': '1' }, [h('small', { text: t('Écoutés', 'Listened') }), h('b', { text: `${played} / ${MISSED_CALLS.length}` })]),
          h('span', { class: 'board-chip', 'data-missed-unlocked': '1' }, [h('small', { text: t('Débloqués', 'Unlocked') }), h('b', { text: `${unlockedCount} / ${MISSED_CALLS.length}` })]),
        ]),
        h('p', {
          class: 'small dim',
          text: t(
            'Six appels que vous n’avez pas décrochés pendant les nuits 1 à 6. Terminez une nuit pour retrouver son appel manqué. Chaque écoute ajoute un indice au Dossier, utilisable dans les recoupements et le tableau d’enquête, et un morceau d’histoire — sans changer la fin.',
            'Six calls you did not pick up during nights 1 to 6. Finish a night to recover its missed call. Each listen adds a clue to the Dossier, usable in deductions and on the investigation board, and a piece of story — without changing the ending.',
          ),
        }),
      ]),
    );
    const grid = h('div', { class: 'missed-grid', role: 'list' });
    MISSED_CALLS.forEach((call, i) => {
      const night = i + 1;
      const unlocked = isMissedUnlocked(night, opts.completedNights);
      const isPlayed = store.played.includes(call.id);
      const meta = h(
        'article',
        {
          class: `missed-card${unlocked ? '' : ' locked'}${isPlayed ? ' played' : ''}`,
          role: 'listitem',
          'data-missed-id': call.id,
          'data-missed-unlocked': unlocked ? '1' : '0',
          'data-missed-played': isPlayed ? '1' : '0',
        },
        [
          h('div', { class: 'missed-card__head' }, [
            h('span', { class: 'tag', text: `${t('APPEL MANQUÉ', 'MISSED CALL')} — ${t('NUIT', 'NIGHT')} ${night}` }),
            isPlayed ? h('span', { class: 'tag amber', text: t('ÉCOUTÉ', 'LISTENED') }) : null,
          ]),
          h('b', { class: 'missed-card__title', text: unlocked ? (call.label ?? call.from) : t('Appel manqué non retrouvé', 'Missed call not recovered') }),
          h('div', { class: 'missed-card__from mono small', text: unlocked ? `${call.from} · ${call.number}` : '??? · ???' }),
          h('p', {
            class: 'small dim',
            text: unlocked
              ? t('Écoutez l’appel et récupérez son indice.', 'Listen to the call and recover its clue.')
              : t(`Terminez la nuit ${night} pour retrouver cet appel manqué.`, `Finish night ${night} to recover this missed call.`),
          }),
        ],
      );
      if (unlocked) {
        const b = button(isPlayed ? t('Réécouter', 'Listen again') : t('Écouter l’appel', 'Listen to the call'), `small ${isPlayed ? '' : 'primary'}`, () => showPlayer(call));
        b.setAttribute('data-missed-open', call.id);
        meta.appendChild(h('div', { class: 'missed-card__row' }, [b]));
      } else {
        const b = button(t('Verrouillé', 'Locked'), 'small', () => {});
        (b as HTMLButtonElement).disabled = true;
        b.setAttribute('data-missed-open', call.id);
        meta.appendChild(h('div', { class: 'missed-card__row' }, [b]));
      }
      grid.appendChild(meta);
    });
    root.appendChild(grid);
    announce(`${t('Appels manqués', 'Missed calls')} : ${played} / ${MISSED_CALLS.length}`);
  }

  function showPlayer(call: CallDef): void {
    clearKey();
    root.innerHTML = '';
    const night = call.night;
    let nodeId: string | null = call.start;
    let finished = false;
    const player = h('article', {
      class: 'missed-player',
      'data-missed-player': call.id,
      tabindex: '-1',
      role: 'region',
      'aria-label': `${t('Appel manqué', 'Missed call')} — ${t('Nuit', 'Night')} ${night} : ${call.label ?? call.from}`,
    });
    const body = h('div', { class: 'missed-player__body' });
    const actions = h('div', { class: 'missed-player__actions' });
    const header = h('div', { class: 'missed-player__head' }, [
      h('span', { class: 'tag amber', text: `${t('APPEL MANQUÉ', 'MISSED CALL')} — ${t('NUIT', 'NIGHT')} ${night}` }),
      h('h3', { text: call.label ?? call.from }),
      h('div', { class: 'mono small dim', text: `${call.from} · ${call.number}` }),
    ]);
    player.append(header, body, actions);
    root.appendChild(player);
    player.focus({ preventScroll: true });
    announce(`${t('Appel manqué', 'Missed call')} — ${t('Nuit', 'Night')} ${night} : ${call.label ?? call.from}`);

    function node(): CallNode | undefined {
      return call.nodes.find((n) => n.id === nodeId);
    }

    function finish(): void {
      if (finished) return;
      finished = true;
      const res = recordMissedPlayed(call.id);
      const clueId = res.clueId;
      opts.onPlayed?.(call.id, clueId, res.first);
      const count = loadMissedStore().played.length;
      if (count >= 1) opts.onAchievement?.('missed_first');
      if (count >= 3) opts.onAchievement?.('missed_three');
      if (count >= 6) opts.onAchievement?.('missed_all');
      const clue = clueId ? CLUES[clueId] : undefined;
      body.innerHTML = '';
      actions.innerHTML = '';
      body.append(
        h('p', { class: 'missed-player__end', text: t('L’appel se termine. Le standard garde la trace de cette voix.', 'The call ends. The switchboard keeps the trace of that voice.') }),
        ...(clue
          ? [
              h('div', { class: 'missed-clue', 'data-missed-clue': clueId }, [
                h('div', { class: 'tag amber', text: res.first ? t('NOUVEL INDICE', 'NEW CLUE') : t('INDICE DÉJÀ OBTENU', 'CLUE ALREADY EARNED') }),
                h('b', { text: clue.title }),
                h('p', { class: 'small', text: clue.text }),
              ]),
            ]
          : []),
      );
      const listBtn = button(t('Retour aux appels manqués', 'Back to missed calls'), 'primary small', () => showList());
      listBtn.setAttribute('data-missed-back', '1');
      const again = button(t('Réécouter', 'Listen again'), 'ghost small', () => showPlayer(call));
      actions.append(listBtn, again);
      announce(`${t('Appel manqué terminé.', 'Missed call finished.')}${clue ? ` ${t('Indice ajouté', 'Clue added')} : ${clue.title}.` : ''}`);
    }

    function renderNode(): void {
      const n = node();
      body.innerHTML = '';
      actions.innerHTML = '';
      if (!n) {
        finish();
        return;
      }
      const lines = h('div', { class: 'missed-player__lines' });
      n.lines.forEach((line) => {
        const who = lineSpeaker(line.who, call.from);
        lines.appendChild(
          h('div', { class: `missed-line${line.who === 'narrateur' ? ' missed-line--narration' : ''}` }, [
            who ? h('span', { class: 'missed-line__who mono small', text: who }) : null,
            h('p', { class: 'missed-line__text', text: line.text }),
          ]),
        );
      });
      body.appendChild(lines);
      const choices = n.choices ?? [];
      if (choices.length) {
        const list = h('div', { class: 'missed-choices', role: 'group', 'aria-label': t('Choix de réponse', 'Response choices') });
        choices.forEach((c, i) => {
          const b = h('button', { class: 'choice', type: 'button', 'data-missed-choice': String(i) }, [
            h('span', { class: 'tag', text: choiceTag(c.tag) || t('répondre', 'answer') }),
            h('span', { class: 'txt', text: c.label }),
            h('span', { class: 'go', text: '→' }),
          ]);
          b.addEventListener('click', () => {
            nodeId = c.next ?? n.next ?? null;
            if (!nodeId) finish();
            else renderNode();
          });
          list.appendChild(b);
        });
        actions.appendChild(list);
        announce(`${t('Choisissez une réponse', 'Choose a response')} — ${choices.length} ${t('choix', 'choices')}`);
        return;
      }
      const nextId = n.end ? null : n.next ?? null;
      const nextBtn = button(nextId ? t('Continuer', 'Continue') : t('Raccrocher', 'Hang up'), 'primary small', () => {
        if (!nextId) finish();
        else {
          nodeId = nextId;
          renderNode();
        }
      });
      nextBtn.setAttribute('data-missed-next', '1');
      const back = button(t('Retour', 'Back'), 'ghost small', () => showList());
      back.setAttribute('data-missed-back', '1');
      actions.append(nextBtn, back);
    }

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        showList();
      }
    };
    document.addEventListener('keydown', onKey);
    cleanupKey = () => document.removeEventListener('keydown', onKey);
    renderNode();
  }

  showList();
  void getLocale();
}
