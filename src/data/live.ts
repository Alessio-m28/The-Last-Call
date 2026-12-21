/**
 * v5.2 — PLUS RAPIDE, PLUS PROFOND : registre de données paresseux.
 *
 * Le premier écran (menu) n'importe aucun gros bloc de données. Les modules
 * d'écran et le moteur lisent les liaisons vivantes ci-dessous ; elles sont
 * remplies par `ensureCoreData()` (fin de nuit, archives, dialogues, etc.),
 * `loadNightCalls(n)` (appels d'une seule nuit, découpés en chunks séparés)
 * et `ensureAllCalls()` (Dossier, galerie, rejouer).
 *
 * Les validations Node appellent `ensureAllData()` avant de tester les modules
 * qui dépendent de ces liaisons.
 */
import type {
  CallDef,
  CinematicDef,
  DocDef,
  EndingDef,
  GameState,
  MailDef,
  MonitorLineDef,
  NightDef,
  RecordingDef,
} from '../core/types';
import type { ConvoDef } from './convos';
import type { InterludeDef } from './interludes';
import type { InspectDef } from './inspect';
import type { AchievementDef } from './achievements';
import type { PostludeDef } from './postludes';
import type { ClueDef } from './clues';
import type { CodexCall, CodexCharacter, CodexPlace } from './codex';
import type { ComparePair } from './archives';

export let CALLS: Record<string, CallDef> = {};
export let DOCS: Record<string, DocDef> = {};
export let RECORDINGS: Record<string, RecordingDef> = {};
export let MAILS: Record<string, MailDef> = {};
export let MONITOR_LINES: MonitorLineDef[] = [];
export let COMPARE_PAIRS: ComparePair[] = [];
export let CINEMATICS: Record<string, CinematicDef> = {};
export let CONVOS: Record<string, ConvoDef> = {};
export let ENDINGS: Record<string, EndingDef> = {};
export let INTERLUDES: Record<string, InterludeDef> = {};
export let INTERLUDE_ORDER: string[] = [];
export let NIGHTS: NightDef[] = [];
export let CLUES: Record<string, ClueDef> = {};
export let SECRET_REQUIRED: string[] = [];
export let POSTLUDES: Record<string, PostludeDef> = {};
export let ACHIEVEMENTS: AchievementDef[] = [];
export let CODEX_CHARACTERS: CodexCharacter[] = [];
export let CODEX_PLACES: CodexPlace[] = [];
export let CODEX_CALLS: CodexCall[] = [];

let convoFn: ((who: string, state: GameState) => string | null) | null = null;
let inspectFn: ((id: string, state: GameState) => InspectDef) | null = null;

/** Dialogue disponible pour un personnage (wrapper chargé avec les données de base). */
export function getConvoFor(who: string, state: GameState): string | null {
  return convoFn ? convoFn(who, state) : null;
}

/** Objet examinable (wrapper chargé avec les données de base). */
export function getInspect(id: string, state: GameState): InspectDef {
  return inspectFn ? inspectFn(id, state) : { title: id, text: `Objet « ${id} »` };
}

let corePromise: Promise<void> | null = null;
let allCallsPromise: Promise<void> | null = null;
const loadedNights = new Set<number>();
const nightPromises = new Map<number, Promise<void>>();
let extraPromise: Promise<void> | null = null;
let optionalPromise: Promise<void> | null = null;
let missedPromise: Promise<void> | null = null;

/** v5.4 — les six appels manqués (récupérables dans le Dossier). */
async function loadMissedCalls(): Promise<void> {
  if (!missedPromise) {
    missedPromise = (async () => {
      const missed = await import('./calls/missed');
      mergeCalls(missed.MISSED_CALLS);
    })();
  }
  await missedPromise;
}

function mergeCalls(list: CallDef[]): void {
  for (const c of list) CALLS[c.id] = c;
}

/** v5.2 — appels transverses (ambiance, bonus, secrets) chargés avec la première nuit. */
async function loadExtraCalls(): Promise<void> {
  if (!extraPromise) {
    extraPromise = (async () => {
      const [extra, secrets] = await Promise.all([import('./calls/extra'), import('./calls/secrets')]);
      mergeCalls(extra.EXTRA_CALLS);
      mergeCalls(secrets.SECRET_CALLS);
    })();
  }
  await extraPromise;
}

/** v5.1 — les cinq appels optionnels (ligne 2) sont chargés avec la nuit 2. */
async function loadOptionalCalls(): Promise<void> {
  if (!optionalPromise) {
    optionalPromise = (async () => {
      const optional = await import('./calls/optional');
      mergeCalls(optional.OPTIONAL_CALLS);
    })();
  }
  await optionalPromise;
}

const NIGHT_CALL_LOADERS: Record<number, () => Promise<{ default?: unknown } & Record<string, unknown>>> = {
  1: () => import('./calls/night1'),
  2: () => import('./calls/night2'),
  3: () => import('./calls/night3'),
  4: () => import('./calls/night4'),
  5: () => import('./calls/night5'),
  6: () => import('./calls/night6'),
  7: () => import('./calls/night7'),
};

function nightExport(list: Record<string, unknown>, night: number): CallDef[] {
  const key = `NIGHT${night}_CALLS`;
  const direct = list[key];
  if (Array.isArray(direct)) return direct as CallDef[];
  for (const value of Object.values(list)) {
    if (Array.isArray(value)) return value as CallDef[];
  }
  return [];
}

/**
 * Charge les appels d'une seule nuit. Le chunk de la nuit suivante peut être
 * préchargé pendant un interlude via `preloadNightCalls`.
 */
export async function loadNightCalls(night: number): Promise<void> {
  if (night < 1 || night > 7) return;
  if (loadedNights.has(night)) return;
  const pending = nightPromises.get(night);
  if (pending) {
    await pending;
    return;
  }
  const p = (async () => {
    const mod = (await NIGHT_CALL_LOADERS[night]()) as Record<string, unknown>;
    mergeCalls(nightExport(mod, night));
    if (night === 1) await loadExtraCalls();
    if (night >= 2 && night <= 6) await loadOptionalCalls();
    await loadMissedCalls();
    loadedNights.add(night);
  })().catch((err) => {
    nightPromises.delete(night);
    throw err;
  });
  nightPromises.set(night, p);
  await p;
}

/** Précharge une nuit en arrière-plan (sans bloquer l'appelant). */
export function preloadNightCalls(night: number): Promise<void> {
  return loadNightCalls(night).catch(() => undefined);
}

export function nightCallsLoaded(night: number): boolean {
  return loadedNights.has(night);
}

export function loadedNightList(): number[] {
  return [...loadedNights].sort((a, b) => a - b);
}

/** Charge tous les appels (Dossier, rejouer, validations). */
export async function ensureAllCalls(): Promise<void> {
  if (!allCallsPromise) {
    allCallsPromise = (async () => {
      await Promise.all([
        loadNightCalls(1),
        loadNightCalls(2),
        loadNightCalls(3),
        loadNightCalls(4),
        loadNightCalls(5),
        loadNightCalls(6),
        loadNightCalls(7),
      ]);
    })();
  }
  await allCallsPromise;
}

/** Données communes à tous les écrans de jeu et au menu (hors appels par nuit). */
export async function ensureCoreData(): Promise<void> {
  if (!corePromise) {
    corePromise = (async () => {
      const [arch, cine, cine7, cine0, cine8, cine9, cine10, cine11, conv, end, inter, nights, clues, post, insp, ach] = await Promise.all([
        import('./archives'),
        import('./cinematics'),
        import('./cinematics7'),
        import('./night0'),
        import('./night8'),
        import('./night9'),
        import('./night10'),
        import('./night11'),
        import('./convos'),
        import('./endings'),
        import('./interludes'),
        import('./nights'),
        import('./clues'),
        import('./postludes'),
        import('./inspect'),
        import('./achievements'),
      ]);
      DOCS = arch.DOCS;
      RECORDINGS = arch.RECORDINGS;
      MAILS = arch.MAILS;
      MONITOR_LINES = arch.MONITOR_LINES;
      COMPARE_PAIRS = arch.COMPARE_PAIRS;
      CINEMATICS = { ...cine.CINEMATICS, ...cine7.NIGHT7_CINEMATICS, ...cine0.NIGHT0_CINEMATICS, ...cine8.NIGHT8_CINEMATICS, ...cine9.NIGHT9_CINEMATICS, ...cine10.NIGHT10_CINEMATICS, ...cine11.NIGHT11_CINEMATICS };
      CONVOS = conv.CONVOS;
      convoFn = conv.getConvoFor;
      ENDINGS = end.ENDINGS;
      INTERLUDES = inter.INTERLUDES;
      INTERLUDE_ORDER = inter.INTERLUDE_ORDER;
      NIGHTS = nights.NIGHTS;
      CLUES = clues.CLUES;
      SECRET_REQUIRED = clues.SECRET_REQUIRED;
      POSTLUDES = post.POSTLUDES;
      inspectFn = insp.getInspect;
      ACHIEVEMENTS = ach.ACHIEVEMENTS;
    })();
  }
  await corePromise;
}

/** Données de base + appels de la nuit en cours. */
export async function ensureGameData(night: number): Promise<void> {
  await Promise.all([ensureCoreData(), loadNightCalls(night)]);
}

/** Données de base + tous les appels (galerie, succès, rejouer, Dossier). */
export async function ensureAllData(): Promise<void> {
  await Promise.all([ensureCoreData(), ensureAllCalls()]);
}

/** Dossier : en plus des données de base, charge le bloc codex (chunk dédié). */
export async function ensureDossierData(): Promise<{ codex: typeof import('./codex') }> {
  const [codex] = await Promise.all([import('./codex'), ensureAllCalls(), ensureCoreData()]);
  CODEX_CHARACTERS = codex.CODEX_CHARACTERS;
  CODEX_PLACES = codex.CODEX_PLACES;
  CODEX_CALLS = codex.CODEX_CALLS;
  return { codex };
}
