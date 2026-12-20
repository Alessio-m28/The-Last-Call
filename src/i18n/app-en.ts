/**
 * v5.9 — textes anglais du plan de présence et des signes, chargés à la demande
 * uniquement quand un profil est en anglais (hors premier écran).
 */
import type { PresenceSignKind } from '../core/presence';

export const APP_PRESENCE_EN: Record<PresenceSignKind, { label: string; text: string; omen: string }> = {
  trace: {
    label: 'Wet footprints',
    text: 'Three pale footprints cross the room and stop in front of a door. The water is icy. The steps are too narrow for an adult.',
    omen: 'Something has left a room. The building plan has shifted.',
  },
  cold: {
    label: 'Cellar cold',
    text: 'The air in the room turned freezing in seconds. Your breath shows. On the wall, a crisp patch of condensation draws a hand at shoulder height.',
    omen: 'The cold moves into a nearby room. The plan has shifted.',
  },
  light: {
    label: 'Light gone out',
    text: 'The room’s ceiling light is dead. Not a broken bulb: the power is still there, but the light withdrew as if someone had blown on it.',
    omen: 'A light has just gone out behind you. The plan has shifted.',
  },
  sound: {
    label: 'Footsteps moving away',
    text: 'Something has just left the room. Footsteps recede down the corridor, slow, steady, then stop dead. The silence that follows weighs heavier than the noise.',
    omen: 'Footsteps move away through the building. The plan has shifted.',
  },
};

export const APP_PLAN_ROOM_EN: Record<string, { name: string; short: string }> = {
  accueil: { name: 'Reception', short: 'REC' },
  salle: { name: 'Operators’ room', short: 'OPS' },
  couloir: { name: 'Corridor', short: 'COR' },
  bureau: { name: 'Supervisor’s office', short: 'SUP' },
  repos: { name: 'Break room', short: 'BRE' },
  sanitaires: { name: 'Toilets', short: 'TOI' },
  surveillance: { name: 'Surveillance room', short: 'SUR' },
  archives: { name: 'Archives', short: 'ARC' },
  technique: { name: 'Technical room', short: 'TEC' },
  vestiaire: { name: 'Operators’ locker room', short: 'LOC' },
  palier: { name: 'Lift landing', short: 'LIF' },
  sous_sol: { name: 'Basement store room', short: 'BS' },
};
