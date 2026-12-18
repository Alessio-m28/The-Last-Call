import type { Speaker } from '../core/types';

export interface CharacterDef {
  name: string;
  role: string;
  portrait?: string;
  /** Pitch used by the generated "voice" blips. */
  pitch: number;
}

export const CHARACTERS: Record<Speaker, CharacterDef> = {
  narrateur: { name: '', role: '', pitch: 160 },
  vous: { name: 'Léo Vasseur', role: 'Opérateur 911 — poste 04', portrait: 'art/leo.jpg', pitch: 205 },
  appelant: { name: 'Appelant', role: 'Appel 911', pitch: 160 },
  inconnu: { name: 'Numéro inconnu', role: 'Origine non identifiée', pitch: 145 },
  systeme: { name: 'SYSTÈME', role: 'RVA-6', pitch: 900 },
  superviseur: { name: 'R. Kessler', role: 'Superviseur de site', portrait: 'art/kessler.jpg', pitch: 130 },
  ines: { name: 'Inès Ferrand', role: 'Opératrice 911 — poste 02', portrait: 'art/ines.jpg', pitch: 300 },
  sonia: { name: 'Sonia Varga', role: 'Opératrice 911 — surveillance', portrait: 'art/sonia.jpg', pitch: 250 },
  kessler: { name: 'Roland Kessler', role: 'Superviseur de site', portrait: 'art/kessler.jpg', pitch: 130 },
  ilya: { name: 'I. VOSS', role: 'Poste 04 — archivé', portrait: 'art/ilya.jpg', pitch: 118 },
  operateur: { name: 'Opérateur 911', role: 'Interne', pitch: 190 },
  voix: { name: 'VOIX', role: 'Signal non attribué', pitch: 120 },
  radio: { name: 'Radio', role: 'Fréquence de service', pitch: 170 },
};

export const NIGHT_TITLES: Record<number, string> = {
  1: 'FIRST SHIFT',
  2: 'UNKNOWN CALLER',
  3: 'THE RECORDING',
  4: 'THE INCIDENT',
  5: 'NOBODY IS HERE',
  6: 'THE LAST CALL',
};

export const NIGHT_DATES: Record<number, string> = {
  1: 'Nuit du 12 au 13 novembre 2026',
  2: 'Nuit du 13 au 14 novembre 2026',
  3: 'Nuit du 14 au 15 novembre 2026',
  4: 'Nuit du 15 au 16 novembre 2026',
  5: 'Nuit du 16 au 17 novembre 2026',
  6: 'Nuit du 17 au 18 novembre 2026',
};

export function speakerName(who: Speaker, caller?: string): string {
  if (who === 'appelant' && caller) return caller;
  return CHARACTERS[who]?.name || who;
}

export function speakerRole(who: Speaker): string {
  return CHARACTERS[who]?.role || '';
}
