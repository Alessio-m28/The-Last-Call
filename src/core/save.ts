import type { GameState, SaveMeta, SaveRecord } from './types';
import { getActiveProfileId, profileKey, type ProfileId } from './profile';

const DB_NAME = 'the-last-call';
const DB_VERSION = 1;
const STORE = 'saves';
export const SAVE_SCHEMA = 1;
const SCHEMA = SAVE_SCHEMA;
const LS_PREFIX = 'tlc.save.';
export const AUTOSAVE_SLOT = 0;

function checksum(obj: unknown): number {
  const s = JSON.stringify(obj);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('no-idb'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'meta.slot' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('idb-error'));
  });
}

export function validateState(state: unknown): state is GameState {
  if (!state || typeof state !== 'object') return false;
  const s = state as Partial<GameState>;
  return (
    typeof s.version === 'number' &&
    typeof s.slot === 'number' &&
    typeof s.night === 'number' &&
    s.night >= 1 &&
    s.night <= 7 &&
    typeof s.beat === 'number' &&
    s.beat >= 0 &&
    !!s.flags &&
    typeof s.flags === 'object' &&
    Array.isArray(s.clues) &&
    Array.isArray(s.recordings) &&
    Array.isArray(s.reports) &&
    !!s.relations
  );
}

/**
 * Fill fields missing from an older save without touching any existing value.
 * All v4.1 flags, clues, relations and positions are kept exactly as saved.
 */
export function normalizeLoadedState(state: GameState): GameState {
  const s: GameState = JSON.parse(JSON.stringify(state));
  s.version = typeof s.version === 'number' ? s.version : 1;
  s.character = s.character === 'ines' ? 'ines' : 'leo';
  s.playerName = s.character === 'ines' ? 'Inès' : s.playerName || 'Léo';
  s.clock = Number.isFinite(s.clock) ? s.clock : 0;
  s.stress = Number.isFinite(s.stress) ? Math.max(0, Math.min(100, s.stress)) : 10;
  s.relations = { ines: s.relations?.ines ?? 0, sonia: s.relations?.sonia ?? 0, kessler: s.relations?.kessler ?? 0 };
  s.flags = s.flags && typeof s.flags === 'object' ? s.flags : {};
  for (const key of ['clues', 'recordings', 'docs', 'mails', 'lines', 'rooms', 'reports', 'notes', 'seen', 'endings', 'inesNotes', 'anomaliesFound', 'anomalyClues'] as const) {
    if (!Array.isArray(s[key])) (s as unknown as Record<string, unknown[]>)[key] = [];
  }
  // v5.3 — champs optionnels des sauvegardes v5.2 : personnage, carnet d'Inès, anomalies.
  s.character = s.character === 'ines' ? 'ines' : 'leo';
  if (!Array.isArray(s.inesNotes)) s.inesNotes = [];
  if (!Array.isArray(s.anomaliesFound)) s.anomaliesFound = [];
  if (!Array.isArray(s.anomalyClues)) s.anomalyClues = [];
  s.playSeconds = Number.isFinite(s.playSeconds) ? s.playSeconds : 0;
  s.lastSavedAt = Number.isFinite(s.lastSavedAt) ? s.lastSavedAt : 0;
  // v4.5 — replay echo is optional: v4.4 saves simply load without it.
  const rp = s.replay as Partial<GameState['replay']> | undefined;
  if (rp && typeof rp === 'object' && typeof rp.variant === 'string' && rp.variant) {
    s.replay = { variant: rp.variant, run: Number.isFinite(rp.run) ? Math.max(1, Number(rp.run)) : 1 };
  } else {
    delete s.replay;
  }
  // v4.3 — journal is optional: v4.2 saves simply load without one.
  const j = s.journal as Partial<GameState['journal']> | undefined;
  if (j && typeof j === 'object' && typeof j.night === 'number') {
    const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
    s.journal = {
      night: j.night,
      callsHandled: Number.isFinite(j.callsHandled) ? Number(j.callsHandled) : 0,
      callsTotal: Number.isFinite(j.callsTotal) ? Number(j.callsTotal) : 0,
      ambientCallsHandled: Number.isFinite(j.ambientCallsHandled) ? Number(j.ambientCallsHandled) : 0,
      clues: list(j.clues),
      objects: list(j.objects),
      docs: list(j.docs),
      recordings: list(j.recordings),
      ambient: list(j.ambient),
      missed: list(j.missed),
    };
  } else {
    delete s.journal;
  }
  return s;
}

export function makeRecord(state: GameState): SaveRecord {
  const copy: GameState = JSON.parse(JSON.stringify(state));
  copy.lastSavedAt = Date.now();
  const meta: SaveMeta = {
    slot: copy.slot,
    night: copy.night,
    clock: clockOf(copy.clock),
    savedAt: copy.lastSavedAt,
    playSeconds: copy.playSeconds,
    nightTitle: NIGHT_TITLES[copy.night] ?? '',
    ending: typeof copy.flags.__ending === 'string' ? copy.flags.__ending : undefined,
    character: copy.character === 'ines' ? 'ines' : 'leo',
  };
  return { schema: SCHEMA, meta, state: copy, checksum: checksum(copy) };
}

/** v5.3 — emplacement physique IndexedDB/localStorage selon le profil actif. */
export function physicalSlot(logical: number, profile: ProfileId = getActiveProfileId()): number {
  const safe = Math.max(0, Math.min(3, Math.floor(logical)));
  return profile === 1 ? safe : profile * 10 + safe;
}

export function logicalSlot(physical: number, profile: ProfileId = getActiveProfileId()): number {
  if (profile === 1) return Math.max(0, Math.min(3, Math.floor(physical)));
  return Math.max(0, Math.min(3, Math.floor(physical) - profile * 10));
}

function makeStoredRecord(state: GameState, profile: ProfileId = getActiveProfileId()): SaveRecord {
  const copy: GameState = JSON.parse(JSON.stringify(state));
  copy.lastSavedAt = Date.now();
  copy.slot = physicalSlot(copy.slot, profile);
  copy.character = copy.character === 'ines' ? 'ines' : 'leo';
  const meta: SaveMeta = {
    slot: copy.slot,
    night: copy.night,
    clock: clockOf(copy.clock),
    savedAt: copy.lastSavedAt,
    playSeconds: copy.playSeconds,
    nightTitle: NIGHT_TITLES[copy.night] ?? '',
    ending: typeof copy.flags.__ending === 'string' ? copy.flags.__ending : undefined,
    character: copy.character,
  };
  return { schema: SCHEMA, meta, state: copy, checksum: checksum(copy) };
}

/** Full integrity check on a stored record (structure + checksum). */
export function verifyRecord(rec: SaveRecord | undefined | null): rec is SaveRecord {
  if (!rec || !rec.meta || !rec.state) return false;
  if (!validateState(rec.state)) return false;
  if (rec.checksum !== undefined && checksum(rec.state) !== rec.checksum) return false;
  return true;
}

/** Keep the newest readable record (IndexedDB or localStorage mirror). */
export function pickValidRecord(candidates: Array<SaveRecord | undefined | null>): SaveRecord | null {
  const sorted = candidates
    .filter((r): r is SaveRecord => !!r)
    .sort((a, b) => (b.meta?.savedAt ?? 0) - (a.meta?.savedAt ?? 0));
  for (const rec of sorted) if (verifyRecord(rec)) return rec;
  return null;
}

export function restoreState(rec: SaveRecord): GameState {
  return normalizeLoadedState(rec.state);
}

function clockOf(minutes: number): string {
  const total = 22 * 60 + Math.max(0, Math.round(minutes));
  const m = total % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

const NIGHT_TITLES: Record<number, string> = {
  1: 'FIRST SHIFT',
  2: 'UNKNOWN CALLER',
  3: 'THE RECORDING',
  4: 'THE INCIDENT',
  5: 'NOBODY IS HERE',
  6: 'THE LAST CALL',
  7: 'LA NUIT BLANCHE',
};

function lsKeyForPhysical(physical: number, profile: ProfileId = getActiveProfileId()): string {
  return profileKey(LS_PREFIX + physical, profile);
}

function lsKey(slot: number): string {
  return lsKeyForPhysical(physicalSlot(slot));
}

async function idbPut(rec: SaveRecord): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(rec);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('idb-write'));
  });
  db.close();
}

async function idbGet(slot: number): Promise<SaveRecord | undefined> {
  const db = await openDb();
  const value = await new Promise<SaveRecord | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(slot);
    req.onsuccess = () => resolve(req.result as SaveRecord | undefined);
    req.onerror = () => reject(req.error ?? new Error('idb-read'));
  });
  db.close();
  return value;
}

async function idbAll(): Promise<SaveRecord[]> {
  const db = await openDb();
  const value = await new Promise<SaveRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve((req.result ?? []) as SaveRecord[]);
    req.onerror = () => reject(req.error ?? new Error('idb-read'));
  });
  db.close();
  return value;
}

async function idbDelete(slot: number): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(slot);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('idb-delete'));
  });
  db.close();
}

function readLocalPhysical(physical: number, profile: ProfileId = getActiveProfileId()): SaveRecord | undefined {
  try {
    const raw = localStorage.getItem(lsKeyForPhysical(physical, profile));
    return raw ? (JSON.parse(raw) as SaveRecord) : undefined;
  } catch {
    return undefined;
  }
}

function allLocal(profile: ProfileId = getActiveProfileId()): SaveRecord[] {
  const out: SaveRecord[] = [];
  for (let logical = 0; logical <= 3; logical++) {
    const rec = readLocalPhysical(physicalSlot(logical, profile), profile);
    if (rec) out.push(rec);
  }
  return out;
}

function recordsForProfile(records: SaveRecord[], profile: ProfileId): SaveRecord[] {
  return records.filter((r) => {
    const phys = r?.meta?.slot;
    if (typeof phys !== 'number') return false;
    const base = profile === 1 ? 0 : profile * 10;
    return phys >= base && phys <= base + 3;
  });
}

function metaForUi(rec: SaveRecord, profile: ProfileId = getActiveProfileId()): SaveMeta {
  return { ...rec.meta, slot: logicalSlot(rec.meta.slot, profile) };
}

export interface PortableSave {
  slot: number;
  state: GameState;
}

export const SaveSystem = {
  /** Synchronous localStorage mirror, used when the page is being closed. */
  saveLocal(state: GameState): boolean {
    try {
      const profile = getActiveProfileId();
      const rec = makeStoredRecord(state, profile);
      localStorage.setItem(lsKeyForPhysical(rec.meta.slot, profile), JSON.stringify(rec));
      return true;
    } catch {
      return false;
    }
  },

  /**
   * v4.6 — synchronous mirror for brutal tab closure / phone lock, then a
   * best-effort IndexedDB write. The returned boolean reports the mirror.
   */
  freeze(state: GameState): boolean {
    const ok = this.saveLocal(state);
    try {
      void this.save(state);
    } catch {
      /* the synchronous mirror is already durable */
    }
    return ok;
  },

  async save(state: GameState): Promise<boolean> {
    const profile = getActiveProfileId();
    const rec = makeStoredRecord(state, profile);
    try {
      await idbPut(rec);
      // Mirror autosave/slot in localStorage as a second line of defence.
      try {
        localStorage.setItem(lsKeyForPhysical(rec.meta.slot, profile), JSON.stringify(rec));
      } catch {
        /* quota */
      }
      return true;
    } catch {
      try {
        localStorage.setItem(lsKeyForPhysical(rec.meta.slot, profile), JSON.stringify(rec));
        return true;
      } catch {
        return false;
      }
    }
  },

  async load(slot: number): Promise<GameState | null> {
    const profile = getActiveProfileId();
    const phys = physicalSlot(slot, profile);
    let rec: SaveRecord | undefined;
    try {
      rec = await idbGet(phys);
    } catch {
      rec = undefined;
    }
    // The localStorage mirror can be newer when the page was closed before
    // the debounced IndexedDB write finished. Try the newest readable record
    // first; if it is corrupted, fall back to the other copy.
    const local = readLocalPhysical(phys, profile);
    const best = pickValidRecord([rec, local]);
    if (!best) return null;
    const state = restoreState(best);
    state.slot = Math.max(0, Math.min(3, Math.floor(slot)));
    return state;
  },

  async list(): Promise<SaveMeta[]> {
    const profile = getActiveProfileId();
    let records: SaveRecord[] = [];
    try {
      records = await idbAll();
    } catch {
      records = [];
    }
    const byslot = new Map<number, SaveRecord>();
    for (const r of recordsForProfile([...records, ...allLocal(profile)], profile)) {
      if (!r?.meta) continue;
      const meta = metaForUi(r, profile);
      const prev = byslot.get(meta.slot);
      if (!prev || r.meta.savedAt > prev.meta.savedAt) byslot.set(meta.slot, r);
    }
    return [...byslot.values()].map((r) => metaForUi(r, profile)).sort((a, b) => a.slot - b.slot);
  },

  async remove(slot: number): Promise<void> {
    const profile = getActiveProfileId();
    const phys = physicalSlot(slot, profile);
    try {
      await idbDelete(phys);
    } catch {
      /* ignore */
    }
    try {
      localStorage.removeItem(lsKeyForPhysical(phys, profile));
    } catch {
      /* ignore */
    }
  },

  /** v5.3 — sauvegardes portables d'un profil (export). */
  async exportSaves(profile: ProfileId = getActiveProfileId()): Promise<PortableSave[]> {
    let records: SaveRecord[] = [];
    try {
      records = await idbAll();
    } catch {
      records = [];
    }
    const byslot = new Map<number, SaveRecord>();
    for (const r of recordsForProfile([...records, ...allLocal(profile)], profile)) {
      if (!r?.meta) continue;
      const logical = logicalSlot(r.meta.slot, profile);
      const prev = byslot.get(logical);
      if (!prev || r.meta.savedAt > prev.meta.savedAt) byslot.set(logical, r);
    }
    const out: PortableSave[] = [];
    for (const logical of [...byslot.keys()].sort((a, b) => a - b)) {
      const rec = byslot.get(logical)!;
      if (!verifyRecord(rec)) continue;
      const state = restoreState(rec);
      state.slot = logical;
      out.push({ slot: logical, state });
    }
    return out;
  },

  /** v5.3 — remplace les sauvegardes d'un profil par des sauvegardes importées. */
  async importSaves(profile: ProfileId, saves: PortableSave[]): Promise<number> {
    await this.clearProfileSaves(profile);
    let count = 0;
    for (const item of Array.isArray(saves) ? saves : []) {
      if (!item || typeof item !== 'object' || !item.state) continue;
      const logical = typeof item.slot === 'number' && item.slot >= 0 && item.slot <= 3 ? Math.floor(item.slot) : 0;
      const st = normalizeLoadedState(item.state);
      if (!validateState(st)) continue;
      st.slot = logical;
      st.lastSavedAt = Date.now();
      const rec = makeStoredRecord(st, profile);
      try {
        await idbPut(rec);
      } catch {
        /* le miroir local suffit */
      }
      try {
        localStorage.setItem(lsKeyForPhysical(rec.meta.slot, profile), JSON.stringify(rec));
        count += 1;
      } catch {
        /* quota */
      }
    }
    return count;
  },

  async clearProfileSaves(profile: ProfileId): Promise<void> {
    const base = profile === 1 ? 0 : profile * 10;
    for (let phys = base; phys <= base + 3; phys++) {
      try {
        await idbDelete(phys);
      } catch {
        /* ignore */
      }
      try {
        localStorage.removeItem(lsKeyForPhysical(phys, profile));
      } catch {
        /* ignore */
      }
    }
  },

  async latest(): Promise<GameState | null> {
    const metas = await this.list();
    if (!metas.length) return null;
    const best = metas.reduce((a, b) => (a.savedAt > b.savedAt ? a : b));
    return this.load(best.slot);
  },

  checksum,
  schema: SAVE_SCHEMA,
};
