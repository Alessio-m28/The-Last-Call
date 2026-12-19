/**
 * v5.3 — illustrations vectorielles des pièces et des documents.
 *
 * Les SVG sont générés par `scripts/gen-v53-art.mjs` et servis comme fichiers
 * statiques précachés : aucun poids dans le bundle JS du premier écran.
 */
export type RoomMood = 'calme' | 'tendu' | 'panique';
export const ROOM_MOODS: RoomMood[] = ['calme', 'tendu', 'panique'];

export const ROOM_ART_IDS = [
  'accueil',
  'salle',
  'couloir',
  'repos',
  'sanitaires',
  'bureau',
  'surveillance',
  'archives',
  'vestiaire',
  'palier',
  'sous_sol',
  'technique',
  'cage',
  'toit',
] as const;

export type RoomArtId = (typeof ROOM_ART_IDS)[number];

/** Six documents illustrés (page manuscrite, photo, plan, lettre, rapport, schéma). */
export const ILLUSTRATED_DOCS: Record<string, { file: string; kind: string }> = {
  dossier_voss: { file: 'dossier_voss', kind: 'manuscrit' },
  carnet_ilya: { file: 'carnet_ilya', kind: 'carnet' },
  rh_nora: { file: 'rh_nora', kind: 'photo' },
  lettre_leo: { file: 'lettre_leo', kind: 'lettre' },
  rapport_suture: { file: 'rapport_suture', kind: 'rapport' },
  n7_manuel_standard: { file: 'n7_manuel_standard', kind: 'plan' },
};

export const ILLUSTRATED_DOC_IDS = Object.keys(ILLUSTRATED_DOCS);

export function moodFromStress(stress: number): RoomMood {
  if (!Number.isFinite(stress)) return 'calme';
  if (stress >= 70) return 'panique';
  if (stress >= 38) return 'tendu';
  return 'calme';
}

function baseUrl(): string {
  try {
    if (typeof document !== 'undefined' && document.baseURI) return document.baseURI;
  } catch {
    /* ignore */
  }
  return 'http://localhost/';
}

export function roomArtFile(roomId: string, mood: RoomMood = 'calme'): string {
  const safeRoom = (ROOM_ART_IDS as readonly string[]).includes(roomId) ? roomId : 'salle';
  const safeMood = ROOM_MOODS.includes(mood) ? mood : 'calme';
  return `art/rooms/${safeRoom}-${safeMood}.svg`;
}

export function roomArtUrl(roomId: string, mood: RoomMood = 'calme'): string {
  return new URL(roomArtFile(roomId, mood), baseUrl()).href;
}

export function docArtFile(docId: string): string | null {
  const entry = ILLUSTRATED_DOCS[docId];
  return entry ? `art/docs/${entry.file}.svg` : null;
}

export function docArtUrl(docId: string): string | null {
  const file = docArtFile(docId);
  return file ? new URL(file, baseUrl()).href : null;
}

export function moodLabel(mood: RoomMood, en = false): string {
  if (mood === 'calme') return en ? 'Calm' : 'Calme';
  if (mood === 'tendu') return en ? 'Tense' : 'Tendu';
  return en ? 'Panic' : 'Panique';
}

export function totalRoomIllustrations(): number {
  return ROOM_ART_IDS.length * ROOM_MOODS.length;
}
