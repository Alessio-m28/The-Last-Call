/**
 * v6.4 — PLATEAU D'ENQUÊTE : disposition, zoom, thèmes et succès.
 *
 * Sauvegarde par profil dans `tlc.plateau.v1` : positions des fiches sur le
 * liège, zoom, déplacement (pan), thème sélectionné et indicateurs de succès.
 * Module pur et testable, disponible hors ligne (précaché avec le Dossier).
 */
import { getActiveProfileId, profileGetFor, profileSetFor, type ProfileId } from './profile';
import { CLUES } from '../data/clues';

export const PLATEAU_STORAGE_KEY = 'tlc.plateau.v1';
export const PLATEAU_VERSION = 1 as const;
export const PLATEAU_THEMES = ['origine', 'voix', 'lignes', 'suture', 'releve'] as const;
export type PlateauThemeId = (typeof PLATEAU_THEMES)[number];
export type PlateauThemeFilter = 'all' | PlateauThemeId;

export const PLATEAU_THEME_LABELS: Record<PlateauThemeFilter, { fr: string; en: string }> = {
  all: { fr: 'Tous les thèmes', en: 'All themes' },
  origine: { fr: 'Origine & 2011', en: 'Origin & 2011' },
  voix: { fr: 'Voix & 2e écoute', en: 'Voice & 2nd listen' },
  lignes: { fr: 'Lignes & standard', en: 'Lines & switchboard' },
  suture: { fr: 'SUTURE & archives', en: 'SUTURE & case files' },
  releve: { fr: 'Relève & nuit 13', en: 'Relief & Night 13' },
};

/** Regroupement par thème : déterministe à partir de l'identifiant de l'indice. */
export function clueTheme(id: string): PlateauThemeId {
  if (id.startsWith('n13_')) return 'releve';
  if (id.startsWith('sl_') || /voix|nora|ilya|maelle|helene|milo|enfant|fontaine|delcourt|greve|priere|berthe|sonia/.test(id)) return 'voix';
  if (/suture|kessler|ferrand|patrimoine|dossier|archive|bande|registre|cam|photo|presse|rapport|carton|suture/.test(id)) return 'suture';
  if (/ligne|standard|central|souterrain|cabine|poste|fils?|cable|frequence|emetteur|antenne|relais|porteuse|console|batie|compteur|cadran/.test(id)) return 'lignes';
  return 'origine';
}

export function groupCluesByTheme(ids: string[]): Record<PlateauThemeId, string[]> {
  const out: Record<PlateauThemeId, string[]> = { origine: [], voix: [], lignes: [], suture: [], releve: [] };
  for (const id of ids) out[clueTheme(id)].push(id);
  return out;
}

export interface PlateauPoint {
  x: number;
  y: number;
}

export interface PlateauState {
  version: 1;
  /** Positions sauvegardées des fiches (coordonnées du liège, non zoomées). */
  positions: Record<string, PlateauPoint>;
  zoom: number;
  panX: number;
  panY: number;
  theme: PlateauThemeFilter;
  moved: boolean;
  zoomed: boolean;
  themed: boolean;
  doubtCorrected: boolean;
  updatedAt: number;
}

export const PLATEAU_ZOOM_MIN = 0.6;
export const PLATEAU_ZOOM_MAX = 1.8;
export const PLATEAU_CARD_W = 186;
export const PLATEAU_CARD_H = 98;
export const PLATEAU_COL_W = 312;

export function emptyPlateauState(): PlateauState {
  return {
    version: 1,
    positions: {},
    zoom: 1,
    panX: 0,
    panY: 0,
    theme: 'all',
    moved: false,
    zoomed: false,
    themed: false,
    doubtCorrected: false,
    updatedAt: 0,
  };
}

const clamp = (n: number, min: number, max: number): number => Math.max(min, Math.min(max, n));

export function clampZoom(z: number): number {
  if (!Number.isFinite(z)) return 1;
  return Math.round(clamp(z, PLATEAU_ZOOM_MIN, PLATEAU_ZOOM_MAX) * 100) / 100;
}

export function clampPan(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.round(clamp(n, -1800, 1800));
}

export function normalizePlateauState(raw: unknown): PlateauState {
  const out = emptyPlateauState();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<PlateauState>;
  if (r.positions && typeof r.positions === 'object') {
    for (const [id, p] of Object.entries(r.positions)) {
      if (!(id in CLUES) || !p || typeof p !== 'object') continue;
      const x = Number((p as PlateauPoint).x);
      const y = Number((p as PlateauPoint).y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      out.positions[id] = { x: Math.round(clamp(x, 0, 2600)), y: Math.round(clamp(y, 0, 2200)) };
    }
  }
  out.zoom = clampZoom(typeof r.zoom === 'number' ? r.zoom : 1);
  out.panX = clampPan(typeof r.panX === 'number' ? r.panX : 0);
  out.panY = clampPan(typeof r.panY === 'number' ? r.panY : 0);
  out.theme = (['all', ...PLATEAU_THEMES] as string[]).includes(r.theme as string) ? (r.theme as PlateauThemeFilter) : 'all';
  out.moved = r.moved === true || Object.keys(out.positions).length > 0;
  out.zoomed = r.zoomed === true || out.zoom !== 1;
  out.themed = r.themed === true || out.theme !== 'all';
  out.doubtCorrected = r.doubtCorrected === true;
  out.updatedAt = typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? r.updatedAt : 0;
  return out;
}

export function loadPlateauState(profileId: ProfileId = getActiveProfileId()): PlateauState {
  try {
    const raw = profileGetFor(profileId, PLATEAU_STORAGE_KEY);
    return normalizePlateauState(raw ? JSON.parse(raw) : null);
  } catch {
    return emptyPlateauState();
  }
}

export function savePlateauState(state: PlateauState, profileId: ProfileId = getActiveProfileId()): PlateauState {
  const next = normalizePlateauState({ ...state, version: PLATEAU_VERSION, updatedAt: Date.now() });
  try {
    profileSetFor(profileId, PLATEAU_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* stockage indisponible */
  }
  return next;
}

/** Position par défaut d'une fiche : colonnes par thème, puis lignes. */
export function defaultCardPosition(id: string, indexInTheme: number, themeIndex: number): PlateauPoint {
  return { x: 24 + themeIndex * PLATEAU_COL_W, y: 58 + indexInTheme * 112 };
}

export function cardPosition(state: PlateauState, id: string, fallback: PlateauPoint): PlateauPoint {
  return state.positions[id] ?? fallback;
}

export function setCardPosition(state: PlateauState, id: string, x: number, y: number): PlateauState {
  state.positions[id] = { x: Math.round(clamp(x, 0, 2600)), y: Math.round(clamp(y, 0, 2200)) };
  state.moved = true;
  return state;
}

export function setPlateauViewport(state: PlateauState, zoom: number, panX: number, panY: number): PlateauState {
  state.zoom = clampZoom(zoom);
  state.panX = clampPan(panX);
  state.panY = clampPan(panY);
  if (state.zoom !== 1) state.zoomed = true;
  if (state.panX !== 0 || state.panY !== 0) state.moved = true;
  return state;
}

export function setPlateauTheme(state: PlateauState, theme: PlateauThemeFilter): PlateauState {
  state.theme = (['all', ...PLATEAU_THEMES] as string[]).includes(theme) ? theme : 'all';
  if (state.theme !== 'all') state.themed = true;
  return state;
}

export function markPlateauDoubtCorrected(state: PlateauState): PlateauState {
  state.doubtCorrected = true;
  return state;
}

export function resetPlateauLayout(state: PlateauState): PlateauState {
  state.positions = {};
  state.zoom = 1;
  state.panX = 0;
  state.panY = 0;
  state.theme = 'all';
  return state;
}

export const PLATEAU_ACHIEVEMENT_IDS = ['pl_zoom', 'pl_layout', 'pl_theme', 'doute_corrige'] as const;

export function plateauAchievementIds(state: PlateauState, night13DoubtCorrected = false): string[] {
  const ids: string[] = [];
  if (state.zoomed || state.moved) ids.push('pl_zoom');
  if (Object.keys(state.positions).length > 0) ids.push('pl_layout');
  if (state.themed) ids.push('pl_theme');
  if (state.doubtCorrected || night13DoubtCorrected) ids.push('doute_corrige');
  return ids;
}

/** Enregistre l'état et renvoie les succès du plateau à débloquer. */
export function recordPlateau(
  state: PlateauState,
  opts: { save?: boolean; night13DoubtCorrected?: boolean } = {},
): string[] {
  const saved = opts.save === false ? normalizePlateauState(state) : savePlateauState(state);
  return plateauAchievementIds(saved, opts.night13DoubtCorrected === true);
}
