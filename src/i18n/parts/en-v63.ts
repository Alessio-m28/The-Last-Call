// v6.3 — traductions anglaises des 3 recoupements cachés et des 21e/22e fins.
import { DEDUCTIONS } from '../../data/deductions';
import { ENDINGS } from '../../data/endings';

const DEDUCTION_EN: Record<string, [string, string]> = {
  sl_souffle_hesitation: [
    'The voice held back before the name',
    'The breath before Berthe Lemoine and the hesitation over “No… ra” come from the same line. Someone was breathing before every call and holding Nora’s first name back: line 0 kept her voice in reserve.',
  ],
  sl_hesitation_mot: [
    'Nora links the Tilleuls',
    'The erased first name and “TILLEULS” read backwards answer each other: Nora never left the Tilleuls line. The reversed word is not a tape fault, it is an order to the listener: link.',
  ],
  sl_mot_souffle: [
    'The line breathes twice',
    'The line breathes before speaking and speaks backwards after hanging up. Both layers come from the same switchboard: the second listen does not add a noise, it reveals a voice that was waiting for a second listen.',
  ],
};

const ENDING_EN: Record<string, { title: string; subtitle: string; summary: string; condition: string; hint: string; memory: string; lines: string[] }> = {
  seconde_ecoute: {
    title: 'THE SECOND LISTEN',
    subtitle: 'Secret ending — what the line kept from the first listen.',
    summary:
      'You replayed three calls until you heard what the line was hiding: a breath before the answer, a hesitation over Nora’s first name, a word played backwards in the register. On the last call of Night 11, you chose to listen to the second line: the switchboard answered twice.',
    condition:
      'Discover the 3 hidden clues of the Second Listen (2nd listen of n1_c01, n4_c01 and n9_c02 in Free Listen), then choose “Listen to the second line” on the last call of Night 11.',
    hint:
      'Every call hides a layer that the first listen does not give. Replay them from the Dossier: three of them carry a hidden clue, and the last page of Night 11 waits for a second listen.',
    memory:
      'On desk 04’s tray, the handset repeats your name with a breath of delay. For the first time, the line no longer hides what it knows.',
    lines: [
      '02:41. You do not hang up. You leave the last page open and say: “I am listening a second time.”',
      'On the line, the breath that preceded Berthe Lemoine returns in Nora’s voice. The hesitation over her first name comes undone: “Nora Vasseur, desk 04, 14 March 2011.”',
      'In the red register, the backward word turns the right way round. “TILLEULS” then “LINK”: the line never asked to be switched off, it asked to be listened to a second time.',
      'The black switchboard repeats every Night 11 call with one more layer. Under the voices, Maëlle, Ilya, Claire and Suzanne hear what the first listen had erased.',
      'The 04.4 MHz carrier does not fall silent: it drops a tone and lets the real voice through. The loop is no longer a prison, it is a tape one agrees to replay to the end.',
      'In the morning, Claire Delcourt adds a card to the file: “Second listen, 23 November 2026, 02:41. The line spoke twice.” Under the fog, two syllables finally stand upright: No-ra.',
    ],
  },
  aube_double: {
    title: 'DOUBLE DAWN',
    subtitle: 'Demanding perfect ending — hidden clues, hidden hypotheses, flawless Nights 10 and 11.',
    summary:
      'You gathered the three hidden clues, linked their three hypotheses on the investigation board, then cleared Night 10 and Night 11 without a single mistake. On the last call, you held the double dawn: the line was heard twice, and the season closes twice debt-free.',
    condition:
      'Gather the 3 hidden clues, validate the 3 hidden hypotheses on the investigation board, hold the 18th ending “The Transmitter” and clear Night 10 then Night 11 without a mistake (8 clues, 3 cutscenes, 3 correct decisive choices), then choose “Hold the double dawn”.',
    hint:
      'The 22nd ending demands everything: the 3 hidden clues, their 3 cross-links validated on the board, and flawless Nights 10 and 11. Nothing must stay in the dark, not even the breath.',
    memory:
      'On 23 November 2026, two dawns rise over Bellgrave: the dawn of day, and the dawn of the line that has finally stopped being kept silent. Twenty-two pages, twenty-two endings, no debt.',
    lines: [
      '02:42. You hold the handset in one hand and the red register in the other. On the blank page, three words appear in order: breath, name, Tilleuls.',
      'You listened to every call twice. The three hidden clues are there, and on the investigation board the three hidden threads cross without burning a single card.',
      'Nora Vasseur breathes before speaking, then says her name without hesitating. Line 0 has nothing left to hold back: it gives Maëlle her father’s voice, Ilya the name of the woman he did not save, Léo the night he did not live.',
      'The red register closes on seven true pages, three false ones set aside and three hidden cross-links. The Mireval relay cools before daybreak; the 04.4 MHz carrier becomes a simple cellar silence again.',
      'You say your name, your mother’s name, and the name of the line that listened to you twice. “Léo Vasseur. Son of Nora. Second listen complete.”',
      'The black switchboard goes dark without one breath too many. In the corridor, Nora’s silhouette no longer counts the tiles: she looks at the dawn, then turns back to you and smiles.',
      '07:12. The sun rises twice over Bellgrave: in the sky, and in the sentence Claire Delcourt writes on the closure card. Twenty-two endings, twenty-two pages: season 1 is closed debt-free, and the second listen finally belongs to the day.',
    ],
  },
};

export const EN_V63: Record<string, string> = {};
for (const [id, [title, text]] of Object.entries(DEDUCTION_EN)) {
  const def = DEDUCTIONS.find((d) => d.id === id);
  if (!def) continue;
  EN_V63[def.title] = title;
  EN_V63[def.text] = text;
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
  for (const [fr, tr] of pairs) if (fr && tr) EN_V63[fr] = tr;
  (def.lines ?? []).forEach((line, i) => {
    if (en.lines[i]) EN_V63[line] = en.lines[i];
  });
}
