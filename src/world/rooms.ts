export type Dir = 'up' | 'down' | 'left' | 'right';

export type FloorKind = 'carpet' | 'tile' | 'concrete' | 'wood';

export interface PropDef {
  kind: string;
  x: number;
  y: number;
  flip?: boolean;
  /** Footprint in tiles, used for collision. */
  solid?: { w: number; h: number };
}

export interface DoorDef {
  x: number;
  y: number;
  to: string;
  label: string;
  spawnX: number;
  spawnY: number;
  night5Sealed?: boolean;
  /** Door is drawn lying against the bottom wall. */
  bottom?: boolean;
}

export interface HotspotDef {
  id: string;
  label: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  action: string;
  nights?: number[];
  requiresFlag?: string;
  hiddenByFlag?: string;
}

export interface NpcDef {
  id: string;
  name: string;
  x: number;
  y: number;
  dir: Dir;
  action: string;
  nights?: number[];
  requiresFlag?: string;
  hiddenByFlag?: string;
}

export interface LightDef {
  x: number;
  y: number;
  r: number;
  flicker?: number;
  warm?: boolean;
  red?: boolean;
}

export interface RoomDef {
  id: string;
  name: string;
  subtitle: string;
  floor: FloorKind;
  grid: string[];
  spawn: { x: number; y: number };
  props: PropDef[];
  doors: DoorDef[];
  hotspots: HotspotDef[];
  npcs: NpcDef[];
  lights: LightDef[];
  dark: number;
  ambience: 'lobby' | 'night' | 'deep';
  /** Rain on the windows and a soft rain layer in the soundscape. */
  rain?: boolean;
  night5?: boolean;
  objectiveSpots?: Record<string, { x: number; y: number }>;
}

const W = 26;
const H = 15;

function base(wallTop = 2, sideWall = true): string[] {
  const rows: string[] = [];
  for (let y = 0; y < H; y++) {
    let row = '';
    for (let x = 0; x < W; x++) {
      const isWall = y < wallTop || y === H - 1 || (sideWall && (x === 0 || x === W - 1));
      row += isWall ? '#' : '.';
    }
    rows.push(row);
  }
  return rows;
}

function corridorBase(): string[] {
  const rows: string[] = [];
  for (let y = 0; y < H; y++) {
    let row = '';
    for (let x = 0; x < W; x++) {
      const isWall = y < 3 || y > 10 || x === 0 || x === W - 1;
      row += isWall ? '#' : '.';
    }
    rows.push(row);
  }
  return rows;
}

function check(grid: string[], id: string): string[] {
  if (grid.length !== H || grid.some((r) => r.length !== W)) {
    throw new Error(`Room ${id} has an invalid grid (${grid.length} rows, widths ${grid.map((r) => r.length).join(',')})`);
  }
  return grid;
}

export const ROOMS: Record<string, RoomDef> = {
  accueil: {
    id: 'accueil',
    name: 'Accueil',
    subtitle: 'Niveau 0 — entrée sud',
    floor: 'tile',
    grid: check(base(), 'accueil'),
    spawn: { x: 13, y: 11 },
    props: [
      { kind: 'deskBare', x: 6, y: 8, solid: { w: 3, h: 1 } },
      { kind: 'chair', x: 6, y: 9.6 },
      { kind: 'plant', x: 2.2, y: 6 },
      { kind: 'plant', x: 23.6, y: 6 },
      { kind: 'vending', x: 20.5, y: 5.2, solid: { w: 1, h: 1 } },
      { kind: 'cabinet', x: 2.4, y: 10.8 },
      { kind: 'whiteboard', x: 12, y: 4.2 },
      { kind: 'clock', x: 20.2, y: 3.6 },
      { kind: 'exit', x: 6.6, y: 3.8 },
      { kind: 'cable', x: 9, y: 12.2 },
    ],
    doors: [
      { x: 22, y: 2, to: 'couloir', label: 'COULOIR', spawnX: 3.4, spawnY: 7.4 },
      { x: 13, y: 14, to: 'salle', label: 'SALLE OPÉRATEURS', spawnX: 3.4, spawnY: 7.4, bottom: true },
    ],
    hotspots: [
      { id: 'accueil_affiche', label: 'Consulter le tableau d’affichage', x: 12, y: 5.4, w: 3.4, h: 2.2, action: 'doc:note_interne' },
      { id: 'accueil_registre', label: 'Lire le registre d’accueil', x: 6, y: 7.8, w: 3.2, h: 1.8, action: 'inspect:registre' },
      { id: 'accueil_distrib', label: 'Distributeur', x: 20.5, y: 6.2, w: 1.6, h: 2.4, action: 'inspect:distrib' },
      { id: 'accueil_porte', label: 'Sortie — rue Bellgrave', x: 3.2, y: 2, w: 2, h: 2, action: 'inspect:sortie' },
    ],
    npcs: [],
    lights: [
      { x: 6, y: 5, r: 60, warm: false },
      { x: 17, y: 5, r: 60, warm: false },
      { x: 20.5, y: 5.5, r: 26, warm: true },
    ],
    dark: 0.42,
    ambience: 'lobby',
    objectiveSpots: { affiche: { x: 12, y: 6 } },
  },

  salle: {
    id: 'salle',
    name: 'Salle des opérateurs',
    subtitle: 'Niveau 1 — poste 04',
    floor: 'carpet',
    grid: check(base(), 'salle'),
    spawn: { x: 13, y: 8 },
    props: [
      { kind: 'desk', x: 4.5, y: 9.4, solid: { w: 3, h: 1 } },
      { kind: 'chair', x: 4.5, y: 10.7 },
      { kind: 'desk', x: 10, y: 5.4, solid: { w: 3, h: 1 } },
      { kind: 'chair', x: 10, y: 4.2 },
      { kind: 'desk', x: 16, y: 5.4, solid: { w: 3, h: 1 } },
      { kind: 'chair', x: 16, y: 4.2 },
      { kind: 'desk', x: 9.5, y: 12.4, solid: { w: 3, h: 1 } },
      { kind: 'chair', x: 9.5, y: 13.5 },
      { kind: 'desk', x: 17, y: 12.4, solid: { w: 3, h: 1 } },
      { kind: 'chair', x: 17, y: 13.5 },
      { kind: 'whiteboard', x: 20, y: 4.1 },
      { kind: 'cabinet', x: 2.4, y: 5.4 },
      { kind: 'plant', x: 23.4, y: 7.6 },
      { kind: 'clock', x: 14, y: 3.6 },
      { kind: 'exit', x: 7.6, y: 3.8 },
      { kind: 'cable', x: 12.5, y: 10.4 },
      { kind: 'papers2', x: 21.5, y: 6.6 },
    ],
    doors: [
      { x: 23, y: 14, to: 'couloir', label: 'COULOIR', spawnX: 6.4, spawnY: 5.2, bottom: true },
      { x: 21, y: 2, to: 'bureau', label: 'BUREAU', spawnX: 13, spawnY: 11.5 },
    ],
    hotspots: [
      { id: 'poste', label: 'Poste 04 — reprendre le travail', x: 4.2, y: 8.6, w: 2.2, h: 2.2, action: 'desk' },
      { id: 'whiteboard', label: 'Tableau des consignes', x: 20, y: 5.2, w: 3.4, h: 2, action: 'doc:consignes' },
      { id: 'poste_ines', label: 'Poste d’Inès', x: 10, y: 6.6, w: 3, h: 1.8, action: 'inspect:poste_ines' },
      { id: 'poste_sonia', label: 'Poste de Sonia', x: 16, y: 6.6, w: 3, h: 1.8, action: 'inspect:poste_sonia' },
      { id: 'cafe_salle', label: 'Machine à café', x: 23.4, y: 9.4, w: 1.6, h: 2, action: 'inspect:cafe' },
      { id: 'main_poignee', label: 'Combiné du poste 04 — taches', x: 5.8, y: 8.5, w: 0.9, h: 1.2, action: 'inspect:main_poignee', nights: [4, 5, 6] },
      { id: 'postit_poste', label: 'Post-it apparu sur le poste 04', x: 5.7, y: 8.6, w: 0.7, h: 0.7, action: 'inspect:postit_poste', requiresFlag: 'ambient_postit', hiddenByFlag: 'taken:postit_poste' },
    ],
    npcs: [
      { id: 'ines', name: 'Inès', x: 12.4, y: 9.6, dir: 'down', action: 'talk:ines', nights: [1, 2, 3, 4, 6] },
      { id: 'sonia', name: 'Sonia', x: 19.2, y: 7.8, dir: 'left', action: 'talk:sonia', nights: [1, 2, 3, 4] },
    ],
    lights: [
      { x: 6, y: 7, r: 52, flicker: 0.1 },
      { x: 14, y: 7, r: 46, flicker: 0.06 },
      { x: 21, y: 7, r: 44 },
      { x: 4.5, y: 9, r: 34, warm: true },
      { x: 10, y: 5.4, r: 22, warm: true },
      { x: 16, y: 5.4, r: 22, warm: true },
    ],
    dark: 0.5,
    ambience: 'night',
    objectiveSpots: { poste: { x: 4.5, y: 8.8 }, ines: { x: 12.4, y: 9.6 }, sonia: { x: 19.2, y: 7.8 } },
  },

  couloir: {
    id: 'couloir',
    name: 'Couloir',
    subtitle: 'Niveau 1 — circulation',
    floor: 'concrete',
    grid: check(corridorBase(), 'couloir'),
    spawn: { x: 4, y: 7 },
    props: [
      { kind: 'bench' as string, x: 12, y: 10.6 },
      { kind: 'plant', x: 1.4, y: 5.4 },
      { kind: 'plant', x: 24.4, y: 9.4 },
      { kind: 'water', x: 15.2, y: 3.9 },
      { kind: 'papers2', x: 8.6, y: 9.8 },
      { kind: 'cable', x: 11, y: 8.6 },
      { kind: 'exit', x: 20, y: 3.6 },
    ],
    doors: [
      { x: 2, y: 11, to: 'accueil', label: 'ACCUEIL', spawnX: 22, spawnY: 3.6, bottom: true },
      { x: 6, y: 2, to: 'salle', label: 'SALLE OPÉRATEURS', spawnX: 22.6, spawnY: 12.6 },
      { x: 10, y: 2, to: 'bureau', label: 'BUREAU', spawnX: 13, spawnY: 12.6 },
      { x: 13, y: 11, to: 'repos', label: 'SALLE DE REPOS', spawnX: 13, spawnY: 12.6, bottom: true, night5Sealed: true },
      { x: 16, y: 11, to: 'sanitaires', label: 'SANITAIRES', spawnX: 13, spawnY: 12.6, bottom: true },
      { x: 18, y: 2, to: 'surveillance', label: 'SURVEILLANCE', spawnX: 3.2, spawnY: 12.6 },
      { x: 21, y: 2, to: 'archives', label: 'ARCHIVES', spawnX: 13, spawnY: 12.6 },
      { x: 24, y: 11, to: 'technique', label: 'LOCAL TECHNIQUE', spawnX: 13, spawnY: 12.6, bottom: true, night5Sealed: true },
      { x: 5, y: 11, to: 'vestiaire', label: 'VESTIAIRE', spawnX: 13, spawnY: 12.6, bottom: true },
      { x: 14, y: 2, to: 'palier', label: 'ASCENSEUR', spawnX: 13, spawnY: 12.6 },
      { x: 8, y: 11, to: 'cage', label: 'CAGE D’ESCALIER', spawnX: 13, spawnY: 11, bottom: true },
    ],
    hotspots: [
      { id: 'couloir_panneau', label: 'Panneau des lignes', x: 8, y: 3.4, w: 1.6, h: 1.6, action: 'doc:schema_lignes' },
      { id: 'couloir_urgences', label: 'Sortie de secours', x: 20, y: 3.4, w: 1.6, h: 1.4, action: 'inspect:urgence' },
      { id: 'couloir_bench', label: 'Banc', x: 12, y: 10.4, w: 4, h: 1.4, action: 'inspect:banc' },
      { id: 'sang_couloir', label: 'Traînée sombre sur le sol', x: 9.4, y: 8.8, w: 2.6, h: 1.4, action: 'inspect:sang_couloir', nights: [4, 5, 6] },
      { id: 'entite', label: 'Silhouette au fond du couloir', x: 22.4, y: 5.4, w: 2, h: 3, action: 'inspect:entite', nights: [5, 6] },
      { id: 'couloir_veilleuse', label: 'Trace froide de la veilleuse', x: 16.2, y: 4.8, w: 1.8, h: 1.8, action: 'inspect:trace_veilleuse', requiresFlag: 'presence_comprise' },
    ],
    npcs: [],
    lights: [
      { x: 4, y: 4.4, r: 44, flicker: 0.5 },
      { x: 11, y: 4.4, r: 46 },
      { x: 18, y: 4.4, r: 40, flicker: 0.16 },
      { x: 23, y: 9.4, r: 32, flicker: 0.7 },
    ],
    dark: 0.62,
    ambience: 'night',
    objectiveSpots: { cage: { x: 8, y: 10.4 } },
  },

  bureau: {
    id: 'bureau',
    name: 'Bureau du superviseur',
    subtitle: 'Niveau 1 — accès restreint',
    floor: 'wood',
    grid: check(base(), 'bureau'),
    spawn: { x: 13, y: 11 },
    props: [
      { kind: 'desk', x: 12, y: 7, solid: { w: 3, h: 1 } },
      { kind: 'chair', x: 12, y: 8.1 },
      { kind: 'shelf', x: 3, y: 5.2, solid: { w: 2, h: 1 } },
      { kind: 'shelf', x: 22.5, y: 5.2, solid: { w: 2, h: 1 } },
      { kind: 'cabinet', x: 7, y: 4.6 },
      { kind: 'plant', x: 18.6, y: 5 },
      { kind: 'window', x: 20.6, y: 4.4 },
      { kind: 'clock', x: 9.6, y: 3.9 },
      { kind: 'photo', x: 12.9, y: 5.9 },
      { kind: 'papers2', x: 10.6, y: 6.3 },
      { kind: 'cable', x: 15, y: 8 },
    ],
    doors: [
      { x: 13, y: 14, to: 'couloir', label: 'COULOIR', spawnX: 10, spawnY: 4.4, bottom: true },
    ],
    hotspots: [
      { id: 'n7_manuel_standard', label: 'Manuel du standard', x: 14, y: 6.8, w: 2, h: 1.6, action: 'doc:n7_manuel_standard', nights: [7] },
      { id: 'bureau_dossier', label: 'Dossier du personnel', x: 10.5, y: 6, w: 2, h: 1.6, action: 'doc:dossier_voss' },
      { id: 'bureau_badge', label: 'Badge posé sur le bureau', x: 13.4, y: 6, w: 1.6, h: 1.4, action: 'inspect:badge', hiddenByFlag: 'taken:badge' },
      { id: 'bureau_shelf', label: 'Étagère — classeurs', x: 3, y: 5.4, w: 2, h: 2, action: 'doc:rapport_incident_2011' },
      { id: 'bureau_tiroir', label: 'Tiroir du bureau', x: 11.2, y: 6.4, w: 1.2, h: 1, action: 'inspect:tiroir_bureau' },
    ],
    npcs: [{ id: 'kessler', name: 'R. Kessler', x: 12.8, y: 5.6, dir: 'down', action: 'talk:kessler', nights: [1, 2, 3, 4] }],
    lights: [
      { x: 12, y: 5, r: 52, warm: true },
      { x: 20, y: 6, r: 24, warm: true },
    ],
    dark: 0.58,
    ambience: 'night',
    rain: true,
    objectiveSpots: { kessler: { x: 12.8, y: 5.4 }, n7_manuel_standard: { x: 14, y: 6.8 }, dossier: { x: 10.5, y: 6 } },
  },

  repos: {
    id: 'repos',
    name: 'Salle de repos',
    subtitle: 'Niveau 1 — pause',
    floor: 'tile',
    grid: check(base(), 'repos'),
    spawn: { x: 13, y: 11 },
    props: [
      { kind: 'sofa', x: 5.4, y: 6, solid: { w: 3, h: 1 } },
      { kind: 'table', x: 12, y: 8, solid: { w: 2, h: 1 } },
      { kind: 'chair', x: 9.4, y: 8.6 },
      { kind: 'chair', x: 14.6, y: 8.6 },
      { kind: 'coffee', x: 20.4, y: 5.2, solid: { w: 1, h: 1 } },
      { kind: 'vending', x: 22.6, y: 5.4, solid: { w: 1, h: 1 } },
      { kind: 'lockers', x: 2.6, y: 10.4 },
      { kind: 'water', x: 17.4, y: 5.4 },
      { kind: 'clock', x: 8, y: 3.8 },
      { kind: 'photo', x: 11.4, y: 4.6 },
    ],
    doors: [{ x: 13, y: 14, to: 'couloir', label: 'COULOIR', spawnX: 13, spawnY: 10.2, bottom: true }],
    hotspots: [
      { id: 'repos_cafe', label: 'Prendre un café', x: 20.4, y: 5.6, w: 1.6, h: 2, action: 'inspect:cafe_repos' },
      { id: 'repos_photo', label: 'Photographie au mur', x: 11.4, y: 4.8, w: 1.2, h: 1.2, action: 'inspect:photo_repos' },
      { id: 'repos_casiers', label: 'Casiers', x: 2.6, y: 10.6, w: 1.6, h: 2, action: 'inspect:casiers' },
    ],
    npcs: [
      { id: 'ines', name: 'Inès', x: 6.2, y: 8, dir: 'right', action: 'talk:ines', nights: [1, 2, 4, 6] },
    ],
    lights: [
      { x: 6, y: 6, r: 44, warm: true },
      { x: 16, y: 6, r: 44, warm: true },
      { x: 21, y: 5.4, r: 20, warm: true, flicker: 0.2 },
    ],
    dark: 0.46,
    ambience: 'night',
    objectiveSpots: { ines: { x: 6.2, y: 8 }, cafe: { x: 20.4, y: 5.6 } },
  },

  sanitaires: {
    id: 'sanitaires',
    name: 'Sanitaires',
    subtitle: 'Niveau 1 — aile ouest',
    floor: 'tile',
    grid: check(base(), 'sanitaires'),
    spawn: { x: 13, y: 11 },
    props: [
      { kind: 'sink', x: 8, y: 4.8 },
      { kind: 'mirror', x: 8, y: 3.9 },
      { kind: 'stall', x: 18, y: 6.4 },
      { kind: 'stall', x: 22, y: 6.4 },
      { kind: 'plant', x: 2.4, y: 5.2 },
    ],
    doors: [{ x: 13, y: 14, to: 'couloir', label: 'COULOIR', spawnX: 16, spawnY: 10.2, bottom: true }],
    hotspots: [
      { id: 'miroir', label: 'Se regarder dans le miroir', x: 8, y: 4.4, w: 2.4, h: 1.6, action: 'inspect:miroir' },
      { id: 'robinet', label: 'Robinet', x: 8, y: 5.4, w: 2, h: 1.2, action: 'inspect:robinet' },
      { id: 'cabine', label: 'Cabine', x: 18, y: 6.8, w: 2, h: 2, action: 'inspect:cabine' },
    ],
    npcs: [],
    lights: [
      { x: 8, y: 5.6, r: 38, flicker: 0.6 },
      { x: 19, y: 7, r: 34, warm: false },
    ],
    dark: 0.66,
    ambience: 'deep',
    objectiveSpots: { miroir: { x: 8, y: 5.2 } },
  },

  surveillance: {
    id: 'surveillance',
    name: 'Salle de surveillance',
    subtitle: 'Niveau 1 — lignes et écoutes',
    floor: 'concrete',
    grid: check(base(), 'surveillance'),
    spawn: { x: 4, y: 11 },
    props: [
      { kind: 'monitorBank', x: 12, y: 5, solid: { w: 3, h: 1 } },
      { kind: 'deskBare', x: 16.5, y: 8.4, solid: { w: 3, h: 1 } },
      { kind: 'chair', x: 16.5, y: 9.6 },
      { kind: 'rack', x: 3, y: 7.4, solid: { w: 1, h: 1 } },
      { kind: 'rack', x: 22.4, y: 7.4, solid: { w: 1, h: 1 } },
      { kind: 'breaker', x: 24, y: 4.6 },
      { kind: 'cable', x: 9, y: 9.8 },
      { kind: 'clock', x: 19, y: 3.8 },
      { kind: 'papers2', x: 15.4, y: 7.8 },
    ],
    doors: [{ x: 4, y: 14, to: 'couloir', label: 'COULOIR', spawnX: 18, spawnY: 4.4, bottom: true }],
    hotspots: [
      { id: 'surv_banc', label: 'Banc de surveillance', x: 12, y: 6.2, w: 4, h: 2, action: 'desk:lignes' },
      { id: 'surv_rack', label: 'Baie de brassage', x: 3, y: 7.6, w: 1.6, h: 2, action: 'doc:journal_technique' },
      { id: 'surv_poste', label: 'Poste secondaire', x: 16.5, y: 7.6, w: 3, h: 1.6, action: 'inspect:poste_surv' },
    ],
    npcs: [
      { id: 'sonia', name: 'Sonia', x: 16.5, y: 10.4, dir: 'up', action: 'talk:sonia', nights: [2, 3, 5] },
    ],
    lights: [
      { x: 12, y: 5.6, r: 40, warm: false },
      { x: 16.5, y: 9, r: 30, warm: false },
      { x: 8, y: 7, r: 24, flicker: 0.3 },
    ],
    dark: 0.7,
    ambience: 'deep',
    objectiveSpots: { banc: { x: 12, y: 6.4 }, sonia: { x: 16.5, y: 10.2 } },
  },

  archives: {
    id: 'archives',
    name: 'Archives',
    subtitle: 'Niveau −1 — accès badge',
    floor: 'concrete',
    grid: check(base(), 'archives'),
    spawn: { x: 13, y: 11 },
    props: [
      { kind: 'shelf', x: 5, y: 6, solid: { w: 2, h: 1 } },
      { kind: 'shelf', x: 10, y: 6, solid: { w: 2, h: 1 } },
      { kind: 'shelf', x: 19, y: 6, solid: { w: 2, h: 1 } },
      { kind: 'shelf', x: 5, y: 10, solid: { w: 2, h: 1 } },
      { kind: 'shelf', x: 19, y: 10, solid: { w: 2, h: 1 } },
      { kind: 'boxes', x: 14.6, y: 7.4 },
      { kind: 'boxes', x: 22.6, y: 10.8 },
      { kind: 'terminal', x: 13, y: 8.4, solid: { w: 2, h: 1 } },
      { kind: 'chair', x: 13, y: 9.6 },
      { kind: 'candle', x: 16, y: 8.2 },
    ],
    doors: [
      { x: 13, y: 14, to: 'couloir', label: 'COULOIR', spawnX: 21, spawnY: 4.4, bottom: true },
      { x: 13, y: 2, to: 'sous_sol', label: 'RÉSERVE', spawnX: 13, spawnY: 12.6 },
    ],
    hotspots: [
      { id: 'arch_terminal', label: 'Terminal d’archives', x: 13, y: 7.6, w: 2.4, h: 1.8, action: 'desk:archives' },
      { id: 'arch_shelf_a', label: 'Rayonnage 1974–2011', x: 5, y: 6.4, w: 2, h: 2, action: 'doc:registre_2011' },
      { id: 'arch_shelf_b', label: 'Cartons non inventoriés', x: 19, y: 10.4, w: 2, h: 2, action: 'doc:lettre_voss' },
      { id: 'arch_light', label: 'Lampe de bureau', x: 15.6, y: 8.2, w: 1.2, h: 1.2, action: 'inspect:lampe_archives' },
    ],
    npcs: [],
    lights: [
      { x: 13, y: 9, r: 46, warm: true },
      { x: 5, y: 7, r: 36, warm: false, flicker: 0.4 },
      { x: 20, y: 7, r: 32, warm: false },
    ],
    dark: 0.72,
    ambience: 'deep',
    objectiveSpots: { terminal: { x: 13, y: 9 }, shelf: { x: 19, y: 10.4 } },
  },

  technique: {
    id: 'technique',
    name: 'Local technique',
    subtitle: 'Niveau −1 — ligne 0',
    floor: 'concrete',
    grid: check(base(), 'technique'),
    spawn: { x: 13, y: 11 },
    props: [
      { kind: 'breaker', x: 4, y: 6.2 },
      { kind: 'rack', x: 8, y: 7.4, solid: { w: 1, h: 1 } },
      { kind: 'rack', x: 11, y: 7.4, solid: { w: 1, h: 1 } },
      { kind: 'trunk', x: 18, y: 7.2, solid: { w: 3, h: 1 } },
      { kind: 'pipes', x: 8, y: 4.6 },
      { kind: 'pipes', x: 18, y: 4.2 },
      { kind: 'cable', x: 13, y: 10.6 },
      { kind: 'cable', x: 20, y: 10.2 },
      { kind: 'chair', x: 18, y: 9.2 },
      { kind: 'candle', x: 15.6, y: 9.6 },
      { kind: 'papers2', x: 16.4, y: 10.6 },
      { kind: 'boxes', x: 22.4, y: 10.6 },
    ],
    doors: [{ x: 13, y: 14, to: 'couloir', label: 'COULOIR', spawnX: 24, spawnY: 10.2, bottom: true }],
    hotspots: [
      { id: 'tech_trunk', label: 'Bâtie de raccordement — ligne 0', x: 18, y: 6.6, w: 3.6, h: 2.4, action: 'tech:trunk' },
      { id: 'tech_breaker', label: 'Tableau électrique', x: 4, y: 6.2, w: 1.8, h: 2.2, action: 'inspect:breaker' },
      { id: 'tech_chair', label: 'Chaise et couverture', x: 18, y: 9.4, w: 1.8, h: 1.6, action: 'inspect:nid' },
      { id: 'corps_ilya', label: 'Ilya, de près', x: 14.7, y: 8.8, w: 2, h: 2, action: 'inspect:corps_ilya', nights: [5, 6] },
      { id: 'corps_nora', label: 'Ce qui reste au sol', x: 21.6, y: 8.8, w: 2.8, h: 2, action: 'inspect:corps_nora', nights: [6] },
    ],
    npcs: [
      { id: 'ilya', name: 'Ilya', x: 16.4, y: 9, dir: 'down', action: 'talk:ilya', nights: [5, 6] },
    ],
    lights: [
      { x: 4, y: 6, r: 30, red: true },
      { x: 18, y: 7, r: 34, red: true, flicker: 0.3 },
      { x: 12, y: 10, r: 20, warm: true },
    ],
    dark: 0.76,
    ambience: 'deep',
    night5: true,
    objectiveSpots: { trunk: { x: 18, y: 7.4 }, ilya: { x: 16.4, y: 9 } },
  },

  // ── v4.3 — LE MONDE VIVANT : trois nouvelles pièces ───────────────────────
  vestiaire: {
    id: 'vestiaire',
    name: 'Vestiaire des opérateurs',
    subtitle: 'Niveau 1 — aile est',
    floor: 'tile',
    grid: check(base(), 'vestiaire'),
    spawn: { x: 13, y: 11 },
    props: [
      { kind: 'lockers', x: 4, y: 5.4 },
      { kind: 'lockers', x: 9, y: 5.4 },
      { kind: 'mailbox', x: 19, y: 5.4 },
      { kind: 'mirror', x: 12.4, y: 4.4 },
      { kind: 'bench', x: 14.4, y: 11.5 },
      { kind: 'water', x: 21.4, y: 5.4 },
      { kind: 'chair', x: 15.4, y: 8.6 },
      { kind: 'boxes', x: 22.4, y: 10.8 },
      { kind: 'papers2', x: 8.2, y: 9.8 },
      { kind: 'plant', x: 2.2, y: 10.8 },
      { kind: 'clock', x: 15.4, y: 3.8 },
      { kind: 'cable', x: 11.4, y: 9.6 },
    ],
    doors: [{ x: 13, y: 14, to: 'couloir', label: 'COULOIR', spawnX: 5, spawnY: 10.2, bottom: true }],
    hotspots: [
      { id: 'vest_casier', label: 'Casier 04 — I. Voss', x: 4, y: 5.4, w: 1.8, h: 2, action: 'inspect:casier_voss' },
      { id: 'vest_boite', label: 'Boîte aux lettres interne', x: 19, y: 5.2, w: 1.5, h: 1.4, action: 'inspect:boite_lettres', hiddenByFlag: 'taken:boite_lettres' },
      { id: 'vest_banc', label: 'Banc du vestiaire', x: 14.4, y: 11.3, w: 2.6, h: 1.2, action: 'inspect:banc' },
    ],
    npcs: [],
    lights: [
      { x: 4, y: 6, r: 34, flicker: 0.45 },
      { x: 13, y: 7, r: 38, warm: true, flicker: 0.12 },
      { x: 21, y: 6, r: 24, warm: true, flicker: 0.2 },
    ],
    dark: 0.68,
    ambience: 'deep',
    objectiveSpots: { casier: { x: 4, y: 5.4 }, boite: { x: 19, y: 5.2 } },
  },

  palier: {
    id: 'palier',
    name: 'Palier de l’ascenseur',
    subtitle: 'Niveau 1 — cage nord',
    floor: 'tile',
    grid: check(base(), 'palier'),
    spawn: { x: 13, y: 11 },
    props: [
      { kind: 'elevator', x: 13, y: 4.2 },
      { kind: 'window', x: 2.6, y: 5.4 },
      { kind: 'cabinet', x: 19.6, y: 5.6, solid: { w: 1, h: 1 } },
      { kind: 'shelf', x: 5, y: 5.2, solid: { w: 2, h: 1 } },
      { kind: 'bench', x: 9, y: 10.6 },
      { kind: 'plant', x: 22.4, y: 10.4 },
      { kind: 'clock', x: 8, y: 3.8 },
      { kind: 'exit', x: 21.4, y: 3.8 },
      { kind: 'papers2', x: 16.4, y: 8.6 },
      { kind: 'cable', x: 13, y: 10.2 },
    ],
    doors: [{ x: 13, y: 14, to: 'couloir', label: 'COULOIR', spawnX: 14, spawnY: 10.2, bottom: true }],
    hotspots: [
      { id: 'palier_ascenseur', label: 'Ascenseur — palier', x: 13, y: 4, w: 2.4, h: 2.4, action: 'inspect:ascenseur' },
      { id: 'palier_baie', label: 'Baie vitrée du palier', x: 2.8, y: 5.4, w: 1.6, h: 1.8, action: 'inspect:baie_palier' },
      { id: 'palier_doc', label: 'Classeur d’entretien', x: 19.6, y: 5.6, w: 1.8, h: 1.6, action: 'doc:maintenance_ascenseur' },
    ],
    npcs: [],
    lights: [
      { x: 13, y: 5, r: 42, flicker: 0.3 },
      { x: 5, y: 7, r: 26, warm: true, flicker: 0.1 },
      { x: 20, y: 8, r: 24, flicker: 0.5 },
    ],
    dark: 0.7,
    ambience: 'deep',
    objectiveSpots: { ascenseur: { x: 13, y: 4.4 }, baie: { x: 2.8, y: 5.4 } },
  },

  sous_sol: {
    id: 'sous_sol',
    name: 'Réserve du sous-sol',
    subtitle: 'Niveau −2 — ancien central',
    floor: 'concrete',
    grid: check(base(), 'sous_sol'),
    spawn: { x: 13, y: 11 },
    props: [
      { kind: 'magnetoscope', x: 17.5, y: 9.2, solid: { w: 2, h: 1 } },
      { kind: 'shelf', x: 5, y: 6, solid: { w: 2, h: 1 } },
      { kind: 'shelf', x: 9.4, y: 6, solid: { w: 2, h: 1 } },
      { kind: 'shelf', x: 21, y: 6, solid: { w: 2, h: 1 } },
      { kind: 'rack', x: 3, y: 9.4, solid: { w: 1, h: 1 } },
      { kind: 'boxes', x: 22.4, y: 10.6 },
      { kind: 'boxes', x: 12.6, y: 7.8 },
      { kind: 'chair', x: 17.6, y: 10.8 },
      { kind: 'papers2', x: 9.8, y: 9.6 },
      { kind: 'cable', x: 14.6, y: 10.6 },
      { kind: 'candle', x: 13.6, y: 8.8 },
      { kind: 'pipes', x: 7, y: 4.4 },
      { kind: 'pipes', x: 20, y: 4.4 },
      { kind: 'breaker', x: 23.4, y: 6.2 },
    ],
    doors: [{ x: 13, y: 14, to: 'archives', label: 'ARCHIVES', spawnX: 13, spawnY: 12.6, bottom: true }],
    hotspots: [
      { id: 'ss_magneto', label: 'Magnétoscope', x: 17.5, y: 8.8, w: 2.4, h: 2, action: 'inspect:magneto' },
      { id: 'ss_cassette', label: 'Cassette 11-44-08', x: 18.6, y: 8.8, w: 0.9, h: 1, action: 'inspect:cassette_2011', hiddenByFlag: 'taken:cassette_2011' },
      { id: 'ss_classeurs', label: 'Classeurs de la réserve', x: 5, y: 6.4, w: 2, h: 2, action: 'inspect:classeurs_sous_sol' },
    ],
    npcs: [],
    lights: [
      { x: 5, y: 7, r: 30, flicker: 0.5 },
      { x: 17.5, y: 8.5, r: 32, warm: true, flicker: 0.2 },
      { x: 12, y: 5, r: 22, red: true, flicker: 0.4 },
    ],
    dark: 0.78,
    ambience: 'deep',
    objectiveSpots: { magneto: { x: 17.5, y: 8.8 }, classeurs: { x: 5, y: 6.4 } },
  },
  // ── v5.2 — deux nouvelles pièces de la nuit 7 ───────────────────────────
  cage: {
    id: 'cage',
    name: 'Cage d’escalier',
    subtitle: 'Niveaux 1 à 3 — accès au toit',
    floor: 'concrete',
    grid: check(base(1), 'cage'),
    spawn: { x: 13, y: 11 },
    props: [
      { kind: 'window', x: 13, y: 3.1 },
      { kind: 'cable', x: 21, y: 8.4 },
      { kind: 'pipes', x: 7, y: 3.5 },
      { kind: 'pipes', x: 19, y: 3.5 },
      { kind: 'boxes', x: 4.4, y: 9.6 },
      { kind: 'bench', x: 20.6, y: 10.9, solid: { w: 3, h: 1 } },
      { kind: 'breaker', x: 23.4, y: 6.2 },
      { kind: 'exit', x: 13, y: 3.4 },
      { kind: 'candle', x: 14.4, y: 6.6 },
    ],
    doors: [
      { x: 8, y: 14, to: 'couloir', label: 'COULOIR', spawnX: 8, spawnY: 10.2, bottom: true },
      { x: 13, y: 2, to: 'toit', label: 'LE TOIT', spawnX: 13, spawnY: 11.2 },
    ],
    hotspots: [
      { id: 'n7_cage_marches', label: 'Compter les marches de la cage', x: 13, y: 7, w: 3, h: 2.4, action: 'inspect:n7_cage_marches', nights: [7] },
      { id: 'n7_cage_lucarne', label: 'Lucarne de la cage', x: 13, y: 3.8, w: 1.8, h: 1.6, action: 'inspect:n7_cage_marches', nights: [7] },
    ],
    npcs: [],
    lights: [
      { x: 13, y: 5, r: 38, flicker: 0.4 },
      { x: 8, y: 9.4, r: 26, flicker: 0.25 },
      { x: 20, y: 9.2, r: 24, warm: true, flicker: 0.15 },
    ],
    dark: 0.56,
    ambience: 'deep',
    rain: false,
    objectiveSpots: { n7_cage_marches: { x: 13, y: 7 }, cage: { x: 13, y: 9.6 }, toit: { x: 13, y: 3.4 } },
  },

  toit: {
    id: 'toit',
    name: 'Le toit',
    subtitle: 'Niveau 3 — antenne et standard 13',
    floor: 'concrete',
    grid: check(base(1), 'toit'),
    spawn: { x: 13, y: 11 },
    props: [
      { kind: 'window', x: 4.6, y: 3.1 },
      { kind: 'window', x: 21.4, y: 3.1 },
      { kind: 'pipes', x: 13, y: 3.2 },
      { kind: 'breaker', x: 19.6, y: 4.6 },
      { kind: 'boxes', x: 22, y: 10.4 },
      { kind: 'chair', x: 9, y: 6.2 },
      { kind: 'cable', x: 13, y: 7.4 },
      { kind: 'candle', x: 12.2, y: 7.2 },
    ],
    doors: [
      { x: 13, y: 14, to: 'cage', label: 'CAGE D’ESCALIER', spawnX: 13, spawnY: 4.4, bottom: true },
    ],
    hotspots: [
      { id: 'n7_toit_antenne', label: 'La fiche du standard sous la neige', x: 13, y: 7, w: 3.2, h: 2.4, action: 'inspect:n7_toit_antenne', nights: [7] },
    ],
    npcs: [],
    lights: [
      { x: 13, y: 6.6, r: 44, warm: true, flicker: 0.1 },
      { x: 5, y: 6, r: 28, flicker: 0.2 },
      { x: 21, y: 6, r: 28, flicker: 0.2 },
    ],
    dark: 0.5,
    ambience: 'night',
    rain: false,
    objectiveSpots: { n7_toit_antenne: { x: 13, y: 7 }, toit: { x: 13, y: 10 } },
  },
};

// The bench prop reuses the sofa drawing, narrower.
export const PROP_ALIASES: Record<string, string> = { bench: 'sofa' };

export const ROOM_ORDER = [
  'accueil',
  'salle',
  'couloir',
  'bureau',
  'repos',
  'sanitaires',
  'surveillance',
  'archives',
  'technique',
  'vestiaire',
  'palier',
  'sous_sol',
  'cage',
  'toit',
];

export function roomObjectiveSpot(room: RoomDef, hotspotId: string): { x: number; y: number } | undefined {
  return room.objectiveSpots?.[hotspotId];
}
