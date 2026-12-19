/**
 * v4.3 — journal de nuit : compte-rendu discret calculé en fin de nuit.
 * Module pur (testable dans Node) : compare l'état courant à l'instantané
 * pris au début de la nuit.
 */
import { CALLS, DOCS, RECORDINGS } from '../data';
import { CLUES } from '../data/clues';
import { getInspect } from '../data/inspect';
import type { GameState, NightJournal } from './types';

export interface JournalSnapshot {
  clues: string[];
  docs: string[];
  recordings: string[];
  seen: string[];
  callsDone: string[];
}

export function journalSnapshot(s: GameState): JournalSnapshot {
  const callsDone = Object.keys(s.flags)
    .filter((k) => k.startsWith('call_done:') && s.flags[k])
    .map((k) => k.slice('call_done:'.length));
  return {
    clues: [...s.clues],
    docs: [...s.docs],
    recordings: [...s.recordings],
    seen: [...s.seen],
    callsDone,
  };
}

export function serializeJournalSnapshot(s: GameState): string {
  return JSON.stringify(journalSnapshot(s));
}

export function parseJournalSnapshot(raw: unknown): JournalSnapshot | null {
  if (typeof raw !== 'string' || !raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<JournalSnapshot>;
    const arr = (v: unknown): string[] | null => (Array.isArray(v) && v.every((x) => typeof x === 'string') ? v : null);
    const clues = arr(parsed.clues);
    const docs = arr(parsed.docs);
    const recordings = arr(parsed.recordings);
    const seen = arr(parsed.seen);
    const callsDone = arr(parsed.callsDone);
    if (!clues || !docs || !recordings || !seen || !callsDone) return null;
    return { clues, docs, recordings, seen, callsDone };
  } catch {
    return null;
  }
}

const EMPTY_SNAPSHOT: JournalSnapshot = { clues: [], docs: [], recordings: [], seen: [], callsDone: [] };

function added(after: string[], before: string[]): string[] {
  const set = new Set(before);
  return after.filter((id) => !set.has(id));
}

export function ambientLogKey(night: number): string {
  return `ambient_log:${night}`;
}

export function parseAmbientLog(raw: unknown): string[] {
  if (typeof raw !== 'string' || !raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * Build the journal for `night`. `baseRaw` is the serialized snapshot taken at
 * the start of the night (missing on v4.2 saves: everything owned counts as new).
 */
export function buildNightJournal(s: GameState, night: number, baseRaw: unknown, ambientLog: string[] = [], presenceLog: string[] = []): NightJournal {
  const base = parseJournalSnapshot(baseRaw) ?? EMPTY_SNAPSHOT;
  const scheduled = Object.values(CALLS).filter((c) => c.night === night && !c.ambient);
  const ambientCalls = Object.values(CALLS).filter((c) => c.night === night && !!c.ambient);
  const callsHandled = scheduled.filter((c) => !!s.flags[`call_done:${c.id}`]).length;
  const ambientCallsHandled = ambientCalls.filter((c) => !!s.flags[`call_done:${c.id}`]).length;

  const clueIds = added(s.clues, base.clues);
  const objectTitles = added(s.seen, base.seen).map((id) => getInspect(id, s).title);
  const docIds = added(s.docs, base.docs);
  const recordingIds = added(s.recordings, base.recordings);

  // « Ce qui a échappé » : au plus 6 lignes, en gardant un aperçu des appels ET des documents.
  const missedCalls = scheduled
    .filter((c) => !s.flags[`call_done:${c.id}`])
    .map((c) => `${s.flags[`call_lost:${c.id}`] ? 'Appel perdu' : 'Appel non traité'} — ${c.label ?? c.from}`);
  const missedDocs: string[] = [];
  for (const doc of Object.values(DOCS)) {
    if (doc.night !== night || doc.secret) continue;
    if (s.flags[`doc_read:${doc.id}`]) continue;
    if (doc.requires && !s.flags[doc.requires]) continue;
    missedDocs.push(`Document non lu — ${doc.title}`);
  }
  const MAX_MISSED = 6;
  const missed: string[] = [...missedCalls.slice(0, 3)];
  if (missedCalls.length > 3) missed.push(`+ ${missedCalls.length - 3} autre${missedCalls.length > 4 ? 's' : ''} appel${missedCalls.length > 4 ? 's' : ''} non traité${missedCalls.length > 4 ? 's' : ''}`);
  const docsBudget = Math.max(0, MAX_MISSED - 1 - missed.length);
  const shownDocs = missedDocs.slice(0, docsBudget);
  missed.push(...shownDocs);
  const hiddenDocs = missedDocs.length - shownDocs.length;
  if (hiddenDocs > 0) {
    if (missed.length >= MAX_MISSED) missed.length = MAX_MISSED - 1;
    missed.push(`+ ${hiddenDocs} autre${hiddenDocs > 1 ? 's' : ''} détail${hiddenDocs > 1 ? 's' : ''} laissé${hiddenDocs > 1 ? 's' : ''} de côté`);
  }

  return {
    night,
    callsHandled,
    callsTotal: scheduled.length,
    ambientCallsHandled,
    clues: clueIds,
    objects: objectTitles,
    docs: docIds,
    recordings: recordingIds,
    ambient: [...ambientLog, ...presenceLog],
    missed,
  };
}

/** Titles for display, tolerant to unknown ids (future or removed content). */
export function journalClueTitles(j: NightJournal): string[] {
  return j.clues.map((id) => CLUES[id]?.title ?? id);
}

export function journalDocTitles(j: NightJournal): string[] {
  return j.docs.map((id) => DOCS[id]?.title ?? id);
}

export function journalRecordingTitles(j: NightJournal): string[] {
  return j.recordings.map((id) => RECORDINGS[id]?.title ?? id);
}
