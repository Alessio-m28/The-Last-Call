/**
 * v5.2 — rendu accessible du plan interactif du Dossier Bellgrave.
 *
 * Chaque étage et chaque pièce montre ses appels, indices, documents et bandes
 * déjà trouvés. Les entrées renvoient directement à leur fiche du Dossier ;
 * les documents s'ouvrent dans une fiche lisible sur place.
 */
import { h } from '../core/util';
import { getLocale, t, translateText } from '../core/i18n';
import { DOCS } from '../data/archives';
import { MAP_KINDS, type MapEntry, type MapKind, type MapModel, type MapRoomModel } from '../core/building-map';
import { ROOM_MOODS, docArtUrl, moodLabel, roomArtUrl } from '../core/art';

export interface PlanOptions {
  model: MapModel;
  onOpenEntry: (tab: 'calls' | 'clues' | 'recordings', id: string) => void;
}

const KIND_LABEL: Record<MapKind, [string, string]> = {
  calls: ['Appels', 'Calls'],
  clues: ['Indices', 'Clues'],
  docs: ['Documents', 'Documents'],
  recordings: ['Bandes', 'Tapes'],
};

const KIND_ICON: Record<MapKind, string> = { calls: '☎', clues: '◆', docs: '▤', recordings: '◉' };

function roomName(r: MapRoomModel): string {
  return getLocale() === 'en' ? r.def.nameEn : r.def.name;
}

function roomNote(r: MapRoomModel): string {
  return getLocale() === 'en' ? r.def.noteEn : r.def.note;
}

function entryTitle(text: string): string {
  return getLocale() === 'en' ? translateText(text) : text;
}

function entryLabel(e: MapEntry): string {
  if (getLocale() === 'en' && e.docId) {
    const doc = DOCS[e.docId];
    if (doc?.titleEn) return doc.titleEn;
  }
  return entryTitle(e.title);
}

function entryMeta(text: string): string {
  if (getLocale() !== 'en') return text;
  return text
    .replace(/^Nuit (\d+)/, 'Night $1')
    .replace('Indice secret', 'Secret clue')
    .replace('Indice facultatif', 'Optional clue')
    .replace('Indice du carnet', 'Notebook clue')
    .replace(/^Document — nuit (\d+)/, 'Document — night $1');
}

/** Rendu texte simple et sûr d'un document Markdown (sans HTML arbitraire). */
function renderDocBody(body: string): HTMLElement {
  const wrap = h('div', { class: 'plan-doc__body' });
  const lines = body.replace(/\r/g, '').split('\n');
  let list: HTMLElement | null = null;
  const clean = (s: string) => s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/_(.+?)_/g, '$1').replace(/`(.+?)`/g, '$1');
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      list = null;
      continue;
    }
    if (line.startsWith('## ') || line.startsWith('# ')) {
      list = null;
      wrap.appendChild(h('h4', { text: clean(line.replace(/^#+\s*/, '')) }));
    } else if (line.startsWith('- ') || line.startsWith('* ')) {
      if (!list) {
        list = h('ul');
        wrap.appendChild(list);
      }
      list.appendChild(h('li', { text: clean(line.slice(2)) }));
    } else if (/^\d+\.\s/.test(line)) {
      if (!list) {
        list = h('ol');
        wrap.appendChild(list);
      }
      list.appendChild(h('li', { text: clean(line.replace(/^\d+\.\s*/, '')) }));
    } else {
      list = null;
      wrap.appendChild(h('p', { text: clean(line) }));
    }
  }
  return wrap;
}

/** Construit la vue complète du plan dans `container`. */
export function renderPlan(container: HTMLElement, opts: PlanOptions): void {
  const { model } = opts;
  container.innerHTML = '';
  container.classList.add('plan');
  container.dataset.plan = '1';

  const totalFound = MAP_KINDS.reduce((s, k) => s + model.totals[k].found, 0);
  const totalAll = MAP_KINDS.reduce((s, k) => s + model.totals[k].total, 0);

  const summary = h('div', { class: 'plan__summary', role: 'status', 'aria-label': t('Résumé du plan', 'Map summary') }, [
    h('div', { class: 'plan__summary-main' }, [
      h('b', { class: 'mono', text: `${model.roomsFound} / ${model.roomsTotal}` }),
      h('span', { text: ` ${t('pièces découvertes', 'rooms discovered')}` }),
    ]),
    h('div', { class: 'plan__summary-main' }, [
      h('b', { class: 'mono', text: `${totalFound} / ${totalAll}` }),
      h('span', { text: ` ${t('éléments trouvés', 'items found')}` }),
    ]),
    h(
      'div',
      { class: 'plan__kinds' },
      MAP_KINDS.map((k) =>
        h('span', { class: 'plan__kind-total mono', 'data-plan-total': k }, [
          h('i', { 'aria-hidden': 'true', text: KIND_ICON[k] }),
          h('span', { text: `${t(KIND_LABEL[k][0], KIND_LABEL[k][1])} ${model.totals[k].found}/${model.totals[k].total}` }),
        ]),
      ),
    ),
  ]);

  const floorsEl = h('div', { class: 'plan__floors', role: 'group', 'aria-label': t('Plan de l’immeuble', 'Building map') });
  const panel = h('aside', { class: 'plan__panel', 'aria-live': 'polite', 'aria-label': t('Détail de la pièce', 'Room details') });
  const roomButtons = new Map<string, HTMLButtonElement>();
  let selectedId = '';
  let openDocId: string | null = null;

  const selectRoom = (id: string, focusPanel = false): void => {
    selectedId = id;
    openDocId = null;
    for (const [rid, b] of roomButtons) {
      const on = rid === id;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    renderPanel();
    if (focusPanel) panel.focus({ preventScroll: false });
  };

  const renderPanel = (): void => {
    panel.innerHTML = '';
    const room = model.floors.flatMap((f) => f.rooms).find((r) => r.def.id === selectedId);
    if (!room) {
      panel.appendChild(h('p', { class: 'dim', text: t('Sélectionnez une pièce sur le plan pour voir ses appels, indices, documents et bandes déjà trouvés.', 'Select a room on the map to see its discovered calls, clues, documents and tapes.') }));
      return;
    }
    const floor = model.floors.find((f) => f.def.id === room.def.floor);
    const head = h('header', { class: 'plan-panel__head' }, [
      h('div', { class: 'mono dim small', text: (getLocale() === 'en' ? floor?.def.labelEn : floor?.def.label) ?? '' }),
      h('h3', { text: roomName(room) }),
      h('p', { class: 'plan-panel__note', text: roomNote(room) }),
      h('span', { class: `tag${room.placeFound ? ' amber' : ''}`, text: room.placeFound ? t('LIEU DÉCOUVERT', 'PLACE DISCOVERED') : t('LIEU NON DÉCOUVERT', 'PLACE UNDISCOVERED') }),
      // v5.3 — trois ambiances illustrées de la pièce (calme, tendu, panique).
      h('div', { class: 'plan-triptych', 'data-plan-triptych': room.def.id, 'aria-label': t('Ambiances de la pièce', 'Room moods') }, ROOM_MOODS.map((mood) =>
        h('figure', { class: `plan-triptych__item plan-triptych__item--${mood}`, 'data-mood': mood }, [
          h('img', { src: roomArtUrl(room.def.id, mood), alt: `${roomName(room)} — ${moodLabel(mood, getLocale() === 'en')}`, loading: 'lazy' }),
          h('figcaption', { class: 'mono small', text: moodLabel(mood, getLocale() === 'en') }),
        ]),
      )),
    ]);
    panel.appendChild(head);

    for (const kind of MAP_KINDS) {
      const entries = room.entries.filter((e) => e.kind === kind);
      const found = entries.filter((e) => e.found);
      const missing = entries.length - found.length;
      const section = h('section', { class: 'plan-panel__section', 'data-plan-kind': kind }, [
        h('h4', { class: 'plan-panel__section-title mono' }, [
          h('span', { text: `${KIND_ICON[kind]} ${t(KIND_LABEL[kind][0], KIND_LABEL[kind][1])}` }),
          h('span', { class: 'plan-panel__count', text: `${found.length} / ${entries.length}` }),
        ]),
      ]);
      if (found.length === 0) {
        const message = kind === 'docs' ? t('Aucun document découvert dans cette pièce.', 'No document discovered in this room.') : t('Aucun élément découvert dans cette pièce pour le moment.', 'Nothing discovered in this room yet.');
        section.appendChild(h('p', { class: 'plan-panel__empty dim small', text: message }));
      } else {
        const list = h('ul', { class: 'plan-panel__list' });
        for (const e of found) list.appendChild(entryItem(e, kind, room));
        section.appendChild(list);
      }
      if (missing > 0) {
        section.appendChild(
          h('p', { class: 'plan-panel__missing small dim', text: `+ ${missing} ${t('non découverts', 'undiscovered')}` }),
        );
      }
      panel.appendChild(section);
    }
    if (openDocId) showDoc(openDocId);
  };

  const entryItem = (e: MapEntry, kind: MapKind, _room: MapRoomModel): HTMLElement => {
    const li = h('li', { class: 'plan-panel__item', 'data-plan-entry': `${kind}:${e.id}` });
    if (kind === 'docs' && e.docId) {
      const btn = h('button', {
        type: 'button',
        class: 'plan-entry plan-entry--doc',
        'aria-expanded': openDocId === e.docId ? 'true' : 'false',
        'aria-label': `${t('Lire le document', 'Read the document')} : ${entryLabel(e)}`,
      }, [
        h('span', { class: 'plan-entry__icon', 'aria-hidden': 'true', text: KIND_ICON[kind] }),
        h('span', { class: 'plan-entry__main' }, [h('span', { class: 'plan-entry__title', text: entryLabel(e) }), e.meta ? h('span', { class: 'plan-entry__meta small dim', text: entryMeta(e.meta) }) : null]),
        h('span', { class: 'plan-entry__go mono small', text: openDocId === e.docId ? t('Fermer la fiche', 'Close the document') : t('Lire →', 'Read →') }),
      ]);
      btn.addEventListener('click', () => {
        openDocId = openDocId === e.docId ? null : e.docId!;
        renderPanel();
        const target = panel.querySelector<HTMLElement>(`[data-plan-entry="docs:${e.id}"] button`);
        target?.focus({ preventScroll: true });
      });
      li.appendChild(btn);
    } else {
      const btn = h('button', {
        type: 'button',
        class: 'plan-entry',
        'aria-label': `${entryLabel(e)} — ${t('Ouvrir la fiche dans le Dossier', 'Open the dossier entry')}`,
      }, [
        h('span', { class: 'plan-entry__icon', 'aria-hidden': 'true', text: KIND_ICON[kind] }),
        h('span', { class: 'plan-entry__main' }, [h('span', { class: 'plan-entry__title', text: entryLabel(e) }), e.meta ? h('span', { class: 'plan-entry__meta small dim', text: entryMeta(e.meta) }) : null]),
        h('span', { class: 'plan-entry__go mono small', text: '→' }),
      ]);
      btn.addEventListener('click', () => {
        if (e.codexTab) opts.onOpenEntry(e.codexTab, e.id);
      });
      li.appendChild(btn);
    }
    return li;
  };

  const showDoc = (docId: string): void => {
    panel.querySelector('.plan-doc')?.remove();
    const doc = DOCS[docId];
    if (!doc) return;
    const en = getLocale() === 'en';
    const docTitle = (en ? doc.titleEn : undefined) ?? entryTitle(doc.title);
    const docDate = (en ? doc.dateEn : undefined) ?? doc.date;
    const docBody = (en ? doc.bodyEn : undefined) ?? doc.body;
    const artUrl = docArtUrl(docId);
    const article = h('article', { class: 'plan-doc', 'data-doc-id': docId, 'aria-label': `${t('DOCUMENT', 'DOCUMENT')} — ${docTitle}` }, [
      artUrl ? h('img', { class: 'plan-doc__art doc-art', src: artUrl, alt: `${t('Illustration du document', 'Document illustration')} — ${docTitle}`, loading: 'lazy' }) : null,
      h('div', { class: 'plan-doc__kicker mono small', text: t('DOCUMENT', 'DOCUMENT') }),
      h('h4', { class: 'plan-doc__title', text: docTitle }),
      docDate ? h('div', { class: 'plan-doc__date mono small dim', text: docDate }) : null,
      renderDocBody(docBody),
    ]);
    panel.appendChild(article);
    const btn = panel.querySelector<HTMLButtonElement>(`[data-plan-entry="docs:${docId}"] button`);
    if (btn) btn.setAttribute('aria-expanded', 'true');
    article.scrollIntoView({ block: 'nearest' });
  };

  // ── Étages et pièces ───────────────────────────────────────────────────
  for (const floor of model.floors) {
    const floorFound = MAP_KINDS.reduce((s, k) => s + floor.counts[k].found, 0);
    const floorAll = MAP_KINDS.reduce((s, k) => s + floor.counts[k].total, 0);
    const grid = h('div', {
      class: 'plan-floor__grid',
      style: `--plan-cols:4;--plan-rows:${floor.def.id === 'n1' ? 4 : floor.def.id === 'n2' ? 3 : 2}`,
    });
    for (const room of floor.rooms) {
      const found = MAP_KINDS.reduce((s, k) => s + room.counts[k].found, 0);
      const all = MAP_KINDS.reduce((s, k) => s + room.counts[k].total, 0);
      const b = h('button', {
        type: 'button',
        class: `plan-room${found > 0 ? ' has-found' : ''}${room.placeFound ? ' is-found' : ''}`,
        style: `grid-column:${room.def.x} / span ${room.def.w};grid-row:${room.def.y} / span ${room.def.h};--room-art:url("${roomArtUrl(room.def.id, 'calme')}")`,
        'data-room': room.def.id,
        'data-room-art': '1',
        'aria-pressed': 'false',
        'aria-label': `${roomName(room)} — ${found} ${found > 1 ? t('éléments trouvés', 'items found') : t('élément trouvé', 'item found')} / ${all}`,
      }, [
        h('span', { class: 'plan-room__name', text: roomName(room) }),
        h('span', { class: 'plan-room__badges mono small', 'aria-hidden': 'true' }, MAP_KINDS.map((k) =>
          h('span', { class: `plan-room__badge${room.counts[k].found > 0 ? ' on' : ''}`, 'data-kind': k, text: `${KIND_ICON[k]}${room.counts[k].found}/${room.counts[k].total}` }),
        )),
      ]);
      b.addEventListener('click', () => selectRoom(room.def.id));
      b.addEventListener('keydown', (ev) => {
        const keys = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End'];
        if (!keys.includes(ev.key)) return;
        ev.preventDefault();
        const allBtns = [...roomButtons.values()];
        const idx = allBtns.indexOf(b);
        let next = idx;
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') next = (idx + 1) % allBtns.length;
        if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') next = (idx - 1 + allBtns.length) % allBtns.length;
        if (ev.key === 'Home') next = 0;
        if (ev.key === 'End') next = allBtns.length - 1;
        allBtns[next]?.focus();
      });
      roomButtons.set(room.def.id, b);
      grid.appendChild(b);
    }
    floorsEl.appendChild(
      h('section', { class: 'plan-floor', 'data-floor': floor.def.id, 'aria-label': getLocale() === 'en' ? floor.def.labelEn : floor.def.label }, [
        h('header', { class: 'plan-floor__head' }, [
          h('h3', { text: getLocale() === 'en' ? floor.def.labelEn : floor.def.label }),
          h('span', { class: 'plan-floor__count mono small dim', text: `${floorFound} / ${floorAll}` }),
        ]),
        grid,
      ]),
    );
  }

  container.append(summary, h('div', { class: 'plan__body' }, [floorsEl, panel]));

  // La pièce sélectionnée par défaut est la première qui contient des découvertes.
  const allRooms = model.floors.flatMap((f) => f.rooms);
  const defaultRoom =
    allRooms.find((r) => MAP_KINDS.some((k) => r.counts[k].found > 0)) ??
    allRooms.find((r) => r.def.id === 'salle') ??
    allRooms[0];
  selectRoom(defaultRoom?.def.id ?? 'salle');
}

/** Sélectionne une pièce précise après montage (utilisé par les tests et liens). */
export function focusPlanRoom(container: HTMLElement, roomId: string): void {
  const btn = container.querySelector<HTMLButtonElement>(`.plan-room[data-room="${roomId}"]`);
  if (!btn) return;
  btn.click();
  btn.focus({ preventScroll: false });
}
