/**
 * v5.7 — appels sortants en pleine nuit (module chargé à la demande).
 *
 * Ouvre la fenêtre depuis le HUD, applique chaque appel à la partie en cours :
 * le temps passe sur l'horloge de la nuit, l'indice rejoint le carnet, la piste
 * se ferme ou l'événement s'inscrit dans les drapeaux de la sauvegarde active.
 */
import type { GameState } from '../core/types';
import type { OutgoingDef } from '../data/outgoing';
import type { OutgoingCallResult } from '../core/outgoing';
import { clockTick } from '../core/state';
import { getLocale, t } from '../core/i18n';
import { h } from '../core/util';
import { ACHIEVEMENTS } from '../data/live';
import { button } from './common';

export interface OutgoingGameOptions {
  overlayEl: HTMLElement;
  state: GameState;
  completedNights: number[];
  profileClueIds: () => string[];
  /** Après application : HUD, succès, sauvegarde. */
  onApplied: () => void;
  /** Toast de l'application (succès, appel). */
  onToast: (title: string, body: string, kind: 'info' | 'secret' | 'warning') => void;
  /** Annonce lecteur d'écran. */
  onAnnounce: (text: string) => void;
  /** Recalcule la zone cliquable des superpositions. */
  refreshPointer: () => void;
}

export async function openOutgoingInGame(opts: OutgoingGameOptions): Promise<void> {
  const { overlayEl, state } = opts;
  overlayEl.querySelector('.outgoing-layer')?.remove();
  const [{ renderOutgoing }, outgoingMod] = await Promise.all([import('./outgoing'), import('../core/outgoing')]);
  const layer = h('div', { class: 'modal-layer outgoing-layer', 'data-outgoing-in-game': '1' });
  const body = h('div', { class: 'outgoing-modal__body' });
  const close = (): void => {
    layer.remove();
    opts.refreshPointer();
  };
  const modal = h('div', { class: 'modal outgoing-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Appels sortants', 'Outgoing calls') }, [
    h('div', { class: 'outgoing-modal__head' }, [
      h('div', {}, [
        h('h3', { text: t('Appels sortants', 'Outgoing calls') }),
        h('div', { class: 'sub small dim', text: t('Chaque appel coûte du temps sur l’horloge de la nuit.', 'Every call costs time on the night clock.') }),
      ]),
      button(t('Fermer', 'Close'), 'ghost small outgoing-close', close),
    ]),
    body,
  ]);

  const perform = async (def: OutgoingDef): Promise<OutgoingCallResult> => {
    const res = outgoingMod.playOutgoing(def, { night: state.night });
    const en = getLocale() === 'en';
    clockTick(state, def.costMinutes);
    state.flags[`out_called:${def.id}`] = true;
    if (res.first) {
      if (def.clueId && !state.clues.includes(def.clueId)) state.clues.push(def.clueId);
      if (def.flag) state.flags[def.flag] = true;
      state.clues = [...new Set(state.clues)];
    }
    opts.onApplied();
    for (const id of outgoingMod.outgoingAchievements()) {
      const a = ACHIEVEMENTS.find((item) => item.id === id);
      opts.onToast(t('Succès débloqué', 'Achievement unlocked'), a ? (en ? (a.titleEn ?? a.title) : a.title) : id, 'secret');
    }
    const kindText = res.first
      ? def.kind === 'clue'
        ? t('Indice ajouté au carnet.', 'Clue added to the notebook.')
        : def.kind === 'close'
          ? t('Piste fermée dans le carnet.', 'Track closed in the notebook.')
          : t('Événement inattendu consigné.', 'Unexpected event logged.')
      : t('Numéro déjà contacté : seul le temps s’écoule.', 'Number already called: only time passes.');
    const name = en ? def.name.en : def.name.fr;
    opts.onToast(t('Appel sortant', 'Outgoing call'), `${name} — −${def.costMinutes} min · ${kindText}`, 'info');
    opts.onAnnounce(`${t('Appel sortant', 'Outgoing call')} ${name} : −${def.costMinutes} ${t('minutes sur l’horloge', 'minutes on the clock')}. ${kindText}`);
    return res;
  };

  renderOutgoing(body, {
    night: state.night,
    isUnlocked: (def) =>
      outgoingMod.outgoingUnlocked(def, {
        completedNights: opts.completedNights,
        clues: new Set([...state.clues, ...opts.profileClueIds(), ...outgoingMod.loadOutgoingStore().clues]),
      }),
    onCall: perform,
  });

  layer.appendChild(modal);
  layer.addEventListener('click', (e) => {
    if (e.target === layer) close();
  });
  overlayEl.appendChild(layer);
  overlayEl.style.pointerEvents = 'auto';
  window.setTimeout(() => (modal.querySelector('.outgoing-call-btn, .outgoing-close') as HTMLElement | null)?.focus({ preventScroll: true }), 40);
}
