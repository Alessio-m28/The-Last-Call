/**
 * v5.7 — LES APPELS SORTANTS (interface accessible, chargée à la demande).
 *
 * Utilisée dans l'onglet « Sortants » du Dossier Bellgrave et dans la
 * fenêtre « Appels sortants » ouverte depuis la nuit en cours. Tout passe par
 * des boutons natifs (clavier, doigt, lecteur d'écran), avec annonces
 * aria-live et fermeture par Échap.
 */
import '../v5_7_outgoing.css';
import { announce } from '../core/a11y';
import { Audio } from '../core/audio';
import { getLocale, t } from '../core/i18n';
import {
  loadOutgoingStore,
  OUTGOING_ACHIEVEMENT_IDS,
  outgoingUnlocked,
  playOutgoing,
  type OutgoingCallResult,
  type OutgoingStore,
} from '../core/outgoing';
import { h } from '../core/util';
import { OUTGOING_NUMBERS, type OutgoingDef, type OutgoingText } from '../data/outgoing';
import { button } from './common';

export interface OutgoingUiOptions {
  /** Effectue l'appel (journal + effets + horloge côté hôte). Par défaut : journal de profil seul. */
  onCall?: (def: OutgoingDef) => OutgoingCallResult | Promise<OutgoingCallResult>;
  /** Disponibilité d'un numéro ; par défaut : nuits terminées / indices du Dossier. */
  isUnlocked?: (def: OutgoingDef) => boolean;
  /** Succès débloqués (toast côté hôte). */
  onAchievement?: (id: string) => void;
  /** Appelé quand la console d'appel se ferme (pour rafraîchir le parent). */
  onClosed?: () => void;
  /** Nuit en cours (0 = hors nuit, depuis le menu). */
  night?: number;
}

const WHO: Record<string, [string, string]> = {
  vous: ['VOUS', 'YOU'],
  voix: ['VOIX', 'VOICE'],
};

function pick(value: OutgoingText): string {
  return getLocale() === 'en' ? value.en : value.fr;
}

function kindLabel(def: OutgoingDef): string {
  if (def.kind === 'clue') return t('INDICE', 'CLUE');
  if (def.kind === 'close') return t('PISTE FERMÉE', 'TRACK CLOSED');
  return t('ÉVÉNEMENT', 'EVENT');
}

function unlockReason(def: OutgoingDef): string {
  const req = def.requires;
  if (req.night && req.clue) {
    return t(`Terminez la nuit ${req.night} et trouvez l’indice lié`, `Finish Night ${req.night} and find the linked clue`);
  }
  if (req.night) return t(`Terminez la nuit ${req.night} pour débloquer ce numéro`, `Finish Night ${req.night} to unlock this number`);
  return t('Trouvez l’indice lié dans le Dossier pour débloquer ce numéro', 'Find the linked clue in the Dossier to unlock this number');
}

function timeLabel(at: number): string {
  try {
    return new Date(at).toLocaleTimeString(getLocale() === 'en' ? 'en-GB' : 'fr-FR', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '--:--';
  }
}

function defaultUnlocked(def: OutgoingDef): boolean {
  try {
    const raw = localStorage.getItem('tlc.career.v1');
    const career = raw ? (JSON.parse(raw) as { nightsCompleted?: unknown; uniqueClues?: unknown }) : {};
    const rawCodex = localStorage.getItem('tlc.codex.v1');
    const codex = rawCodex ? (JSON.parse(rawCodex) as { clues?: unknown }) : {};
    const nights = Array.isArray(career.nightsCompleted) ? career.nightsCompleted.filter((n): n is number => typeof n === 'number') : [];
    const clues = new Set<string>([
      ...(Array.isArray(career.uniqueClues) ? career.uniqueClues.filter((x): x is string => typeof x === 'string') : []),
      ...(Array.isArray(codex.clues) ? codex.clues.filter((x): x is string => typeof x === 'string') : []),
      ...loadOutgoingStore().clues,
    ]);
    return outgoingUnlocked(def, { completedNights: nights, clues });
  } catch {
    return false;
  }
}

export function renderOutgoing(host: HTMLElement, opts: OutgoingUiOptions = {}): { refresh: () => void; destroy: () => void } {
  let store: OutgoingStore = loadOutgoingStore();
  let activeConsole: HTMLElement | null = null;
  let consoleKey: ((e: KeyboardEvent) => void) | null = null;
  const isUnlocked = opts.isUnlocked ?? defaultUnlocked;

  const root = h('div', { class: 'outgoing-ui', 'data-outgoing': '1' });
  host.appendChild(root);

  const closeConsole = (focusBack?: HTMLElement | null): void => {
    if (consoleKey) {
      document.removeEventListener('keydown', consoleKey, true);
      consoleKey = null;
    }
    activeConsole?.remove();
    activeConsole = null;
    const callId = focusBack?.getAttribute('data-outgoing-call') ?? null;
    render();
    if (focusBack) {
      const fresh = callId ? root.querySelector<HTMLElement>(`[data-outgoing-call="${callId}"]`) : null;
      (fresh ?? root.querySelector<HTMLElement>('.outgoing-call-btn'))?.focus({ preventScroll: true });
      if (fresh) fresh.scrollIntoView({ block: 'nearest' });
    }
    opts.onClosed?.();
  };

  const destroy = (): void => {
    if (consoleKey) document.removeEventListener('keydown', consoleKey, true);
    consoleKey = null;
    root.remove();
  };

  const openConsole = (def: OutgoingDef, res: OutgoingCallResult, trigger: HTMLElement | null): void => {
    if (activeConsole) closeConsole();
    Audio.sfx('pickup');
    const name = pick(def.name);
    let lineIndex = 0;
    const total = def.lines.length;
    const log = h('div', { class: 'outgoing-console__log', role: 'log', 'aria-live': 'polite', 'aria-label': t('Conversation téléphonique', 'Phone conversation') });
    const outcomeEl = h('div', { class: 'outgoing-console__outcome', 'data-outgoing-outcome': def.kind, 'data-outgoing-first': res.first ? '1' : '0' });
    const nextBtn = button(t('Suite ▸', 'Next ▸'), 'primary small outgoing-next', () => reveal());
    nextBtn.dataset.outgoingNext = '1';
    const hangupBtn = button(t('Raccrocher', 'Hang up'), 'ghost small outgoing-hangup', () => closeConsole(trigger));
    hangupBtn.dataset.outgoingHangup = '1';

    const appendLine = (): void => {
      const line = def.lines[lineIndex];
      if (!line) return;
      const who = WHO[line.who];
      log.appendChild(
        h('div', { class: `outgoing-line${lineIndex === total - 1 ? ' is-current' : ''}`, 'data-who': line.who }, [
          h('span', { class: 'outgoing-who mono', text: line.who === 'vous' ? t(who[0], who[1]) : name.toUpperCase() }),
          h('p', { class: 'outgoing-text', text: pick(line.text) }),
        ]),
      );
      announce(`${line.who === 'vous' ? t('Vous', 'You') : name} : ${pick(line.text)}`);
    };

    const renderOutcome = (): void => {
      outcomeEl.innerHTML = '';
      outcomeEl.append(
        h('span', { class: `tag${def.kind === 'clue' ? ' amber' : def.kind === 'event' ? ' teal' : ''}`, text: res.first ? kindLabel(def) : t('DÉJÀ CONTACTÉ', 'ALREADY CALLED') }),
        h('b', { class: 'outgoing-console__outcome-title', text: res.first ? pick(def.outcome) : t('La ligne ne donne plus rien de neuf.', 'The line gives nothing new anymore.') }),
        h('p', {
          class: 'small dim',
          text: t(
            `Temps écoulé sur l’horloge de la nuit : ${def.costMinutes} min.`,
            `Time spent on the night clock: ${def.costMinutes} min.`,
          ),
        }),
      );
      if (res.first && def.clueId) {
        outcomeEl.dataset.outgoingClue = def.clueId;
      }
    };

    const reveal = (): void => {
      if (lineIndex < total) {
        appendLine();
        lineIndex += 1;
      }
      if (lineIndex >= total) {
        nextBtn.classList.add('hidden');
        if (!outcomeEl.childElementCount) {
          renderOutcome();
          announce(pick(def.outcome));
        }
        hangupBtn.focus({ preventScroll: true });
      } else {
        nextBtn.textContent = lineIndex === total - 1 ? t('Dernière ligne ▸', 'Last line ▸') : t('Suite ▸', 'Next ▸');
      }
    };

    const consoleEl = h('section', {
      class: 'outgoing-console',
      role: 'dialog',
      'aria-modal': 'false',
      'aria-label': `${t('Appel sortant', 'Outgoing call')} — ${name}, ${def.number}`,
      'data-outgoing-console': def.id,
      tabindex: '-1',
    }, [
      h('div', { class: 'outgoing-console__head' }, [
        h('div', {}, [
          h('div', { class: 'outgoing-console__dial mono', text: t('NUMÉRO COMPOSÉ', 'NUMBER DIALLED') }),
          h('div', { class: 'outgoing-console__number mono', text: def.number }),
          h('h3', { text: name }),
          h('div', { class: 'small dim', text: pick(def.role) }),
        ]),
        h('span', { class: 'outgoing-console__timer mono', text: `−${def.costMinutes} MIN` }),
      ]),
      log,
      h('div', { class: 'outgoing-console__foot' }, [nextBtn, hangupBtn]),
      outcomeEl,
    ]);

    consoleKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeConsole(trigger);
      }
    };
    document.addEventListener('keydown', consoleKey, true);
    activeConsole = consoleEl;
    root.appendChild(consoleEl);
    nextBtn.textContent = total <= 1 ? t('Dernière ligne ▸', 'Last line ▸') : t('Suite ▸', 'Next ▸');
    nextBtn.addEventListener('click', reveal, { once: false });
    reveal();
    window.setTimeout(() => consoleEl.focus({ preventScroll: true }), 0);
  };

  const performCall = async (def: OutgoingDef, trigger: HTMLElement | null): Promise<void> => {
    if (activeConsole) return;
    trigger?.classList.add('is-calling');
    let res: OutgoingCallResult;
    try {
      if (opts.onCall) res = await opts.onCall(def);
      else {
        res = playOutgoing(def, { night: opts.night ?? 0 });
        for (const id of OUTGOING_ACHIEVEMENT_IDS) {
          void id;
        }
      }
    } catch {
      trigger?.classList.remove('is-calling');
      announce(t('L’appel n’a pas abouti.', 'The call did not go through.'));
      return;
    }
    trigger?.classList.remove('is-calling');
    store = res.store ?? loadOutgoingStore();
    openConsole(def, res, trigger);
  };

  const render = (): void => {
    root.innerHTML = '';
    store = loadOutgoingStore();
    const called = new Set(store.called);
    const unlockedCount = OUTGOING_NUMBERS.filter((d) => isUnlocked(d)).length;
    root.append(
      h('div', { class: 'outgoing-head' }, [
        h('div', { class: 'outgoing-stats', role: 'status', 'aria-live': 'polite' }, [
          h('span', { class: 'board-chip', 'data-outgoing-count': '1' }, [
            h('small', { text: t('Composables', 'Dialable') }),
            h('b', { text: `${unlockedCount} / ${OUTGOING_NUMBERS.length}` }),
          ]),
          h('span', { class: 'board-chip', 'data-outgoing-called': '1' }, [
            h('small', { text: t('Contactés', 'Called') }),
            h('b', { text: `${store.called.length} / ${OUTGOING_NUMBERS.length}` }),
          ]),
          h('span', { class: 'board-chip', 'data-outgoing-journal-count': '1' }, [
            h('small', { text: t('Journal', 'Log') }),
            h('b', { text: String(store.journal.length) }),
          ]),
        ]),
        h('p', {
          class: 'small dim',
          text: t(
            'Six numéros à composer depuis le poste. Chaque appel coûte du temps sur l’horloge de la nuit. Un premier appel peut donner un indice, fermer une piste ou déclencher un événement inattendu. Utilisable au clavier, au doigt et au lecteur d’écran.',
            'Six numbers to dial from the desk. Every call costs time on the night clock. A first call can give a clue, close a track or trigger an unexpected event. Works with keyboard, touch and screen reader.',
          ),
        }),
      ]),
    );

    const grid = h('div', { class: 'outgoing-grid', role: 'list' });
    OUTGOING_NUMBERS.forEach((def) => {
      const unlocked = isUnlocked(def);
      const hasCalled = called.has(def.id);
      const card = h('article', {
        class: `outgoing-card${unlocked ? '' : ' is-locked'}${hasCalled ? ' is-called' : ''}`,
        role: 'listitem',
        'data-outgoing-card': def.id,
        'data-outgoing-unlocked': unlocked ? '1' : '0',
        'data-outgoing-called': hasCalled ? '1' : '0',
      }, [
        h('div', { class: 'outgoing-card__head' }, [
          h('span', { class: `tag${def.kind === 'clue' ? ' amber' : def.kind === 'event' ? ' teal' : ''}`, text: unlocked ? kindLabel(def) : t('VERROUILLÉ', 'LOCKED') }),
          hasCalled ? h('span', { class: 'tag amber', text: t('CONTACTÉ', 'CALLED') }) : null,
        ]),
        h('div', { class: 'outgoing-card__number mono', text: def.number }),
        h('h3', { class: 'outgoing-card__name', text: pick(def.name) }),
        h('div', { class: 'outgoing-card__role', text: pick(def.role) }),
        h('div', { class: 'outgoing-card__meta mono' }, [
          h('span', { text: `−${def.costMinutes} MIN` }),
          h('span', { text: hasCalled ? t('Déjà appelé', 'Already called') : t('Jamais appelé', 'Never called') }),
        ]),
        h('p', {
          class: 'outgoing-card__hint small dim',
          text: unlocked ? pick(def.outcome) : unlockReason(def),
        }),
      ]);
      const btn = button(
        unlocked ? (hasCalled ? t('Rappeler', 'Call again') : t('Appeler', 'Call')) : t('Verrouillé', 'Locked'),
        `small${unlocked && !hasCalled ? ' primary' : ''} outgoing-call-btn`,
        () => {
          if (!unlocked) return;
          void performCall(def, btn);
        },
        { disabled: !unlocked },
      );
      btn.setAttribute('data-outgoing-call', def.id);
      btn.setAttribute('aria-label', unlocked ? `${t('Appeler', 'Call')} ${pick(def.name)} — ${def.number}, ${def.costMinutes} ${t('minutes', 'minutes')}` : `${pick(def.name)} — ${unlockReason(def)}`);
      card.appendChild(h('div', { class: 'outgoing-card__actions' }, [btn]));
      grid.appendChild(card);
    });
    root.appendChild(grid);

    const journal = h('section', { class: 'outgoing-journal', 'data-outgoing-journal': '1', 'aria-label': t('Journal des appels sortants', 'Outgoing call log') }, [
      h('div', { class: 'outgoing-journal__head mono' }, [
        h('span', { text: t('JOURNAL DES APPELS SORTANTS', 'OUTGOING CALL LOG') }),
        h('span', { text: `${store.journal.length} ${t('entrée(s)', 'entry/entries')}` }),
      ]),
    ]);
    if (!store.journal.length) {
      journal.appendChild(
        h('p', { class: 'outgoing-journal__empty small dim', text: t('Aucun appel sortant pour l’instant. Composez un numéro débloqué pour ouvrir le journal.', 'No outgoing call yet. Dial an unlocked number to open the log.') }),
      );
    } else {
      const list = h('ol', { class: 'outgoing-journal__list' });
      store.journal.forEach((entry, i) => {
        const def = OUTGOING_NUMBERS.find((o) => o.id === entry.id);
        if (!def) return;
        const nightTxt = entry.night > 0 ? t(`Nuit ${entry.night}`, `Night ${entry.night}`) : t('Hors nuit', 'Between nights');
        list.appendChild(
          h('li', { class: 'outgoing-journal__item', 'data-outgoing-journal-entry': `${entry.id}-${i}` }, [
            h('span', { class: 'outgoing-journal__time mono', text: timeLabel(entry.at) }),
            h('div', { class: 'outgoing-journal__main' }, [
              h('b', { text: `${pick(def.name)} — ${def.number}` }),
              h('span', { class: 'small dim', text: `${nightTxt} · −${entry.minutes} min · ${entry.first ? t('premier appel', 'first call') : t('rappel', 'call again')}` }),
            ]),
            h('span', { class: `tag${entry.first ? ' amber' : ''}`, text: entry.first ? kindLabel(def) : t('RAPPEL', 'AGAIN') }),
          ]),
        );
      });
      journal.appendChild(list);
    }
    root.appendChild(journal);
    announce(`${t('Appels sortants', 'Outgoing calls')} : ${unlockedCount} / ${OUTGOING_NUMBERS.length} ${t('composables', 'dialable')}, ${store.journal.length} ${t('entrées au journal', 'log entries')}.`);
  };

  render();
  const onRefresh = (): void => render();
  document.addEventListener('tlc:outgoing', onRefresh);
  return {
    refresh: () => render(),
    destroy: () => {
      document.removeEventListener('tlc:outgoing', onRefresh);
      destroy();
    },
  };
}
