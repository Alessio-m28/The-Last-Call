/**
 * v5.5 — LA BOUCLE : complétion globale d'un profil.
 * Lecture pure du stockage du profil, sans charger les gros blocs de données.
 */
import { getActiveProfileId, profileGetFor, type ProfileId } from './profile';
import { META } from '../data/meta';

export const COMPLETION_TOTALS = {
  endings: META.endings,
  clues: META.clues,
  docs: 20,
  anomalies: 21,
  achievements: META.achievements,
} as const;

export interface CompletionBreakdown {
  endings: number;
  clues: number;
  docs: number;
  anomalies: number;
  achievements: number;
  overall: number;
}

function json(id: ProfileId, key: string): Record<string, unknown> {
  try {
    const raw = profileGetFor(id, key);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function strList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string' && !!x) : [];
}

export function completionPercent(counts: Omit<CompletionBreakdown, 'overall'>, totals: typeof COMPLETION_TOTALS = COMPLETION_TOTALS): number {
  const parts: Array<[number, number]> = [
    [counts.endings, totals.endings],
    [counts.clues, totals.clues],
    [counts.docs, totals.docs],
    [counts.anomalies, totals.anomalies],
    [counts.achievements, totals.achievements],
  ];
  const sum = parts.reduce((acc, [found, total]) => acc + (total > 0 ? Math.min(Math.max(found, 0), total) / total : 0), 0);
  return Math.round((sum / parts.length) * 100);
}

export function profileCompletion(id: ProfileId = getActiveProfileId()): CompletionBreakdown {
  const career = json(id, 'tlc.career.v1');
  const codex = json(id, 'tlc.codex.v1');
  const missed = json(id, 'tlc.missed.v1');
  const second = json(id, 'tlc.secondeecoute.v1');
  const endings = new Set<string>();
  try {
    const raw = profileGetFor(id, 'tlc.endings');
    for (const e of strList(raw ? JSON.parse(raw) : [])) endings.add(e);
  } catch {
    /* ignore */
  }
  for (const rec of Array.isArray(career.endingRecords) ? career.endingRecords : []) {
    if (rec && typeof rec === 'object' && typeof (rec as { id?: unknown }).id === 'string') endings.add((rec as { id: string }).id);
  }
  const clues = new Set([...strList(career.uniqueClues), ...strList(codex.clues), ...strList(missed.clues), ...strList(second.clues)]);
  const docs = new Set(strList(codex.docs));
  const anomaliesRaw = (() => {
    try {
      const raw = profileGetFor(id, 'tlc.anomalies.v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  })();
  const anomalies = new Set(Array.isArray(anomaliesRaw) ? anomaliesRaw.map((e) => (e && typeof e === 'object' ? String((e as { id?: unknown }).id ?? '') : '')).filter(Boolean) : []);
  const achievements = new Set<string>();
  try {
    const raw = profileGetFor(id, 'tlc.achievements');
    for (const a of strList(raw ? JSON.parse(raw) : [])) achievements.add(a);
  } catch {
    /* ignore */
  }
  const counts = {
    endings: Math.min(endings.size, COMPLETION_TOTALS.endings),
    clues: Math.min(clues.size, COMPLETION_TOTALS.clues),
    docs: Math.min(docs.size, COMPLETION_TOTALS.docs),
    anomalies: Math.min(anomalies.size, COMPLETION_TOTALS.anomalies),
    achievements: Math.min(achievements.size, COMPLETION_TOTALS.achievements),
  };
  return { ...counts, overall: completionPercent(counts) };
}
