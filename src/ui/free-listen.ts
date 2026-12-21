/**
 * v6.2 — MODE « ÉCOUTE LIBRE » (interface chargée à la demande).
 *
 * Rejouer n'importe quel appel des 12 nuits depuis le Dossier : liste par nuit
 * avec progression, lecteur avec transcription, voix et sons d'appel, nappe de
 * la nuit, hors ligne (tout est précaché par le service worker).
 */
import '../v6_2_free.css';
import '../v6_3_sl.css';
import { announce, bindScreenBack } from '../core/a11y';
import { Audio } from '../core/audio';
import { audioV62AchievementIds, loadAudioV62Store } from '../core/audio-v62-store';
import {
  freeListenAchievementIds,
  loadFreeListenStore,
  recordFreeListenCall,
  type FreeListenStore,
} from '../core/free-listen';
import { getLocale, t, translateText } from '../core/i18n';
import { h } from '../core/util';
import {
  SECOND_LISTEN_LAYERS_TOTAL,
  loadSecondListenStore,
  recordSecondListenListen,
  secondListenAchievementIds,
  secondListenClueCount,
  secondListenRevealed,
} from '../core/second-listen';
import { SECOND_LAYER_KIND_LABELS, secondLayerFor } from '../data/second-listen';
import { CALLS, CLUES, ensureAllCalls } from '../data/live';
import { NIGHT0_CALLS } from '../data/night0';
import { NIGHT8_CALLS } from '../data/night8';
import { NIGHT9_CALLS } from '../data/night9';
import { NIGHT10_CALLS } from '../data/night10';
import { NIGHT11_CALLS } from '../data/night11';
import { button } from './common';

export interface FreeListenUiOptions {
  onBack: () => void;
  onAchievement?: (id: string) => void;
  initialCallId?: string;
}

interface TextPair {
  fr: string;
  en: string;
}

interface AnyLine {
  who: string;
  text: string | TextPair;
}

interface AnyNode {
  lines: AnyLine[];
}

interface AnyCall {
  id: string;
  night?: number;
  label?: string | TextPair;
  from: string | TextPair;
  number?: string;
  nodes: AnyNode[];
}

export interface FreeListenLine {
  who: string;
  text: string;
}

export interface FreeListenCall {
  id: string;
  night: number;
  title: string;
  from: string;
  number: string;
  lines: FreeListenLine[];
}

const NIGHT_NAMES: Array<[string, string]> = [
  ['Le premier appel', 'The first call'],
  ['Le premier appel', 'The first call'],
  ['La voix dans le mur', 'The voice in the wall'],
  ['Les bandes de 2011', 'The 2011 tapes'],
  ['Toutes les lignes', 'All lines'],
  ['Ne pas raccrocher', 'Do not hang up'],
  ['Le dernier appel', 'The last call'],
  ['La nuit blanche', 'The white night'],
  ['Le dernier opérateur', 'The last operator'],
  ['Le fil', 'The thread'],
  ['L’émetteur', 'The transmitter'],
  ['La dernière nuit', 'The final night'],
];

function nightLabel(night: number, long = false): string {
  const en = getLocale() === 'en';
  if (night === 0) return long ? (en ? 'Prologue — Night 0' : 'Prologue — Nuit 0') : en ? 'NIGHT 0' : 'NUIT 0';
  const name = NIGHT_NAMES[night] ?? [`Nuit ${night}`, `Night ${night}`];
  if (!long) return `${en ? 'NIGHT' : 'NUIT'} ${night}`;
  return `${en ? 'Night' : 'Nuit'} ${night} — ${en ? name[1] : name[0]}`;
}

function pickText(value: string | TextPair | undefined): string {
  if (!value) return '';
  if (typeof value === 'string') return getLocale() === 'en' ? translateText(value) : value;
  return getLocale() === 'en' ? value.en || value.fr : value.fr;
}

function whoLabel(who: string, caller: string): string {
  if (!who) return '';
  if (who === 'vous') return t('VOUS', 'YOU');
  if (who === 'appelant') return caller.toUpperCase();
  const map: Record<string, [string, string]> = {
    voix: ['VOIX', 'VOICE'],
    standard: ['STANDARD', 'SWITCHBOARD'],
    enfant: ['L’ENFANT', 'THE CHILD'],
    narrateur: ['', ''],
    systeme: ['SYSTÈME', 'SYSTEM'],
    inconnu: ['INCONNU', 'UNKNOWN'],
  };
  const row = map[who];
  return row ? t(row[0], row[1]) : who.toUpperCase();
}

/** Catalogue des 12 nuits : tous les appels de l'histoire, triés par nuit. */
export async function buildFreeListenCatalog(): Promise<FreeListenCall[]> {
  await ensureAllCalls();
  const byId = new Map<string, AnyCall>();
  const add = (list: AnyCall[], fallbackNight?: number): void => {
    for (const c of list) {
      if (!c || !c.id || byId.has(c.id)) continue;
      const night = typeof c.night === 'number' && Number.isFinite(c.night) ? Math.max(0, Math.min(11, Math.round(c.night))) : fallbackNight ?? 1;
      byId.set(c.id, { ...c, night });
    }
  };
  add(Object.values(CALLS) as unknown as AnyCall[]);
  add(NIGHT0_CALLS as unknown as AnyCall[], 0);
  add(NIGHT8_CALLS as unknown as AnyCall[], 8);
  add(NIGHT9_CALLS as unknown as AnyCall[], 9);
  add(NIGHT10_CALLS as unknown as AnyCall[], 10);
  add(NIGHT11_CALLS as unknown as AnyCall[], 11);
  const out: FreeListenCall[] = [];
  for (const c of byId.values()) {
    const from = pickText(c.from);
    const lines: FreeListenLine[] = [];
    for (const node of c.nodes ?? []) {
      for (const line of node.lines ?? []) lines.push({ who: line.who || '', text: pickText(line.text) });
    }
    out.push({
      id: c.id,
      night: c.night ?? 1,
      title: pickText(c.label) || from || c.id,
      from,
      number: c.number ?? '',
      lines,
    });
  }
  out.sort((a, b) => a.night - b.night || a.id.localeCompare(b.id));
  return out;
}

function delayFor(text: string): number {
  return Math.max(1800, Math.min(5200, 950 + text.length * 42));
}

export async function renderFreeListen(host: HTMLElement, opts: FreeListenUiOptions): Promise<void> {
  const catalog = await buildFreeListenCatalog();
  const byNight = new Map<number, FreeListenCall[]>();
  for (let n = 0; n <= 11; n++) byNight.set(n, []);
  for (const call of catalog) byNight.get(call.night)?.push(call);
  let store: FreeListenStore = loadFreeListenStore();
  let slStore = loadSecondListenStore();
  let filter: 'all' | number = 'all';
  let playerKey: ((e: KeyboardEvent) => void) | null = null;
  let playerStop: (() => void) | null = null;
  let activeCallId: string | null = null;

  const unlockAll = (): void => {
    slStore = loadSecondListenStore();
    const ids = [...freeListenAchievementIds(store), ...audioV62AchievementIds(loadAudioV62Store()), ...secondListenAchievementIds(slStore)];
    for (const id of ids) opts.onAchievement?.(id);
  };

  const restoreMenuAudio = (): void => {
    Audio.stopAll();
    Audio.setNight(1);
    Audio.music('menu');
    Audio.ambience_('lobby');
    Audio.setRain(true);
  };

  const cleanupPlayer = (hangup: boolean): void => {
    const hadPlayer = activeCallId !== null || playerStop !== null;
    if (playerStop) {
      const stop = playerStop;
      playerStop = null;
      stop();
    }
    if (playerKey) {
      document.removeEventListener('keydown', playerKey, true);
      playerKey = null;
    }
    if (hangup && hadPlayer) Audio.sfx('hangup_call');
    activeCallId = null;
    if (hadPlayer) restoreMenuAudio();
  };

  const root = h('div', {
    class: 'screen freelisten-screen',
    'data-freelisten-screen': '1',
    'data-freelisten-next': '1',
    'aria-label': t('Écoute libre — tous les appels des 12 nuits', 'Free listen — every call of the 12 nights'),
  });
  host.innerHTML = '';
  host.appendChild(root);
  root.appendChild(
    h('div', { class: 'topbar' }, [
      h('div', { class: 'topbar__brand' }, [
        h('span', { class: 'topbar__title', text: t('ÉCOUTE LIBRE', 'FREE LISTEN') }),
        h('span', { class: 'topbar__sub', text: 'THE LAST CALL' }),
      ]),
      button(t('Retour', 'Back'), 'ghost small fl-back', () => leave()),
    ]),
  );
  const page = h('div', { class: 'page freelisten-page' });
  root.appendChild(page);

  const overall = h('div', { class: 'fl-overall', 'data-fl-overall': '1' });
  const tabs = h('div', {
    class: 'fl-nights',
    role: 'tablist',
    'aria-label': t('Filtrer par nuit', 'Filter by night'),
    'data-fl-nights': '1',
  });
  const grid = h('div', { class: 'fl-grid', role: 'list' });

  const paintHead = (): void => {
    const done = Math.min(store.played.length, catalog.length);
    overall.innerHTML = '';
    overall.append(
      h('div', { class: 'fl-overall__row' }, [
        h('strong', { text: `${done} / ${catalog.length}` }),
        h('span', { class: 'small dim', text: t('appels écoutés en écoute libre', 'calls listened to in free listen') }),
      ]),
      h('div', { class: 'fl-bar', 'aria-hidden': 'true' }, [h('i', { style: `width:${catalog.length ? Math.round((done / catalog.length) * 100) : 0}%` })]),
      h('div', { class: 'fl-overall__sl mono', 'data-sl-overall': '1', text: `${t('Deuxième écoute', 'Second listen')} : ${slStore.revealed.length} / ${SECOND_LISTEN_LAYERS_TOTAL} ${t('couches révélées', 'layers revealed')} · ${secondListenClueCount(slStore)} / 3 ${t('indices cachés', 'hidden clues')}` }),
    );
  };

  const paintTabs = (): void => {
    tabs.innerHTML = '';
    const entries: Array<{ key: 'all' | number; label: string; done: number; total: number }> = [
      { key: 'all', label: t('Toutes', 'All'), done: Math.min(store.played.length, catalog.length), total: catalog.length },
    ];
    for (let n = 0; n <= 11; n++) {
      const list = byNight.get(n) ?? [];
      if (!list.length) continue;
      entries.push({ key: n, label: n === 0 ? t('Nuit 0', 'Night 0') : `${t('Nuit', 'Night')} ${n}`, done: Math.min(store.nights[String(n)]?.done.length ?? 0, list.length), total: list.length });
    }
    for (const e of entries) {
      const on = filter === e.key;
      const b = h('button', {
        class: `fl-night${on ? ' on' : ''}${e.key === 'all' ? ' fl-night--all' : ''}`,
        type: 'button',
        role: 'tab',
        'aria-selected': on ? 'true' : 'false',
        'data-fl-night': String(e.key),
        'data-fl-progress': `${e.done}/${e.total}`,
      }, [
        h('span', { class: 'fl-night__name', text: e.label }),
        h('span', { class: 'fl-night__count mono', text: `${e.done}/${e.total}` }),
        h('span', { class: 'fl-night__bar', 'aria-hidden': 'true' }, [h('i', { style: `width:${e.total ? Math.round((e.done / e.total) * 100) : 0}%` })]),
      ]);
      b.addEventListener('click', () => {
        filter = e.key;
        Audio.sfx('click');
        paintTabs();
        paintGrid();
      });
      tabs.appendChild(b);
    }
  };

  const paintGrid = (): void => {
    grid.innerHTML = '';
    const nights = filter === 'all' ? [...byNight.keys()] : [filter];
    for (const n of nights) {
      const list = byNight.get(n) ?? [];
      if (!list.length) continue;
      const doneCount = Math.min(store.nights[String(n)]?.done.length ?? 0, list.length);
      grid.appendChild(
        h('div', { class: 'fl-group', 'data-fl-group': String(n) }, [
          h('h3', { class: 'fl-group__head mono', text: `${nightLabel(n, true)} · ${doneCount}/${list.length} ${t('écoutés', 'listened')}` }),
          ...list.map((call) => {
            const heard = store.played.includes(call.id);
            const slRevealed = secondListenRevealed(slStore, call.id);
            const openBtn = button(t('Écouter', 'Listen'), 'small primary fl-open', () => openPlayer(call, openBtn));
            openBtn.dataset.flOpen = call.id;
            openBtn.setAttribute('aria-label', `${t('Écouter', 'Listen')} ${call.title} — ${call.lines.length} ${t('lignes', 'lines')}${slRevealed ? ` — ${t('couche révélée', 'layer revealed')}` : ''}`);
            return h('article', {
              class: `fl-card${heard ? ' is-done' : ''}${slRevealed ? ' is-sl-revealed' : ''}`,
              role: 'listitem',
              'data-fl-call': call.id,
              'data-fl-night': String(call.night),
              'data-fl-done': heard ? '1' : '0',
              'data-sl-revealed': slRevealed ? '1' : '0',
            }, [
              h('div', { class: 'fl-card__head' }, [
                h('span', { class: 'tag amber mono', text: nightLabel(call.night) }),
                heard ? h('span', { class: 'tag fl-done-tag', text: t('ÉCOUTÉ', 'LISTENED') }) : null,
                h('span', { class: 'tag fl-card__sl mono', 'data-sl-card': call.id, text: slRevealed ? t('2e ÉCOUTE ✓', '2nd LISTEN ✓') : t('2e ÉCOUTE', '2nd LISTEN') }),
                h('span', { class: 'mono small dim', text: `${call.lines.length} ${t('lignes', 'lines')}` }),
              ]),
              h('h4', { class: 'fl-card__title', text: call.title }),
              h('div', { class: 'fl-card__from small dim', text: `${call.from}${call.number ? ` · ${call.number}` : ''}` }),
              h('div', { class: 'fl-card__actions' }, [openBtn]),
            ]);
          }),
        ]),
      );
    }
  };

  const openPlayer = (call: FreeListenCall, trigger: HTMLElement | null): void => {
    cleanupPlayer(true);
    const nightTotal = (byNight.get(call.night) ?? []).length;
    const layer = secondLayerFor(call.id);
    const slResult = recordSecondListenListen(call.id, call.night, nightTotal, layer?.clueId);
    slStore = slResult.store;
    const revealed = secondListenRevealed(slStore, call.id);
    store = recordFreeListenCall(call.id, call.night, nightTotal, catalog.length);
    activeCallId = call.id;
    filter = filter === 'all' || filter === call.night ? filter : call.night;
    paintHead();
    paintTabs();
    paintGrid();

    // Nappe de la nuit + combiné décroché.
    Audio.setNight(Math.max(1, call.night));
    Audio.ambience_('night');
    Audio.sfx('pickup_call');
    unlockAll();

    let idx = 0;
    let playing = false;
    let timer = 0;
    const log = h('div', {
      class: 'fl-subs',
      role: 'log',
      'aria-live': 'polite',
      'aria-label': t('Transcription de l’appel', 'Call transcript'),
    });
    const counter = h('span', { class: 'mono small fl-count', 'data-fl-count': '1', text: `01 / ${String(call.lines.length).padStart(2, '0')}` });
    const progress = h('span', { class: 'small dim fl-player__progress', 'data-fl-player-progress': '1' });
    const playBtn = button(t('Lire ▶', 'Play ▶'), 'primary fl-play', () => togglePlay());
    const prevBtn = button(t('◂ Précédent', '◂ Previous'), 'small fl-prev', () => go(idx - 1));
    const nextBtn = button(t('Suivant ▸', 'Next ▸'), 'small fl-next', () => go(idx + 1));
    const lineEls: HTMLElement[] = [];

    const paintProgress = (): void => {
      const n = store.nights[String(call.night)];
      const done = Math.min(n?.done.length ?? 0, nightTotal);
      progress.textContent = `${t('Progression', 'Progress')} ${nightLabel(call.night)} : ${done} / ${nightTotal}`;
    };

    const paint = (): void => {
      lineEls.forEach((el, i) => {
        el.classList.toggle('is-current', i === idx);
        el.classList.toggle('is-past', i < idx);
      });
      counter.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(call.lines.length).padStart(2, '0')}`;
      lineEls[idx]?.scrollIntoView({ block: 'nearest' });
      const line = call.lines[idx];
      if (line) announce(`${whoLabel(line.who, call.from) ? whoLabel(line.who, call.from) + ' : ' : ''}${line.text}`);
      paintProgress();
    };

    const speakLine = (withFx: boolean): void => {
      const line = call.lines[idx];
      if (!line) return;
      Audio.blip(line.who || 'narrateur');
      if (!withFx) return;
      if (idx % 3 === 1) Audio.sfx('crackle');
      else if (idx % 3 === 2) Audio.sfx('breath_call');
      if (idx > 0 && idx % 4 === 0) Audio.sfx('linehiss');
    };

    const stopPlayback = (emitHiss: boolean): void => {
      playing = false;
      if (timer) window.clearTimeout(timer);
      timer = 0;
      playBtn.textContent = t('Lire ▶', 'Play ▶');
      playBtn.setAttribute('aria-pressed', 'false');
      playBtn.classList.remove('is-playing');
      if (emitHiss) Audio.sfx('linehiss');
    };

    const tick = (): void => {
      if (!playing) return;
      if (idx + 1 >= call.lines.length) {
        stopPlayback(false);
        return;
      }
      idx += 1;
      paint();
      speakLine(true);
      timer = window.setTimeout(tick, delayFor(call.lines[idx]?.text ?? ''));
    };

    const togglePlay = (): void => {
      if (playing) {
        stopPlayback(true);
        unlockAll();
        return;
      }
      playing = true;
      playBtn.textContent = t('Pause ❚❚', 'Pause ❚❚');
      playBtn.setAttribute('aria-pressed', 'true');
      playBtn.classList.add('is-playing');
      Audio.sfx('dialtone');
      speakLine(false);
      timer = window.setTimeout(tick, delayFor(call.lines[idx]?.text ?? ''));
    };

    const go = (next: number): void => {
      idx = Math.max(0, Math.min(call.lines.length - 1, next));
      paint();
      Audio.blip(call.lines[idx]?.who || 'narrateur');
    };

    call.lines.forEach((line, i) => {
      const who = whoLabel(line.who, call.from);
      const el = h('div', { class: `fl-sub${i === idx ? ' is-current' : ''}`, 'data-fl-line': String(i) }, [
        who ? h('span', { class: 'fl-sub__who mono', text: who }) : null,
        h('p', { class: 'fl-sub__text', text: line.text }),
      ]);
      lineEls.push(el);
      log.appendChild(el);
    });

    const loc = getLocale();
    const layerText = layer ? (loc === 'en' ? layer.en : layer.fr) : '';
    const layerKind = layer ? (() => { const k = SECOND_LAYER_KIND_LABELS[layer.kind]; return t(k.fr, k.en); })() : '';
    const clueDef = layer?.clueId ? CLUES[layer.clueId] : undefined;
    const layerBox = h('div', {
      class: `sl-layer${revealed ? ' is-revealed' : ''}`,
      'data-sl-layer': call.id,
      'data-sl-reveal': revealed ? '1' : '0',
      'data-sl-listen': String(slResult.listenCount),
      role: 'region',
      'aria-label': revealed ? t('Deuxième écoute — couche révélée', 'Second listen — layer revealed') : t('Deuxième écoute — couche cachée', 'Second listen — hidden layer'),
    }, [
      h('div', { class: 'sl-layer__eyebrow mono' }, [
        h('span', { text: revealed ? t('DEUXIÈME ÉCOUTE · COUCHE RÉVÉLÉE', 'SECOND LISTEN · LAYER REVEALED') : t('COUCHE CACHÉE', 'HIDDEN LAYER') }),
        layerKind ? h('span', { class: 'tag amber', text: layerKind }) : null,
        h('span', { class: 'mono small dim', text: `${t('ÉCOUTE', 'LISTEN')} ${Math.min(slResult.listenCount, 2)} / 2` }),
      ]),
      revealed
        ? h('p', { class: 'sl-layer__text', 'data-sl-text': call.id, text: layerText })
        : h('p', { class: 'sl-layer__hint', text: t('Réécoutez cet appel une deuxième fois pour révéler ce que la ligne retient.', 'Replay this call a second time to reveal what the line holds back.') }),
      revealed && clueDef && layer?.clueId
        ? h('div', { class: 'sl-layer__clue', 'data-sl-clue': layer.clueId }, [
            h('b', { text: `${t('Indice caché', 'Hidden clue')} — ${translateText(clueDef.title)}` }),
            h('p', { text: translateText(clueDef.text) }),
            h('small', {
              'data-sl-clue-new': slResult.newClues.includes(layer.clueId) ? '1' : '0',
              text: slResult.newClues.includes(layer.clueId)
                ? t('Nouvel indice ajouté au Dossier — utilisable dans le plateau d’enquête.', 'New clue added to the Dossier — usable on the investigation board.')
                : t('Indice caché du Dossier — utilisable dans le plateau d’enquête.', 'Hidden Dossier clue — usable on the investigation board.'),
            }),
          ])
        : null,
    ]);
    const closeBtn = button(t('Fermer ✕', 'Close ✕'), 'ghost small fl-close', () => closePlayer(trigger));
    const player = h('section', {
      class: 'fl-player',
      role: 'dialog',
      'aria-modal': 'false',
      'aria-label': `${t('Écoute libre', 'Free listen')} — ${call.title}`,
      'aria-keyshortcuts': 'Space ArrowLeft ArrowRight Home End Escape',
      'data-fl-player': call.id,
      'data-fl-player-night': String(call.night),
      'data-sl-listen': String(slResult.listenCount),
      'data-sl-reveal': revealed ? '1' : '0',
      tabindex: '-1',
    }, [
      h('div', { class: 'fl-player__head' }, [
        h('div', {}, [
          h('div', { class: 'fl-player__eyebrow mono', text: `${nightLabel(call.night, true)} · ${call.from}${call.number ? ` · ${call.number}` : ''}` }),
          h('h3', { text: call.title }),
        ]),
        closeBtn,
      ]),
      h('div', { class: 'fl-player__meta' }, [progress]),
      layerBox,
      h('div', { class: 'fl-player__controls', 'data-arrow-nav': '1' }, [prevBtn, playBtn, nextBtn, counter]),
      log,
      h('div', { class: 'fl-player__foot' }, [
        h('span', { class: 'small dim', text: t('Transcription, voix et sons d’appel · couche cachée à la 2e écoute · disponible hors ligne.', 'Transcript, voices and call sounds · hidden layer on 2nd listen · available offline.') }),
        button(t('Retour à la liste', 'Back to list'), 'ghost small fl-close-bottom', () => closePlayer(trigger)),
      ]),
    ]);
    playerKey = (e: KeyboardEvent): void => {
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closePlayer(trigger);
      } else if (typing) {
        return;
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        go(idx + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        go(idx - 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        go(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        go(call.lines.length - 1);
      } else if (e.key === ' ' && !(target instanceof HTMLButtonElement)) {
        e.preventDefault();
        togglePlay();
      }
    };
    document.addEventListener('keydown', playerKey, true);
    page.querySelector('.fl-player')?.remove();
    page.querySelector('.fl-grid')?.classList.add('is-hidden');
    page.appendChild(player);
    playerStop = () => {
      stopPlayback(false);
    };
    paint();
    const listenNo = Math.min(slResult.listenCount, 2);
    if (revealed) {
      const clueMsg = slResult.newClues.length && clueDef
        ? ` ${t('Nouvel indice caché :', 'New hidden clue:')} ${translateText(clueDef.title)}.`
        : '';
      announce(`${t('Écoute libre', 'Free listen')} : ${call.title}. ${t('Écoute', 'Listen')} ${listenNo} / 2. ${t('Deuxième écoute — couche révélée :', 'Second listen — layer revealed:')} ${layerText}${clueMsg}`);
    } else {
      announce(`${t('Écoute libre', 'Free listen')} : ${call.title}. ${t('Écoute', 'Listen')} ${listenNo} / 2. ${t('Couche cachée — réécoutez cet appel une deuxième fois.', 'Hidden layer — replay this call a second time.')}`);
    }
    window.setTimeout(() => {
      player.scrollIntoView({ block: 'start' });
      player.focus({ preventScroll: true });
    }, 0);

    function closePlayer(focusBack: HTMLElement | null): void {
      cleanupPlayer(true);
      unlockAll();
      player.remove();
      page.querySelector('.fl-grid')?.classList.remove('is-hidden');
      paintHead();
      paintTabs();
      paintGrid();
      const fresh = page.querySelector<HTMLElement>(`[data-fl-open="${call.id}"]`);
      (fresh ?? focusBack)?.focus({ preventScroll: true });
    }
  };

  const leave = (): void => {
    cleanupPlayer(activeCallId !== null);
    opts.onBack();
  };

  page.append(
    h('div', { class: 'page__head fl-head' }, [
      h('h2', { text: t('Écoute libre.', 'Free listen.') }),
      h('p', {
        text: t(
          'Rejouez n’importe lequel des appels des 12 nuits, même sans sauvegarde : transcription complète, voix et sons d’appel, nappe de la nuit et progression conservée par nuit. À la 2e écoute d’un même appel, sa couche cachée se révèle à l’écran ; trois d’entre elles portent un indice caché pour le plateau. Tout fonctionne hors ligne.',
          'Replay any call of the 12 nights, even without a save: full transcript, voices and call sounds, night pad and progress kept per night. On the 2nd listen to the same call, its hidden layer is revealed on screen; three of them carry a hidden clue for the board. Everything works offline.',
        ),
      }),
      overall,
    ]),
    tabs,
    grid,
  );
  paintHead();
  paintTabs();
  paintGrid();
  root.setAttribute('role', 'main');
  root.setAttribute('aria-label', t('Écoute libre', 'Free listen'));
  bindScreenBack(root, () => leave());
  if (opts.initialCallId) {
    const target = catalog.find((c) => c.id === opts.initialCallId);
    if (target) window.setTimeout(() => openPlayer(target, null), 60);
  }
}
