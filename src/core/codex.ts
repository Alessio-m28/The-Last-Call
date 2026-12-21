/**
 * v5.0 — Dossier Bellgrave : calcul des découvertes.
 * Les découvertes viennent de toutes les sauvegardes, de la carrière, des fins
 * vues et d'un stockage persistant propre au dossier (tlc.codex.v1).
 */
import type { GameState } from './types';
import { CALLS, RECORDINGS } from '../data';
import { CLUES } from '../data/clues';
import { DOCS } from '../data/archives';
import { CODEX_CALLS, CODEX_CHARACTERS, CODEX_PLACES } from '../data/codex';
import { unlockedRooms } from './state';
import { canonicalProfileKey, getActiveProfileId, profileGet, profileKeys, profileSet } from './profile';
import { missedCluesForProfile } from './missed';
import { outgoingCluesForProfile, loadOutgoingStore } from './outgoing';
import { loadNight8State } from './night8';
import { loadNight0State } from './night0';
import { loadNight9State } from './night9';
import { loadNight10State } from './night10';
import { loadNight11State } from './night11';
import { loadSecondListenStore, SECOND_LISTEN_NOTABLE_CALLS } from './second-listen';

export const CODEX_STORAGE_KEY = 'tlc.codex.v1';
/** v5.2 — le plan interactif a été consulté (débloque le succès Cartographe). */
export const PLAN_STORAGE_KEY = 'tlc.codex.plan.v1';

export interface CodexStored {
  characters: string[];
  places: string[];
  calls: string[];
  clues: string[];
  recordings: string[];
  /** v5.2 — documents lus, affichés sur le plan de l'immeuble (hors total des entrées). */
  docs: string[];
}

export interface CodexDiscovery extends CodexStored {
  /** v6.3 — couches de la Deuxième écoute classées au Dossier (8 fiches). */
  layers: string[];
  /** Nombre total d'entrées découvertes, toutes sections confondues. */
  total: number;
}

export interface CodexInput {
  states?: GameState[];
  seenEndings?: string[];
  uniqueClues?: string[];
  stored?: Partial<CodexStored> | null;
}

export const CODEX_COUNTS = {
  characters: CODEX_CHARACTERS.length,
  places: CODEX_PLACES.length,
  calls: CODEX_CALLS.length,
  clues: Object.keys(CLUES).length,
  recordings: Object.keys(RECORDINGS).length,
  secondlisten: SECOND_LISTEN_NOTABLE_CALLS.length,
};

export const CODEX_TOTAL =
  CODEX_COUNTS.characters + CODEX_COUNTS.places + CODEX_COUNTS.calls + CODEX_COUNTS.clues + CODEX_COUNTS.recordings + CODEX_COUNTS.secondlisten;

export function emptyCodexStored(): CodexStored {
  return { characters: [], places: [], calls: [], clues: [], recordings: [], docs: [] };
}

export function normalizeCodexStored(raw: unknown): CodexStored {
  const out = emptyCodexStored();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as Partial<CodexStored>;
  const valid: Record<keyof CodexStored, Set<string>> = {
    characters: new Set(CODEX_CHARACTERS.map((c) => c.id)),
    places: new Set(CODEX_PLACES.map((p) => p.id)),
    calls: new Set(CODEX_CALLS.map((c) => c.id)),
    clues: new Set(Object.keys(CLUES)),
    recordings: new Set(Object.keys(RECORDINGS)),
    docs: new Set(Object.keys(DOCS)),
  };
  for (const key of Object.keys(out) as Array<keyof CodexStored>) {
    const seen = new Set<string>();
    const list = Array.isArray(r[key]) ? (r[key] as unknown[]) : [];
    for (const id of list) {
      if (typeof id !== 'string' || !valid[key].has(id) || seen.has(id)) continue;
      seen.add(id);
      out[key].push(id);
    }
  }
  return out;
}

export function parseCodexStored(raw: string | null | undefined): CodexStored {
  if (!raw) return emptyCodexStored();
  try {
    return normalizeCodexStored(JSON.parse(raw));
  } catch {
    return emptyCodexStored();
  }
}

export function loadCodexStored(): CodexStored {
  try {
    return parseCodexStored(profileGet(CODEX_STORAGE_KEY));
  } catch {
    return emptyCodexStored();
  }
}

export function saveCodexStored(stored: CodexStored): void {
  try {
    profileSet(CODEX_STORAGE_KEY, JSON.stringify(normalizeCodexStored(stored)));
  } catch {
    /* ignore */
  }
}

function uniq(list: Iterable<string>): string[] {
  return [...new Set(list)];
}

/**
 * Fusionne toutes les sources de progression. Une entrée reste découverte
 * d'une partie à l'autre ; une entrée jamais rencontrée reste inconnue.
 */
export function collectCodexDiscovery(input: CodexInput): CodexDiscovery {
  const states = input.states ?? [];
  const seenEndings = new Set(input.seenEndings ?? []);
  const flags = new Set<string>();
  const clues = new Set<string>(input.uniqueClues ?? []);
  // v5.4 — les indices gagnés par les appels manqués rejoignent le Dossier.
  let secondLayers: string[] = [];
  try {
    for (const id of missedCluesForProfile()) clues.add(id);
    // v5.7 — les indices gagnés par les appels sortants rejoignent le Dossier.
    for (const id of outgoingCluesForProfile()) clues.add(id);
    // v6.3 — les indices et couches de la Deuxième écoute rejoignent le Dossier.
    const sl = loadSecondListenStore();
    for (const id of sl.clues) clues.add(id);
    secondLayers = sl.revealed.filter((id) => (SECOND_LISTEN_NOTABLE_CALLS as readonly string[]).includes(id));
  } catch {
    /* stockage indisponible */
  }
  const recordings = new Set<string>();
  const docs = new Set<string>();
  const calls = new Set<string>();
  const rooms = new Set<string>();
  const texts: string[] = [];
  let hasState = false;

  for (const s of states) {
    if (!s || typeof s !== 'object') continue;
    hasState = true;
    for (const c of s.clues ?? []) clues.add(c);
    for (const r of s.recordings ?? []) recordings.add(r);
    for (const room of s.rooms ?? []) rooms.add(room);
    for (const room of unlockedRooms(s.night ?? 1)) rooms.add(room);
    for (const key of Object.keys(s.flags ?? {})) {
      if (!s.flags[key]) continue;
      flags.add(key);
      if (key.startsWith('call_done:')) calls.add(key.slice('call_done:'.length));
    }
    for (const e of s.endings ?? []) seenEndings.add(e);
    if (typeof s.flags?.__ending === 'string' && s.flags.__ending) seenEndings.add(s.flags.__ending);
    for (const d of s.docs ?? []) {
      texts.push(d);
      docs.add(d);
    }
    for (const m of s.mails ?? []) texts.push(m);
    for (const l of s.lines ?? []) texts.push(l);
    for (const n of s.notes ?? []) texts.push(n);
  }
  // Seuls les appels marquants du dossier sont listés.
  const notableCallIds = new Set(CODEX_CALLS.map((c) => c.id));
  for (const c of clues) if (!(c in CLUES)) clues.delete(c);
  for (const r of recordings) if (!(r in RECORDINGS)) recordings.delete(r);
  for (const c of calls) if (!(c in CALLS) && !notableCallIds.has(c)) calls.delete(c);
  for (const d of docs) if (!(d in DOCS)) docs.delete(d);

  const flagAny = (prefix: string) => [...flags].some((f) => f === prefix || f.startsWith(prefix));
  const hasText = (prefix: string) => texts.some((t) => t === prefix || t.startsWith(prefix));
  const ending = (id: string) => seenEndings.has(id);
  let n8Calls: string[] = [];
  let outCalled: string[] = [];
  let n0Calls: string[] = [];
  let n9Calls: string[] = [];
  let n9Clues: string[] = [];
  let n10Calls: string[] = [];
  let n10Clues: string[] = [];
  let n11Calls: string[] = [];
  let n11Clues: string[] = [];
  let n13Calls: string[] = [];
  let n13Clues: string[] = [];
  try {
    n8Calls = loadNight8State().callsDone;
    n0Calls = loadNight0State().callsDone;
    outCalled = loadOutgoingStore().called;
    const st9 = loadNight9State();
    n9Calls = st9.callsDone;
    n9Clues = st9.clues;
    const st10 = loadNight10State();
    n10Calls = st10.callsDone;
    n10Clues = st10.clues;
    const st11 = loadNight11State();
    n11Calls = st11.callsDone;
    n11Clues = st11.clues;
    // v6.4 — la nuit 13 rejoint le Dossier (lecture légère pour ne pas charger son contenu ici).
    const raw13 = profileGet('tlc.night13.v1');
    const st13 = raw13 ? (JSON.parse(raw13) as { callsDone?: unknown; clues?: unknown }) : null;
    n13Calls = Array.isArray(st13?.callsDone) ? (st13!.callsDone as string[]) : [];
    n13Clues = Array.isArray(st13?.clues) ? (st13!.clues as string[]) : [];
    for (const id of n13Clues) clues.add(id);
  } catch {
    /* stockage indisponible */
  }
  for (const c of [...n8Calls, ...n0Calls, ...n9Calls, ...n10Calls, ...n11Calls, ...n13Calls]) calls.add(c);

  const characters = new Set<string>();
  if (hasState || seenEndings.size > 0) characters.add('leo');
  if (
    flagAny('talked_ines') || flagAny('ines_') || flagAny('choice:ines') ||
    calls.has('n6_c02') || clues.has('ines_depart') || hasText('mail_ines')
  ) characters.add('ines');
  if (
    flagAny('talked_sonia') || flagAny('sonia_') ||
    calls.has('n4_c10') || clues.has('sonia_carnet') || clues.has('bande_sonia')
  ) characters.add('sonia');
  if (
    flagAny('talked_kessler') || flagAny('kessler_') || flagAny('choice:kessler') ||
    calls.has('n6_c01') || clues.has('kessler_sait') || clues.has('badge_continuite')
  ) characters.add('kessler');
  if (
    clues.has('voss_disparu') || clues.has('lettre_ilya') || clues.has('ilya_voix') ||
    recordings.has('rec_ilya_consigne') || recordings.has('rec_ilya_appel') || recordings.has('rec_ilya_fille') ||
    hasText('dossier_voss') || flagAny('ilya_') || calls.has('n6_c03')
  ) characters.add('ilya');
  if (
    ending('firstword') || ending('vigil') || ending('taken') ||
    clues.has('nora_vasseur') || clues.has('photo_mere') || clues.has('veilleuse_nom') || clues.has('ronde_silhouette') ||
    calls.has('n6_bonus_nora') || flagAny('lettre_nora')
  ) characters.add('nora');
  if (
    clues.has('ferrand_temoin') || calls.has('n6_c10') || calls.has('n2_c02') || hasText('mail_helene')
  ) characters.add('helene');
  if (
    clues.has('mme_fontaine_dcd') || clues.has('mme_fontaine_chat') ||
    calls.has('n3_c01') || recordings.has('rec_fontaine_2024') || recordings.has('rec_fontaine_2026')
  ) characters.add('adele');
  if (clues.has('milo_comptage') || calls.has('n3_c10')) characters.add('milo');
  if (clues.has('voiture_suture') || calls.has('n2_c10')) characters.add('yanis');
  if (clues.has('delcourt_2341') || calls.has('n1_c10')) characters.add('suzanne');
  if (calls.has('n1_c04')) characters.add('nadia');
  // v5.7 — personnages des appels sortants et de la nuit 8.
  if (outCalled.includes('out_commissariat') || flagAny('out_called:out_commissariat') || flags.has('track_closed:commissariat_2011')) characters.add('rondeau');
  if (recordings.has('rec_ilya_fille') || calls.has('n6_c03') || n8Calls.includes('n8_c03')) characters.add('maelle');
  if (n8Calls.includes('n8_c01') || ending('dernier_operateur')) characters.add('technicien');
  if (n8Calls.includes('n8_c04') || n8Calls.includes('n8_c06') || n8Calls.includes('n8_c08')) characters.add('voix_standard');
  // v5.8 — personnages et lieux de la nuit 9 « Le fil ».
  if (n9Calls.includes('n9_c02') || n9Calls.includes('n9_c04') || n9Clues.includes('n9_voix_claire') || ending('le_fil')) characters.add('claire');
  if (n9Calls.includes('n9_c01') || ending('le_fil')) characters.add('ligne_controle');
  if (n9Calls.includes('n9_c03') || n9Clues.includes('n9_carton_2011')) characters.add('archiviste_nuit');
  if (n9Calls.includes('n9_c06') || n9Calls.includes('n9_c08') || ending('le_fil')) characters.add('standard_secours');
  // v5.9 — personnages et lieux de la nuit 10 « L'émetteur ».
  if (n10Calls.includes('n10_c01') || n10Calls.includes('n10_c09') || ending('l_emetteur')) characters.add('emetteur');
  if (n10Calls.includes('n10_c05') || n10Calls.includes('n10_c08') || n10Clues.includes('n10_nora_emission') || ending('l_emetteur')) characters.add('nora_emission');
  if (n10Calls.includes('n10_c07') || n10Clues.includes('n10_verite_suture') || ending('l_emetteur')) characters.add('directeur_suture');
  if (n10Calls.includes('n10_c03') || n10Clues.includes('n10_antenne_relais')) characters.add('antenniste');
  // v6.0 — personnages et lieux de la nuit 11 « La dernière nuit ».
  if (n11Calls.includes('n11_c09') || n11Clues.includes('n11_nom_dit') || ending('la_derniere_nuit') || ending('aube_claire')) characters.add('nora_derniere_ligne');
  if (n11Calls.includes('n11_c01') || n11Calls.includes('n11_c05') || n11Clues.includes('n11_ilya_passe') || ending('la_derniere_nuit') || ending('aube_claire')) characters.add('leo_derniere_nuit');

  const places = new Set<string>(rooms);
  // v5.7 — lieux des appels sortants et de la nuit 8.
  if (outCalled.includes('out_commissariat') || flagAny('out_called:out_commissariat') || flags.has('track_closed:commissariat_2011')) places.add('commissariat');
  if (n8Calls.includes('n8_c02') || n8Calls.includes('n8_c01') || ending('dernier_operateur')) places.add('parking');
  if (n8Calls.includes('n8_c06') || n8Calls.includes('n8_c08') || n0Calls.includes('n0_c04') || ending('premier_appel')) places.add('standard_1974');
  if (n9Calls.includes('n9_c02') || n9Calls.includes('n9_c04') || ending('le_fil')) places.add('archives_municipales');
  if (n9Calls.includes('n9_c03') || ending('le_fil')) places.add('depot_suture');
  if (n9Calls.includes('n9_c06') || n9Calls.includes('n9_c08') || ending('le_fil')) places.add('salle_fil');
  if (n10Calls.includes('n10_c03') || n10Calls.includes('n10_c01') || ending('l_emetteur')) places.add('antenne_bellgrave');
  if (n10Calls.includes('n10_c01') || n10Calls.includes('n10_c06') || ending('l_emetteur')) places.add('studio_044');
  if (n10Calls.includes('n10_c03') || n10Calls.includes('n10_c08') || ending('l_emetteur')) places.add('relais_mireval');
  if (n11Calls.includes('n11_c01') || n11Clues.includes('n11_dossier_final') || ending('la_derniere_nuit') || ending('aube_claire')) places.add('hall_derniere_nuit');
  if (n11Calls.includes('n11_c07') || n11Calls.includes('n11_c08') || n11Clues.includes('n11_nuit_incendie') || ending('aube_claire')) places.add('cage_tilleuls_2011');
  // v6.4 — lieux de la nuit 13 « La relève ».
  if (n13Calls.includes('n13_c01') || n13Calls.includes('n13_c04') || n13Calls.includes('n13_c06') || n13Clues.includes('n13_voix_poste15') || ending('relais_tenu') || ending('fil_repare')) places.add('poste_15');
  if (n13Calls.includes('n13_c03') || n13Calls.includes('n13_c05') || n13Clues.includes('n13_tilleuls_relais') || ending('relais_tenu') || ending('fil_repare')) places.add('quai_relève');

  const stored = normalizeCodexStored(input.stored);
  const mergedClues = uniq([...clues, ...stored.clues]);
  const mergedRecordings = uniq([...recordings, ...stored.recordings]);
  const mergedCalls = uniq([...calls].filter((c) => notableCallIds.has(c)).concat(stored.calls.filter((c) => notableCallIds.has(c))));
  const mergedCharacters = uniq([...characters, ...stored.characters]);
  const mergedPlaces = uniq([...places, ...stored.places]);
  const mergedDocs = uniq([...docs, ...stored.docs].filter((d) => d in DOCS));

  const discovery: CodexDiscovery = {
    characters: mergedCharacters,
    places: mergedPlaces,
    calls: mergedCalls,
    clues: mergedClues,
    recordings: mergedRecordings,
    docs: mergedDocs,
    layers: uniq(secondLayers),
    total: 0,
  };
  discovery.total =
    discovery.characters.length +
    discovery.places.length +
    discovery.calls.length +
    discovery.clues.length +
    discovery.recordings.length +
    discovery.layers.length;
  return discovery;
}

/** Convertit une découverte en stockage persistant (sans champ total). */
export function discoveryToStored(d: CodexStored): CodexStored {
  return {
    characters: [...d.characters],
    places: [...d.places],
    calls: [...d.calls],
    clues: [...d.clues],
    recordings: [...d.recordings],
    docs: [...(d.docs ?? [])],
  };
}

/** Sauvegarde les découvertes d'une partie dans le dossier persistant. */
export function persistCodexDiscovery(d: CodexDiscovery): void {
  saveCodexStored(discoveryToStored(d));
}

/** Modèle d'affichage d'une fiche : trouvée ou floutée. */
export function codexCardModel(found: boolean, index: number): { found: boolean; blurred: boolean; title: string; key: string } {
  return {
    found,
    blurred: !found,
    title: found ? 'Découverte' : 'Entrée non découverte',
    key: found ? `found-${index}` : `hidden-${index}`,
  };
}

/** v5.2 — marque le plan consulté et débloque le succès Cartographe immédiatement. */
export function markPlanVisited(): void {
  try {
    profileSet(PLAN_STORAGE_KEY, '1');
    const raw = profileGet('tlc.achievements');
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    const arr = Array.isArray(list) ? (list as string[]) : [];
    if (!arr.includes('dossier_cartographer')) {
      arr.push('dossier_cartographer');
      profileSet('tlc.achievements', JSON.stringify(arr));
    }
  } catch {
    /* ignore */
  }
}

export function planVisited(): boolean {
  try {
    return typeof localStorage !== 'undefined' && profileGet(PLAN_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

/** Rassemble les sauvegardes locales lisibles (miroir localStorage). */
export function readLocalSaveStates(): GameState[] {
  const out: GameState[] = [];
  try {
    const id = getActiveProfileId();
    for (const key of profileKeys(id)) {
      if (!canonicalProfileKey(key, id).startsWith('tlc.save.')) continue;
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      try {
        const rec = JSON.parse(raw) as { state?: GameState };
        if (rec && rec.state && typeof rec.state === 'object' && Array.isArray(rec.state.clues)) out.push(rec.state);
      } catch {
        /* ignore une sauvegarde illisible */
      }
    }
  } catch {
    /* ignore */
  }
  return out;
}
