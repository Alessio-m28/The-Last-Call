/**
 * v5.2 — plan interactif du Dossier Bellgrave.
 *
 * Décrit l'immeuble par étage et par pièce, et associe chaque appel, indice,
 * document et bande à la pièce où il se trouve. Module pur (testable dans Node) :
 * le rendu vit dans src/ui/plan.ts.
 */
import { CLUES } from '../data/clues';
import { DOCS, RECORDINGS } from '../data/archives';
import { CODEX_CALLS, CODEX_PLACES } from '../data/codex';

export type MapKind = 'calls' | 'clues' | 'docs' | 'recordings';
export const MAP_KINDS: MapKind[] = ['calls', 'clues', 'docs', 'recordings'];

export interface MapRoomDef {
  id: string;
  name: string;
  nameEn: string;
  note: string;
  noteEn: string;
  /** Position dans la grille du plan (1-indexée). */
  x: number;
  y: number;
  w: number;
  h: number;
  floor: string;
}

export interface MapFloorDef {
  id: string;
  label: string;
  labelEn: string;
  order: number;
  rooms: MapRoomDef[];
}

export const MAP_FLOORS: MapFloorDef[] = [
  {
    id: 'n2',
    label: 'Niveau 2 — toit & cage d’escalier',
    labelEn: 'Level 2 — roof & stairwell',
    order: 2,
    rooms: [
      {
        id: 'cage',
        name: 'Cage d’escalier',
        nameEn: 'Stairwell',
        note: 'Treize marches, une lucarne pâle, le badge de la continuité.',
        noteEn: 'Thirteen steps, a pale skylight, the continuity badge.',
        x: 1, y: 1, w: 2, h: 3, floor: 'n2',
      },
      {
        id: 'toit',
        name: 'Toit',
        nameEn: 'Roof',
        note: 'L’antenne et le vieux standard de 1974, sous la neige de la nuit blanche.',
        noteEn: 'The antenna and the old 1974 switchboard, under the white-night snow.',
        x: 3, y: 1, w: 2, h: 3, floor: 'n2',
      },
    ],
  },
  {
    id: 'n1',
    label: 'Niveau 1 — opérations',
    labelEn: 'Level 1 — operations',
    order: 1,
    rooms: [
      {
        id: 'bureau',
        name: 'Bureau du superviseur',
        nameEn: 'Supervisor’s office',
        note: 'Kessler, les plannings et les dossiers qu’on ne rouvre pas.',
        noteEn: 'Kessler, the rosters and the files nobody reopens.',
        x: 1, y: 1, w: 2, h: 1, floor: 'n1',
      },
      {
        id: 'salle',
        name: 'Salle des opérateurs',
        nameEn: 'Operators’ room',
        note: 'Poste 04, téléphone noir, ligne 0.',
        noteEn: 'Desk 04, black phone, line 0.',
        x: 3, y: 1, w: 2, h: 2, floor: 'n1',
      },
      {
        id: 'couloir',
        name: 'Couloir',
        nameEn: 'Corridor',
        note: 'La buée porte un prénom quand la silhouette passe.',
        noteEn: 'The fog on the glass spells a name when the figure walks by.',
        x: 1, y: 2, w: 2, h: 1, floor: 'n1',
      },
      {
        id: 'palier',
        name: 'Palier de l’ascenseur',
        nameEn: 'Lift landing',
        note: 'L’ascenseur s’arrête à des étages qui n’existent pas.',
        noteEn: 'The lift stops at floors that do not exist.',
        x: 1, y: 3, w: 1, h: 1, floor: 'n1',
      },
      {
        id: 'vestiaire',
        name: 'Vestiaire',
        nameEn: 'Lockers',
        note: 'Casiers, badges et manteaux de nuit.',
        noteEn: 'Lockers, badges and night coats.',
        x: 2, y: 3, w: 1, h: 1, floor: 'n1',
      },
      {
        id: 'surveillance',
        name: 'Salle de surveillance',
        nameEn: 'Surveillance room',
        note: 'Caméras, banc d’écoute et magnétophones.',
        noteEn: 'Cameras, listening desk and tape recorders.',
        x: 3, y: 3, w: 2, h: 1, floor: 'n1',
      },
      {
        id: 'sanitaires',
        name: 'Sanitaires',
        nameEn: 'Washroom',
        note: 'Le miroir se couvre de buée même quand l’eau ne coule pas.',
        noteEn: 'The mirror fogs up even when the water is off.',
        x: 1, y: 4, w: 1, h: 1, floor: 'n1',
      },
      {
        id: 'repos',
        name: 'Salle de repos',
        nameEn: 'Break room',
        note: 'Le canapé, la table et la photo de Nora.',
        noteEn: 'The sofa, the table and Nora’s photograph.',
        x: 2, y: 4, w: 2, h: 1, floor: 'n1',
      },
    ],
  },
  {
    id: 'n0',
    label: 'Niveau 0 — accueil',
    labelEn: 'Level 0 — lobby',
    order: 0,
    rooms: [
      {
        id: 'accueil',
        name: 'Accueil',
        nameEn: 'Lobby',
        note: 'Entre la baie vitrée et le comptoir de garde.',
        noteEn: 'Between the glass bay and the guard desk.',
        x: 1, y: 1, w: 4, h: 2, floor: 'n0',
      },
    ],
  },
  {
    id: 'n-1',
    label: 'Niveau −1 — archives & technique',
    labelEn: 'Level −1 — archives & technical',
    order: -1,
    rooms: [
      {
        id: 'archives',
        name: 'Archives',
        nameEn: 'Archives',
        note: 'Rayonnages, dossiers RH et registres d’appels.',
        noteEn: 'Shelves, staff files and call registers.',
        x: 1, y: 1, w: 2, h: 2, floor: 'n-1',
      },
      {
        id: 'technique',
        name: 'Local technique',
        nameEn: 'Technical room',
        note: 'La ligne 0 aboutit ici, sur un téléphone noir.',
        noteEn: 'Line 0 ends here, on a black phone.',
        x: 3, y: 1, w: 2, h: 2, floor: 'n-1',
      },
    ],
  },
  {
    id: 'n-2',
    label: 'Niveau −2 — réserve du sous-sol',
    labelEn: 'Level −2 — basement store',
    order: -2,
    rooms: [
      {
        id: 'sous_sol',
        name: 'Réserve du sous-sol',
        nameEn: 'Basement store',
        note: 'L’ancien central de la ville et les caisses de SUTURE.',
        noteEn: 'The city’s old switchboard and SUTURE crates.',
        x: 1, y: 1, w: 4, h: 2, floor: 'n-2',
      },
    ],
  },
];

export const MAP_ROOM_IDS: string[] = MAP_FLOORS.flatMap((f) => f.rooms.map((r) => r.id));

/** Association explicite des appels marquants aux pièces (par défaut : salle des opérateurs). */
const CALL_ROOM: Record<string, string> = {
  n7_c02: 'cage',
  n7_c03: 'archives',
  n7_c04: 'technique',
  n7_c06: 'toit',
};

/** Association des 58 indices aux pièces du centre. */
export const CLUE_ROOM: Record<string, string> = {
  mme_fontaine_dcd: 'surveillance',
  ligne_0: 'technique',
  voss_disparu: 'bureau',
  lissage: 'salle',
  enregistrement_2011: 'archives',
  enfant_2011: 'archives',
  nora_vasseur: 'archives',
  photo_mere: 'repos',
  lettre_ilya: 'archives',
  techniques: 'technique',
  anchor: 'technique',
  reves: 'repos',
  kessler_sait: 'bureau',
  sonia_carnet: 'surveillance',
  voix_leo: 'salle',
  double_appel: 'surveillance',
  mme_fontaine_chat: 'archives',
  souterrain: 'sous_sol',
  preuve_suture: 'sous_sol',
  mot_de_passe: 'archives',
  derniere_parole: 'technique',
  ilya_voix: 'technique',
  ines_depart: 'vestiaire',
  mains_nora: 'repos',
  corps_ilya: 'technique',
  sang_ligne: 'technique',
  visage_static: 'surveillance',
  delcourt_2341: 'salle',
  voiture_suture: 'accueil',
  milo_comptage: 'salle',
  bande_sonia: 'surveillance',
  canular_cabine: 'accueil',
  ferrand_temoin: 'accueil',
  suture_2011: 'archives',
  badge_continuite: 'cage',
  vestiaire_voss: 'vestiaire',
  ascenseur_boucle: 'palier',
  magneto_2011: 'sous_sol',
  lettre_interne: 'vestiaire',
  postit_manquant: 'bureau',
  ronde_silhouette: 'couloir',
  veilleuse_nom: 'couloir',
  echo_raccroche: 'couloir',
  echo_poste_bleu: 'bureau',
  echo_maelle: 'archives',
  echo_standard: 'technique',
  echo_je_suis_la: 'salle',
  echo_ronde: 'couloir',
  echo_ronde_faite: 'couloir',
  opt_cafe_minuit: 'repos',
  opt_neige_comptait: 'salle',
  opt_orage_2011: 'toit',
  opt_bande_zero: 'technique',
  opt_derniere_sonnerie: 'salle',
  n7_comptine: 'cage',
  n7_registre_standard: 'archives',
  n7_ligne_sortante: 'technique',
  n7_voix_nora: 'salle',
};

/** Association des 20 documents aux pièces où ils se lisent. */
export const DOC_ROOM: Record<string, string> = {
  consignes: 'salle',
  note_interne: 'accueil',
  dossier_voss: 'bureau',
  rapport_incident_2011: 'bureau',
  schema_lignes: 'couloir',
  journal_technique: 'surveillance',
  registre_2011: 'archives',
  lettre_voss: 'archives',
  carnet_ilya: 'repos',
  sonia_note: 'repos',
  rapport_suture: 'archives',
  rh_nora: 'archives',
  lettre_leo: 'bureau',
  memo_suture: 'salle',
  lettre_demission_voss: 'bureau',
  maintenance_ascenseur: 'palier',
  lettre_interne: 'vestiaire',
  procedure_ilya: 'technique',
  lettre_nora_ines: 'repos',
  n7_manuel_standard: 'bureau',
};

/** Association des 15 bandes aux pièces du centre. */
export const RECORDING_ROOM: Record<string, string> = {
  rec_fontaine_2024: 'archives',
  rec_ilya_consigne: 'vestiaire',
  rec_n2_echo: 'surveillance',
  rec_n2_double: 'surveillance',
  rec_2011_extrait: 'archives',
  rec_ilya_appel: 'salle',
  rec_ilya_fille: 'salle',
  rec_2011_appel: 'archives',
  rec_n5_leo: 'salle',
  rec_mere: 'salle',
  rec_fontaine_2026: 'surveillance',
  rec_mere_2011_bis: 'archives',
  rec_n5_autopsie: 'archives',
  rec_magneto_2011: 'sous_sol',
  rec_n6_fond: 'archives',
};

export interface MapEntry {
  kind: MapKind;
  id: string;
  title: string;
  found: boolean;
  /** Onglet du Dossier vers lequel pointer la fiche (appels, indices, bandes). */
  codexTab?: 'calls' | 'clues' | 'recordings';
  /** Document : fiche lisible dans le plan. */
  docId?: string;
  meta?: string;
}

export interface MapRoomModel {
  def: MapRoomDef;
  entries: MapEntry[];
  counts: Record<MapKind, { found: number; total: number }>;
  placeFound: boolean;
}

export interface MapFloorModel {
  def: MapFloorDef;
  rooms: MapRoomModel[];
  counts: Record<MapKind, { found: number; total: number }>;
}

export interface MapModel {
  floors: MapFloorModel[];
  totals: Record<MapKind, { found: number; total: number }>;
  roomsFound: number;
  roomsTotal: number;
}

export interface MapDiscoveryInput {
  calls: Iterable<string>;
  clues: Iterable<string>;
  recordings: Iterable<string>;
  docs: Iterable<string>;
  places: Iterable<string>;
}

const emptyCounts = (): Record<MapKind, { found: number; total: number }> => ({
  calls: { found: 0, total: 0 },
  clues: { found: 0, total: 0 },
  docs: { found: 0, total: 0 },
  recordings: { found: 0, total: 0 },
});

function addCount(target: Record<MapKind, { found: number; total: number }>, kind: MapKind, found: boolean): void {
  target[kind].total += 1;
  if (found) target[kind].found += 1;
}

/** Construit le modèle du plan à partir des découvertes du Dossier. */
export function buildMapModel(input: MapDiscoveryInput): MapModel {
  const foundCalls = new Set(input.calls);
  const foundClues = new Set(input.clues);
  const foundRecordings = new Set(input.recordings);
  const foundDocs = new Set(input.docs);
  const foundPlaces = new Set(input.places);

  const byRoom = new Map<string, MapEntry[]>();
  for (const id of MAP_ROOM_IDS) byRoom.set(id, []);
  const push = (room: string, entry: MapEntry): void => {
    const target = byRoom.has(room) ? room : 'salle';
    byRoom.get(target)!.push(entry);
  };

  // Appels marquants (Dossier) : tous reçus au poste 04, sauf ceux rattachés à une pièce.
  for (const c of CODEX_CALLS) {
    push(CALL_ROOM[c.id] ?? 'salle', {
      kind: 'calls',
      id: c.id,
      title: c.title,
      found: foundCalls.has(c.id),
      codexTab: 'calls',
      meta: `Nuit ${c.night} — ${c.from}`,
    });
  }

  for (const c of Object.values(CLUES)) {
    push(CLUE_ROOM[c.id] ?? 'salle', {
      kind: 'clues',
      id: c.id,
      title: c.title,
      found: foundClues.has(c.id),
      codexTab: 'clues',
      meta: c.secret ? 'Indice secret' : c.optional ? 'Indice facultatif' : 'Indice du carnet',
    });
  }

  for (const d of Object.values(DOCS)) {
    push(DOC_ROOM[d.id] ?? 'archives', {
      kind: 'docs',
      id: d.id,
      title: d.title,
      found: foundDocs.has(d.id),
      docId: d.id,
      meta: `Document — nuit ${d.night}`,
    });
  }

  for (const r of Object.values(RECORDINGS)) {
    push(RECORDING_ROOM[r.id] ?? 'archives', {
      kind: 'recordings',
      id: r.id,
      title: r.title,
      found: foundRecordings.has(r.id),
      codexTab: 'recordings',
      meta: `${r.date} · ${r.source}`,
    });
  }

  const totals = emptyCounts();
  const floors: MapFloorModel[] = MAP_FLOORS.map((def) => {
    const floorCounts = emptyCounts();
    const rooms: MapRoomModel[] = def.rooms.map((rdef) => {
      const entries = byRoom.get(rdef.id) ?? [];
      const counts = emptyCounts();
      for (const e of entries) {
        addCount(counts, e.kind, e.found);
        addCount(floorCounts, e.kind, e.found);
        addCount(totals, e.kind, e.found);
      }
      return { def: rdef, entries, counts, placeFound: foundPlaces.has(rdef.id) };
    });
    return { def, rooms, counts: floorCounts };
  });

  const roomsFound = MAP_ROOM_IDS.filter((id) => foundPlaces.has(id)).length;
  return { floors, totals, roomsFound, roomsTotal: MAP_ROOM_IDS.length };
}

/** Total des éléments (appels, indices, documents, bandes) du plan. */
export function mapTotalEntries(m: MapModel): number {
  return MAP_KINDS.reduce((sum, k) => sum + m.totals[k].total, 0);
}

/** Total des éléments déjà trouvés. */
export function mapFoundEntries(m: MapModel): number {
  return MAP_KINDS.reduce((sum, k) => sum + m.totals[k].found, 0);
}

/** Vérifie que les tables d'association couvrent tout le contenu. */
export function mapCoverageReport(): { cluesMissing: string[]; cluesUnknown: string[]; docsMissing: string[]; docsUnknown: string[]; recordingsMissing: string[]; recordingsUnknown: string[] } {
  const roomSet = new Set(MAP_ROOM_IDS);
  return {
    cluesMissing: Object.keys(CLUES).filter((id) => !(id in CLUE_ROOM)),
    cluesUnknown: Object.entries(CLUE_ROOM).filter(([id, r]) => !(id in CLUES) || !roomSet.has(r)).map(([id]) => id),
    docsMissing: Object.keys(DOCS).filter((id) => !(id in DOC_ROOM)),
    docsUnknown: Object.entries(DOC_ROOM).filter(([id, r]) => !(id in DOCS) || !roomSet.has(r)).map(([id]) => id),
    recordingsMissing: Object.keys(RECORDINGS).filter((id) => !(id in RECORDING_ROOM)),
    recordingsUnknown: Object.entries(RECORDING_ROOM).filter(([id, r]) => !(id in RECORDINGS) || !roomSet.has(r)).map(([id]) => id),
  };
}

/** Noms des pièces du plan (ids alignés sur CODEX_PLACES pour les 14 pièces). */
export const MAP_PLACE_IDS = MAP_ROOM_IDS;
export const CODEX_PLACE_IDS = CODEX_PLACES.map((p) => p.id);
