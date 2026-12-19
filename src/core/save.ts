import type { GameState, SaveMeta, SaveRecord } from './types';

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
    s.night <= 6 &&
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
  s.playerName = s.playerName || 'Léo';
  s.clock = Number.isFinite(s.clock) ? s.clock : 0;
  s.stress = Number.isFinite(s.stress) ? Math.max(0, Math.min(100, s.stress)) : 10;
  s.relations = { ines: s.relations?.ines ?? 0, sonia: s.relations?.sonia ?? 0, kessler: s.relations?.kessler ?? 0 };
  s.flags = s.flags && typeof s.flags === 'object' ? s.flags : {};
  for (const key of ['clues', 'recordings', 'docs', 'mails', 'lines', 'rooms', 'reports', 'notes', 'seen', 'endings'] as const) {
    if (!Array.isArray(s[key])) (s[key] as unknown[]) = [];
  }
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
};

function lsKey(slot: number): string {
  return LS_PREFIX + slot;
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

function readLocal(slot: number): SaveRecord | undefined {
  try {
    const raw = localStorage.getItem(lsKey(slot));
    return raw ? (JSON.parse(raw) as SaveRecord) : undefined;
  } catch {
    return undefined;
  }
}

function allLocal(): SaveRecord[] {
  const out: SaveRecord[] = [];
  for (let i = 0; i <= 3; i++) {
    const rec = readLocal(i);
    if (rec) out.push(rec);
  }
  return out;
}

export const SaveSystem = {
  /** Synchronous localStorage mirror, used when the page is being closed. */
  saveLocal(state: GameState): boolean {
    try {
      const rec = makeRecord(state);
      localStorage.setItem(lsKey(rec.meta.slot), JSON.stringify(rec));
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
    const rec = makeRecord(state);
    try {
      await idbPut(rec);
      // Mirror autosave/slot in localStorage as a second line of defence.
      try {
        localStorage.setItem(lsKey(rec.meta.slot), JSON.stringify(rec));
      } catch {
        /* quota */
      }
      return true;
    } catch {
      try {
        localStorage.setItem(lsKey(rec.meta.slot), JSON.stringify(rec));
        return true;
      } catch {
        return false;
      }
    }
  },

  async load(slot: number): Promise<GameState | null> {
    let rec: SaveRecord | undefined;
    try {
      rec = await idbGet(slot);
    } catch {
      rec = undefined;
    }
    // The localStorage mirror can be newer when the page was closed before
    // the debounced IndexedDB write finished. Try the newest readable record
    // first; if it is corrupted, fall back to the other copy.
    const local = readLocal(slot);
    const best = pickValidRecord([rec, local]);
    if (!best) return null;
    return restoreState(best);
  },

  async list(): Promise<SaveMeta[]> {
    let records: SaveRecord[] = [];
    try {
      records = await idbAll();
    } catch {
      records = [];
    }
    const byslot = new Map<number, SaveRecord>();
    for (const r of [...records, ...allLocal()]) {
      if (!r?.meta) continue;
      const prev = byslot.get(r.meta.slot);
      if (!prev || r.meta.savedAt > prev.meta.savedAt) byslot.set(r.meta.slot, r);
    }
    return [...byslot.values()].map((r) => r.meta).sort((a, b) => a.slot - b.slot);
  },

  async remove(slot: number): Promise<void> {
    try {
      await idbDelete(slot);
    } catch {
      /* ignore */
    }
    try {
      localStorage.removeItem(lsKey(slot));
    } catch {
      /* ignore */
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
