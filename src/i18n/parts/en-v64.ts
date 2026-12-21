// v6.4 — traductions anglaises du plateau (doute), de la nuit 13, des 23e/24e fins, indices, lieux et appels.
import { DEDUCTIONS } from '../../data/deductions';
import { ENDINGS } from '../../data/endings';
import { CLUES } from '../../data/clues';
import { CODEX_CALLS, CODEX_PLACES } from '../../data/codex';

const DEDUCTION_EN: Record<string, [string, string]> = {
  n13_rumeur_poste15: [
    'The repeater that talks',
    'The repeater rumour and the voice on desk 15 seem to point to the same culprit: Mireval. In truth, the voice comes from a line wired in parallel inside the centre, and the repeater has been cold for four months. This deduction backs a false lead: dialogue changes until it is repaired.',
  ],
  n13_souffle_tilleuls: [
    'The relief listens to Les Tilleuls again',
    'The breath before Berthe and the word TILLEULS turned the right way round come from the same line: the relief does not replace the voices of the Second Listen, it listens to them again to set them straight.',
  ],
};

const ENDING_EN: Record<string, { title: string; subtitle: string; summary: string; condition: string; hint: string; memory: string; lines: string[] }> = {
  relais_tenu: {
    title: 'THE RELIEF',
    subtitle: 'Secret ending — desk 15 gives the handset back at 05:58.',
    summary: 'You held the Night 13 shift: six calls, six clues, and desk 15 given back out loud. The Bellgrave 911 centre reopens onto daylight, and someone else will take the next relief.',
    condition: 'Complete Night 13 “The Relief” with all 6 calls, all 6 clues and the final choice “Take the relief” at 05:58.',
    hint: 'Night 13 opens after Night 11. Listen to the six calls, gather the six clues and take the relief on the last call.',
    memory: 'At 05:58, desk 15 gives the handset back. On the quay, a new sign reads “Relief” — and the word TILLEULS is finally written the right way round.',
    lines: [
      '05:58. You put down the desk 15 handset without quite hanging up: you give it back, as the sheet asks, out loud.',
      '“Relief taken.” Line 0 repeats the sentence in your voice, then falls silent. The new switchboard shows a completed shift, six filed calls, six clues in the notebook.',
      'On the relief quay, Hélène Ferrand holds the sign. The word TILLEULS is no longer backwards: someone listened to the three hidden layers again and set them upright.',
      'In the operators’ room, desk 04 stays dark. Desk 15 keeps a new sheet where your name is written in pencil: “held the shift without lighting the line”.',
      'You walk out through the glass door. Bellgrave wakes, windows lighting one by one. Behind you, the switchboard no longer rings: it simply waits for someone for the next night.',
    ],
  },
  fil_repare: {
    title: 'THE REPAIRED THREAD',
    subtitle: 'Repaired ending — a false deduction was recognised and repaired during the night.',
    summary: 'You followed the repeater rumour, saw the lead get lost and dialogue change, then stepped back on your deduction. By repairing the thread before 05:58, you closed the doubt: desk 15 falls silent debt-free.',
    condition: 'During Night 13, follow the repeater rumour lead then choose “Step back on the deduction and check the rumour” (repaired doubt), gather all 6 clues and choose “Retake the repaired thread” on the last call.',
    hint: 'One clue in Night 13 is false. The reliability panel signals it without naming it: follow the fragile lead, lose the thread, then step back to repair the deduction. The 24th ending only exists if the doubt was repaired during the shift.',
    memory: 'On the shift sheet, the crossed-out Mireval line bears a handwritten note: “false clue recognised, thread repaired at 00:43”.',
    lines: [
      '00:41. You follow the repeater rumour. Desk 15 picks up on its own: “Relief refused.” The lead is lost, dialogue changes, the voice no longer speaks to you as an operator.',
      'You know that taste: a sheet burning. Except here, the board leaves a door open. You step back on your deduction, check the rumour, and the thread repairs itself under your fingers.',
      'The repeater rumour was the false clue. Desk 15 is not wired to Mireval: it holds through a parallel line, the same one as the Second Listen, the one that breathes before answering.',
      '05:58. You do not merely give the handset back: you retake the repaired thread. Every fragile clue is put back in place, every false deduction crossed out with a clean stroke.',
      'The new switchboard then shows a line nobody programmed: “Doubt repaired. Relief accepted debt-free.” Desk 15 falls silent, and nothing stays hooked to the line.',
      'On the quay, Hélène looks at the sign. The word TILLEULS stands upright in the wind. You now know why the relief was not a new desk: it was a mistake one agrees to repair before leaving.',
    ],
  },
};

const CLUE_EN: Record<string, [string, string]> = {
  n13_relais_ordre: [
    'The relief order',
    'The new Bellgrave switchboard came with a relief sheet: “Desk 15 — take line 0 without lighting it, ten minutes per call, give the handset back at the end of the shift.”',
  ],
  n13_souffle_relais: [
    'The relief breath',
    'Under the first caller’s voice, a steady breath precedes every sentence. It is the same breath as Berthe Lemoine’s on the second listen: line 0 listens before answering.',
  ],
  n13_faux_relais: [
    'The repeater rumour',
    'A technician claims the relief goes through the Mireval repeater, still running since 2011, and that cutting its power is enough to free desk 15. No technical sheet confirms this version.',
  ],
  n13_voix_poste15: [
    'The voice on desk 15',
    'Every five minutes, desk 15 picks up on its own and a woman’s voice announces: “Relief pending, do not leave the desk.” The voice comes from a line wired in parallel, not from the new switchboard.',
  ],
  n13_tilleuls_relais: [
    'Les Tilleuls answer',
    'A call from Les Tilleuls introduces itself as “the relief quay”. Behind the voice, the word TILLEULS is heard the right way round: someone turned the backward word from the Second Listen back the right way.',
  ],
  n13_heure_relève: [
    '05:58, the hour of the relief',
    'Every shift sheet of the 911 centre reads 05:58, the hour when the 1974 switchboard handed back the handset. The relief is not a new desk: it is a place given back out loud.',
  ],
};

const PLACE_EN: Record<string, [string, string, string]> = {
  poste_15: [
    'Desk 15 — new switchboard',
    'Bellgrave 911 operators’ room — Night 13',
    'New switchboard installed for the Night 13 shift. Desk 15 picks up on its own every five minutes and repeats “Relief pending, do not leave the desk”. Its voice comes from a line wired in parallel, not from the new switchboard.',
  ],
  quai_relève: [
    'The relief quay',
    'Rear of the 911 centre — Night 13',
    'Service quay behind the 911 centre, where shift sheets change hands. Hélène Ferrand finds a “Relief” sign there and the word TILLEULS finally written the right way round, after the Second Listen.',
  ],
};

const CALL_EN: Record<string, [string, string, string]> = {
  n13_c02: [
    'The breath under the relief',
    'Berthe Lemoine — line 0',
    'Berthe Lemoine asks you to listen before answering: someone breathes before her. With the three hidden clues of the Second Listen, the breath, the hesitation over the name and the backward word reveal that the relief listens again instead of replacing.',
  ],
  n13_c06: [
    'The relief',
    'Desk 15 — last line',
    'At 05:57, desk 15 asks for the handset to be given back out loud. Taking the relief opens the 23rd ending; retaking the repaired thread is only possible if a false deduction was recognised and repaired during the night, for the 24th ending “The Repaired Thread”.',
  ],
};

export const EN_V64: Record<string, string> = {};
for (const [id, [title, text]] of Object.entries(DEDUCTION_EN)) {
  const def = DEDUCTIONS.find((d) => d.id === id);
  if (!def) continue;
  EN_V64[def.title] = title;
  EN_V64[def.text] = text;
}
for (const [id, en] of Object.entries(ENDING_EN)) {
  const def = ENDINGS[id];
  if (!def) continue;
  const pairs: Array<[string | undefined, string | undefined]> = [
    [def.title, en.title],
    [def.subtitle, en.subtitle],
    [def.summary, en.summary],
    [def.condition, en.condition],
    [def.hint, en.hint],
    [def.memory, en.memory],
  ];
  for (const [fr, tr] of pairs) if (fr && tr) EN_V64[fr] = tr;
  (def.lines ?? []).forEach((line, i) => {
    if (en.lines[i]) EN_V64[line] = en.lines[i];
  });
}
for (const [id, [title, text]] of Object.entries(CLUE_EN)) {
  const def = CLUES[id];
  if (!def) continue;
  EN_V64[def.title] = title;
  EN_V64[def.text] = text;
}
for (const [id, [name, floor, text]] of Object.entries(PLACE_EN)) {
  const def = CODEX_PLACES.find((p) => p.id === id);
  if (!def) continue;
  EN_V64[def.name] = name;
  EN_V64[def.floor] = floor;
  EN_V64[def.text] = text;
}
for (const [id, [title, from, text]] of Object.entries(CALL_EN)) {
  const def = CODEX_CALLS.find((c) => c.id === id);
  if (!def) continue;
  EN_V64[def.title] = title;
  EN_V64[def.from] = from;
  EN_V64[def.text] = text;
}

// v6.4 — 8 nouveaux succès (plateau, doute, nuit 13).
Object.assign(EN_V64, {
  'Liège sans frontières': 'Borderless cork',
  'Zoomer ou déplacer le plateau d’enquête : la vue est enregistrée dans tlc.plateau.v1.': 'Zoom or pan the investigation board: the view is saved in tlc.plateau.v1.',
  'Chaque fiche à sa place': 'Every card in its place',
  'Déplacer une fiche sur le liège et enregistrer sa disposition.': 'Move a card on the cork board and save its layout.',
  'Cinq fils de lecture': 'Five reading threads',
  'Regrouper les fiches du plateau par thème.': 'Group the board’s cards by theme.',
  'Le fil réparé': 'The repaired thread',
  'Reconnaître une déduction appuyée sur un indice faux et revenir en arrière pour la corriger.': 'Recognise a deduction supported by a false clue and step back to repair it.',
  'La relève': 'The relief',
  'Terminer la nuit 13 « La relève ».': 'Complete Night 13 “The Relief”.',
  'Six appels, une garde': 'Six calls, one shift',
  'Classer les six appels de la nuit 13.': 'File all six calls of Night 13.',
  'Le carnet de relève': 'The relief notebook',
  'Réunir les six indices de la nuit 13, dont deux indices fragiles.': 'Gather all six clues of Night 13, including two fragile clues.',
  'Vingt-quatre pages': 'Twenty-four pages',
  'Débloquer la 23e fin « La relève » ou la 24e fin « Le fil réparé ».': 'Unlock the 23rd ending “The Relief” or the 24th ending “The Repaired Thread”.',
});
