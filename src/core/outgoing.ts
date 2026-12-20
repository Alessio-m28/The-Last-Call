/**
 * v5.7 — LES APPELS SORTANTS : stockage du journal (par profil).
 *
 * Le journal et les effets des appels sortants vivent dans `tlc.outgoing.v1`,
 * séparé des sauvegardes 1 à 7, de la nuit 0 et de la nuit 8. Un appel
 * enregistre toujours une entrée de journal ; seul le premier appel d'un
 * numéro applique son effet (indice, piste fermée ou événement).
 */
import { getActiveProfileId, profileGetFor, profileSetFor, type ProfileId } from './profile';
import { OUTGOING_NUMBERS, outgoingById, outgoingClueIds, type OutgoingDef, type OutgoingKind } from '../data/outgoing';

export const OUTGOING_STORAGE_KEY = 'tlc.outgoing.v1';
export const OUTGOING_TOTAL = OUTGOING_NUMBERS.length;
const JOURNAL_MAX = 60;

export interface OutgoingJournalEntry {
  id: string;
  at: number;
  night: number;
  minutes: number;
  first: boolean;
}

export interface OutgoingStore {
  version: 1;
  called: string[];
  journal: OutgoingJournalEntry[];
  flags: string[];
  clues: string[];
  updatedAt: number;
}

export interface OutgoingUnlockContext {
  completedNights?: number[];
  clues?: Iterable<string>;
}

export interface OutgoingCallResult {
  def: OutgoingDef;
  first: boolean;
  store: OutgoingStore;
}

export const OUTGOING_ACHIEVEMENT_IDS = ['out_first', 'out_all'] as const;

export function emptyOutgoingStore(): OutgoingStore {
  return { version: 1, called: [], journal: [], flags: [], clues: [], updatedAt: 0 };
}

export function normalizeOutgoingStore(raw: unknown): OutgoingStore {
  const out = emptyOutgoingStore();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<OutgoingStore>;
  const clean = (v: unknown): string[] => {
    const list = Array.isArray(v) ? v : [];
    const seen = new Set<string>();
    const res: string[] = [];
    for (const x of list) {
      if (typeof x !== 'string' || !x || seen.has(x)) continue;
      seen.add(x);
      res.push(x);
    }
    return res;
  };
  const ids = new Set(OUTGOING_NUMBERS.map((o) => o.id));
  out.called = clean(r.called).filter((id) => ids.has(id));
  out.flags = clean(r.flags);
  const clues = new Set(outgoingClueIds());
  out.clues = clean(r.clues).filter((id) => clues.has(id));
  const entries: OutgoingJournalEntry[] = [];
  if (Array.isArray(r.journal)) {
    for (const item of r.journal) {
      if (!item || typeof item !== 'object') continue;
      const e = item as Partial<OutgoingJournalEntry>;
      if (typeof e.id !== 'string' || !ids.has(e.id)) continue;
      entries.push({
        id: e.id,
        at: typeof e.at === 'number' && Number.isFinite(e.at) ? Math.max(0, Math.floor(e.at)) : 0,
        night: typeof e.night === 'number' && Number.isFinite(e.night) ? Math.max(0, Math.min(8, Math.floor(e.night))) : 0,
        minutes: typeof e.minutes === 'number' && Number.isFinite(e.minutes) ? Math.max(0, Math.min(60, Math.floor(e.minutes))) : 0,
        first: e.first === true,
      });
      if (entries.length >= JOURNAL_MAX) break;
    }
  }
  out.journal = entries;
  out.updatedAt = typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? Math.max(0, r.updatedAt) : 0;
  return out;
}

export function loadOutgoingStore(profileId: ProfileId = getActiveProfileId()): OutgoingStore {
  try {
    const raw = profileGetFor(profileId, OUTGOING_STORAGE_KEY);
    return normalizeOutgoingStore(raw ? JSON.parse(raw) : null);
  } catch {
    return emptyOutgoingStore();
  }
}

export function saveOutgoingStore(store: OutgoingStore, profileId: ProfileId = getActiveProfileId()): OutgoingStore {
  const next = normalizeOutgoingStore({ ...store, version: 1, updatedAt: Date.now() });
  try {
    profileSetFor(profileId, OUTGOING_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* stockage indisponible */
  }
  return next;
}

/** Un numéro est composable si la nuit ou l'indice requis est acquis. */
export function outgoingUnlocked(def: OutgoingDef, ctx: OutgoingUnlockContext = {}): boolean {
  const req = def.requires;
  if (req.night && !(ctx.completedNights ?? []).includes(req.night)) return false;
  if (req.clue) {
    const clues = ctx.clues instanceof Set ? ctx.clues : new Set(ctx.clues ?? []);
    if (!clues.has(req.clue)) return false;
  }
  return true;
}

export function outgoingCluesForProfile(profileId: ProfileId = getActiveProfileId()): string[] {
  return [...loadOutgoingStore(profileId).clues];
}

/** Ajoute l'indice sortant au Dossier du profil (tlc.codex.v1) sans écraser le reste. */
export function addClueToProfileCodex(clueId: string, profileId: ProfileId = getActiveProfileId()): void {
  if (!outgoingClueIds().includes(clueId)) return;
  try {
    const raw = profileGetFor(profileId, 'tlc.codex.v1');
    const parsed = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    const base = parsed && typeof parsed === 'object' ? parsed : {};
    const clues = Array.isArray(base.clues) ? (base.clues as unknown[]).filter((x): x is string => typeof x === 'string') : [];
    if (!clues.includes(clueId)) clues.push(clueId);
    profileSetFor(profileId, 'tlc.codex.v1', JSON.stringify({ ...base, clues }));
  } catch {
    /* stockage indisponible */
  }
}

/**
 * Enregistre un appel sortant dans le profil : entrée de journal, numéro
 * appelé, effet au premier appel (indice / drapeau). Le coût en minutes est
 * appliqué à l'horloge par l'appelant (nuit en cours) ou noté dans le journal.
 */
export function playOutgoing(
  defOrId: OutgoingDef | string,
  opts: { night?: number; now?: number; profileId?: ProfileId } = {},
): OutgoingCallResult {
  const def = typeof defOrId === 'string' ? outgoingById(defOrId) : defOrId;
  if (!def) throw new Error('Numéro sortant inconnu');
  const profileId = opts.profileId ?? getActiveProfileId();
  const store = loadOutgoingStore(profileId);
  const first = !store.called.includes(def.id);
  if (first || !store.called.includes(def.id)) store.called.push(def.id);
  if (first) {
    if (def.clueId && !store.clues.includes(def.clueId)) {
      store.clues.push(def.clueId);
      addClueToProfileCodex(def.clueId, profileId);
    }
    if (def.flag && !store.flags.includes(def.flag)) store.flags.push(def.flag);
  }
  const kind: OutgoingKind = def.kind;
  void kind;
  store.journal.unshift({
    id: def.id,
    at: opts.now ?? Date.now(),
    night: Math.max(0, Math.min(8, Math.floor(opts.night ?? 0))),
    minutes: def.costMinutes,
    first,
  });
  if (store.journal.length > JOURNAL_MAX) store.journal.length = JOURNAL_MAX;
  const saved = saveOutgoingStore(store, profileId);
  return { def, first, store: saved };
}

export function outgoingCalledIds(profileId: ProfileId = getActiveProfileId()): string[] {
  return [...loadOutgoingStore(profileId).called];
}

export function outgoingAchievements(profileId: ProfileId = getActiveProfileId()): string[] {
  const store = loadOutgoingStore(profileId);
  const unlocked: string[] = [];
  const checks: Array<[string, boolean]> = [
    ['out_first', store.called.length >= 1],
    ['out_all', store.called.length >= OUTGOING_TOTAL],
  ];
  for (const [id, ok] of checks) {
    if (!ok) continue;
    try {
      const raw = profileGetFor(profileId, 'tlc.achievements');
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      const list = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
      if (list.includes(id)) continue;
      list.push(id);
      profileSetFor(profileId, 'tlc.achievements', JSON.stringify(list));
      unlocked.push(id);
    } catch {
      /* stockage indisponible */
    }
  }
  return unlocked;
}
