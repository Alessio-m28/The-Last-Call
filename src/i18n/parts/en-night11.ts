// v6.0 — NUIT 11 « LA DERNIÈRE NUIT » : cinématiques, 19e et 20e fins, Dossier, indices, bandes et succès.
import { NIGHT11_CLUES, NIGHT11_CINEMATICS } from '../../data/night11';
import { CODEX_CHARACTERS, CODEX_PLACES, CODEX_CALLS } from '../../data/codex';
import { CLUES } from '../../data/clues';
import { RECORDINGS } from '../../data/archives';
import { ENDINGS } from '../../data/endings';
import { ACHIEVEMENTS } from '../../data/achievements';

const CINE_EN: Record<string, { title: string; subtitle?: string; scenes: string[] }> = {
  n11_intro: {
    title: '22 NOVEMBER 2026 — 23:02',
    subtitle: 'Bellgrave 911 centre — the last night',
    scenes: [
      '22 November 2026, 23:02. The carrier fell silent yesterday, yet the hall of the 911 centre keeps a light on above desk 04.',
      'Beneath the building, the backup studio is empty for the first time. On the console, one last line blinks: ten calls, not one more.',
      'In the Dossier, the red register has kept the trace of the hypotheses. Seven true pages, three false ones, and a blank page waiting for a name.',
      'Outside, the night of 22–23 November is the longest of the year. Somewhere on the hill, the Mireval repeater is finishing cooling down.',
      'Ten calls. Three decisions. Two endings. The last night begins.',
    ],
  },
  n11_mid: {
    title: '23 NOVEMBER 2026 — 00:59',
    subtitle: 'Thread room — the red register',
    scenes: [
      '00:59. Five calls are behind you. In the thread room, the red register opens on its last page.',
      'Nora’s voice is no longer a loop: it waits for a decision. What you answered the transmitter already weighs on what comes next.',
      'The seven true Red Thread hypotheses shine together. The three false ones remain in the margin, set aside.',
      'Five calls remain, a register to decide and a name to say. The black switchboard will not ring a third time.',
    ],
  },
  n11_outro: {
    title: 'THE LAST NIGHT ENDS',
    subtitle: 'Desk 04 — 02:40',
    scenes: [
      '02:40. The last line cuts out. The black switchboard goes dark room by room, like a building falling asleep.',
      'In the red register, the blank page has filled. What was said tonight will never be erased again.',
      'Beneath the centre, the backup studio broadcasts nothing more. The 04.4 MHz frequency has become a basement silence again.',
      'On the hill, the Bellgrave sky turns pale. The Mireval repeater is cold, and the first car drives along the Les Tilleuls road.',
      'You put the handset down. For the first time in fifteen years, nobody answers in your place: season 1 is over.',
    ],
  },
};

const ENDING_EN: Record<string, { title: string; subtitle: string; summary: string; condition: string; hint: string; memory: string; lines: string[] }> = {
  la_derniere_nuit: {
    title: 'THE LAST NIGHT',
    subtitle: 'Secret ending — Night 11 closes season 1.',
    summary: 'You completed Night 11 “The Last Night” with its eight clues and three cutscenes. The red register closes with its names and debts; line 0 cuts out one last time.',
    condition: 'Complete Night 11 “The Last Night” with all 8 clues, all 3 cutscenes and the final choice “Turn the page” (or the dawn choice without meeting all its conditions).',
    hint: 'Night 11 opens after Night 10. Listen to the ten calls, gather the eight clues, watch the three cutscenes and go to the end of the last line.',
    memory: 'On the morning of 23 November 2026, the Bellgrave 911 centre has no switchboard left. On desk 04, a new sheet carries one sentence: “The night is over.”',
    lines: [
      '02:40. The last line cuts out. The black switchboard goes dark room by room, like a building falling asleep.',
      'In the red register, the seven true hypotheses and the three false ones remain copied side by side. Season 1 stops there, with its names and debts.',
      'Maëlle Voss receives the duty tape from Claire Delcourt. Ilya Voss leaves the utility room without looking back. Neither asks the carrier to return.',
      'On the hill, the Mireval repeater finishes cooling down. The Bellgrave sky turns pale without the loop closing quite completely: one blank page remains in the register.',
      'You put the handset down. For the first time in fifteen years, nobody answers in your place. The 911 centre no longer belongs to the night.',
      'In the morning, a woman from the town hall closes the car park gate. On the fence, a notice says the site is “closed for season closure”. Nobody yet knows what the next season will keep of you.',
    ],
  },
  aube_claire: {
    title: 'CLEAR DAWN',
    subtitle: 'Perfect ending — Nights 10 and 11 cleared without a mistake, the complete Red Thread.',
    summary: 'You gave Nora’s voice back, linked the seven true threads, said your name and held the dawn. No mistake in Night 10, none in Night 11: the loop, the Thread and SUTURE’s debt close together.',
    condition: 'Clear Night 10 without a mistake (8 clues, 2 cutscenes, “Broadcast”, complete Red Thread) then Night 11 without a mistake (8 clues, 3 cutscenes, choices “Give the voice back”, “Link the seven true threads”, “Say your name” and final choice “Hold the dawn”).',
    hint: 'The 20th ending demands perfection: all seven true Red Thread hypotheses, the 18th ending “The Transmitter” already unlocked, then every right decisive choice and no slip in Night 11.',
    memory: 'On 23 November 2026, at 07:12, the sun rises over Bellgrave. Léo Vasseur leaves the 911 centre with no badge, no open line, and his name.',
    lines: [
      'You give Nora’s voice back to Maëlle. The loop comes loose from the carrier like a thread undone, without tearing the page out.',
      'In the thread room, you link the seven true hypotheses. The red register closes on evidence, not on a debt: every name is written there in plain sight.',
      'On the last line, you say your name and your mother’s. “Léo Vasseur. My son. Then the last line will not be a loop: it will be an answer.”',
      'You hold the dawn. The 04.4 MHz carrier falls silent, the Mireval repeater is cold, and for the first time light enters the thread room.',
      'Maëlle Voss hears Nora’s voice one last time, then gives the tape back to her mother. Ilya Voss rests his hand on Léo’s shoulder. Claire Delcourt files the “site closure” folder without mentioning SUTURE.',
      '07:12. Léo leaves the 911 centre. The sun rises over Bellgrave. Twenty endings, twenty pages: season 1 is closed debt-free, and the last night finally belongs to day.',
    ],
  },
};

const CLUE_EN: Record<string, { title: string; text: string }> = {
  n11_dossier_final: { title: 'The last-night file', text: 'Claire Delcourt found an unarchived SUTURE folder: “Bellgrave — site closure, night of 22–23 November 2026”. It schedules ten calls and one voice to give back.' },
  n11_maelle_verite: { title: 'What Maëlle asks', text: 'Maëlle Voss does not want to hear Nora’s voice: she wants to know what SUTURE did with hers, and why nobody answered Ilya for three months.' },
  n11_voix_rendue: { title: 'The voice returned', text: 'A carrier keeps a voice only if someone gives it back. Returning Nora’s voice to Maëlle cuts the loop better than any switch.' },
  n11_ilya_passe: { title: 'Ilya’s past', text: 'Ilya Voss knew Nora Vasseur at the switchboard in 2011. He handed six-year-old Léo to Hélène Ferrand the night of the fire. He never stopped paying that debt.' },
  n11_fil_relie: { title: 'Seven threads, one register', text: 'Linking the seven true hypotheses does not close the Red Thread: it turns it into evidence. Cutting the register erases names, not the debt.' },
  n11_nuit_incendie: { title: 'The night of the fire', text: 'On 14 March 2011, Nora called 911 from Les Tilleuls. Ilya answered, then SUTURE cut the line. Nora died holding the stairwell door open so Léo could get out.' },
  n11_nom_dit: { title: 'The player’s name', text: 'Léo Vasseur spent his life answering other people’s calls. Saying his name and his mother’s on the last line means accepting he is someone, not only an operator.' },
  n11_derniere_page: { title: 'The last page', text: 'The last page of the red register is not written. It fills with your choice: turn the page to close the night, or hold the dawn to close the season debt-free.' },
};

const CHAR_EN: Record<string, [string, string, string]> = {
  nora_derniere_ligne: ['Nora Vasseur — last line', 'Returned voice — Night 11, 02:14', 'On the last line of Night 11, Nora’s voice is no longer a loop: she asks Léo who he is. She does not want him to answer like an operator, but to say his name and hers.'],
  leo_derniere_nuit: ['Léo Vasseur — last night', 'Desk 04 operator — season 1 conclusion', 'Léo grew up at Les Tilleuls; Nora held the stairwell door open to let him out in 2011, and Ilya gave him to Hélène Ferrand. Night 11 asks him to give the voice back, link the seven true threads and say his name.'],
};
const PLACE_EN: Record<string, [string, string, string]> = {
  hall_derniere_nuit: ['911 centre hall — 23:02', 'Ground floor of the 911 centre — Night 11', 'The hall of the 911 centre keeps a light on above desk 04 during Night 11. There the black switchboard rings one last time, before the last line cuts out at 02:40.'],
  cage_tilleuls_2011: ['Les Tilleuls stairwell — 2011', 'Les Tilleuls residence — 14 March 2011 — Night 11', 'The stairwell door at Les Tilleuls was blocked by a piece of furniture the night of the fire. Nora Vasseur held it open with all her weight to let six-year-old Léo out. Camera 3 of Night 11 shows that moment.'],
};
const CALL_EN: Record<string, [string, string, string]> = {
  n11_c01: ['The closure file', 'Claire Delcourt — city archives', 'Claire Delcourt finds a SUTURE folder “Bellgrave — site closure, night of 22–23 November 2026”. She announces ten calls and one voice to give back.'],
  n11_c03: ['Decision: the transmitter', 'The transmitter — last carrier', 'The last carrier waits for a decision: give Nora’s voice back to Maëlle to close the loop, or keep it. Giving the voice back is the right choice.'],
  n11_c06: ['Decision: the Thread', 'Thread room — red register', 'The red register is open on its last page. Linking the seven true threads turns the Red Thread into evidence; cutting the register erases names without closing the debt.'],
  n11_c09: ['Decision: your name', 'Nora Vasseur — last line', 'Nora asks Léo who he is, not the desk number but himself. Saying his name and Nora’s opens the last page; staying anonymous closes the dawn.'],
  n11_c10: ['The last page', 'The switchboard — last line', 'Last line of season 1. Turning the page closes the night; holding the dawn, a choice visible only with a perfect Night 10 and the complete Red Thread, closes the season debt-free.'],
};
const REC_EN: Record<string, [string, string[]]> = {
  rec_n11_voix_rendue: ['Duty tape — the voice returned', [
    '04.4 MHz carrier. Last loop in progress.',
    'This is Nora, I am at the switchboard, can anyone hear me?',
    'The voice comes loose from the carrier. It does not repeat: it says thank you, and falls silent.',
    'Léo Vasseur. My son. Then the last line will not be a loop: it will be an answer.',
    'Carrier closed. The Mireval repeater is cold.',
  ]],
  rec_n11_cloture_suture: ['SUTURE tape — site closure', [
    'Unarchived SUTURE folder. “Bellgrave — site closure, night of 22–23 November 2026”.',
    'Ten calls to process. Three decisions. One voice to give back.',
    'The last page of the red register is not written. It fills with your choice.',
    'End of tape. File closed without mentioning SUTURE.',
  ]],
};

export const EN_NIGHT11: Record<string, string> = {};
for (const [id, def] of Object.entries(NIGHT11_CINEMATICS)) {
  const en = CINE_EN[id];
  if (!en) continue;
  EN_NIGHT11[def.title] = en.title;
  if (def.subtitle && en.subtitle) EN_NIGHT11[def.subtitle] = en.subtitle;
  def.scenes.forEach((scene, i) => {
    if (en.scenes[i]) EN_NIGHT11[scene.text] = en.scenes[i];
  });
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
  for (const [fr, tr] of pairs) if (fr && tr) EN_NIGHT11[fr] = tr;
  (def.lines ?? []).forEach((line: string, i: number) => {
    if (en.lines[i]) EN_NIGHT11[line] = en.lines[i];
  });
}
for (const [id, en] of Object.entries(CLUE_EN)) {
  const clue = CLUES[id];
  if (!clue) continue;
  EN_NIGHT11[clue.title] = en.title;
  EN_NIGHT11[clue.text] = en.text;
}
for (const [id, en] of Object.entries(CHAR_EN)) {
  const c = CODEX_CHARACTERS.find((x) => x.id === id);
  if (!c) continue;
  EN_NIGHT11[c.name] = en[0];
  EN_NIGHT11[c.role] = en[1];
  EN_NIGHT11[c.text] = en[2];
}
for (const [id, en] of Object.entries(PLACE_EN)) {
  const p = CODEX_PLACES.find((x) => x.id === id);
  if (!p) continue;
  EN_NIGHT11[p.name] = en[0];
  EN_NIGHT11[p.floor] = en[1];
  EN_NIGHT11[p.floor] = en[1];
  EN_NIGHT11[p.text] = en[2];
}
for (const [id, en] of Object.entries(CALL_EN)) {
  const c = CODEX_CALLS.find((x) => x.id === id);
  if (!c) continue;
  EN_NIGHT11[c.title] = en[0];
  EN_NIGHT11[c.from] = en[1];
  EN_NIGHT11[c.text] = en[2];
}
for (const [id, en] of Object.entries(REC_EN)) {
  const r = RECORDINGS[id];
  if (!r) continue;
  EN_NIGHT11[r.title] = en[0];
  r.lines.forEach((line, i) => {
    if (en[1][i]) EN_NIGHT11[line.text] = en[1][i];
  });
}
const ACH_EN: Record<string, [string, string]> = {
  n11_derniere_nuit: ['The last night', 'Complete Night 11 “The Last Night”.'],
  n11_notebook: ['Last-night notebook', 'Gather all eight clues in Night 11.'],
  n11_trois_bobines: ['The three last-night reels', 'Watch all three Night 11 cutscenes.'],
  n11_aube: ['Clear dawn', 'Unlock the 20th perfect ending, “Clear Dawn”.'],
  ngplus_first: ['Knowledge kept', 'Clear one night in New Game +.'],
  ngplus_all: ['All eleven nights replayed', 'Complete all eleven New Game + nights in one run.'],
  ngplus_mastery: ['Absolute mastery', 'Reach 100% mastery in New Game +.'],
  ngplus_ten: ['Four thousand points', 'Reach 4,000 points in New Game +.'],
};
for (const [id, en] of Object.entries(ACH_EN)) {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a) continue;
  EN_NIGHT11[a.title] = en[0];
  EN_NIGHT11[a.description] = en[1];
}
// Libellés d'interface de la nuit 11 et de la Nouvelle partie +.
Object.assign(EN_NIGHT11, {
  'LA DERNIÈRE NUIT': 'THE LAST NIGHT',
  'Nuit du 22 au 23 novembre 2026 — la conclusion': 'Night of 22–23 November 2026 — the conclusion',
  '25 à 35 min': '25 to 35 min',
  'La dernière nuit': 'The Last Night',
  'AUBE CLAIRE': 'CLEAR DAWN',
  'La voix rendue': 'The voice returned',
  'Nouvelle partie + — Maîtrise': 'New Game + — Mastery',
});

// v6.3 — Deuxième écoute : nouveaux indices cachés, 21e et 22e fins.
Object.assign(EN_NIGHT11, {
  'Le souffle avant la réponse': 'The breath before the answer',
  'Sur l’appel de Berthe Lemoine, un souffle court et trop régulier précède sa première phrase. Il ne vient pas de son combiné : la ligne 0 était déjà ouverte, et quelqu’un écoutait avant le décroché.': 'On Berthe Lemoine’s call, a short, too-steady breath precedes her first sentence. It does not come from her handset: line 0 was already open, and someone was listening before pickup.',
  'L’hésitation sur le nom': 'The hesitation over the name',
  'La voix de femme du numéro résilié commence un nom, s’interrompt, puis dit « personne ». Deux syllabes retenues affleurent dans le souffle : « No… ra ». La ligne a effacé un prénom sans pouvoir l’oublier.': 'The woman’s voice on the disconnected number starts a name, stops, then says “nobody”. Two held-back syllables surface in the breath: “No… ra”. The line erased a first name without being able to forget it.',
  'Le mot à l’envers': 'The backward word',
  'À la fin de l’appel de Claire Delcourt, le grésillement joue un mot à l’envers : « SLEULLIT ». Remis à l’endroit, c’est « TILLEULS » — et sous la buée du registre, deux lettres se lisent : « LIEZ ».': 'At the end of Claire Delcourt’s call, the static plays a backward word: “SLUEILLIT”. Right way round, it is “TILLEULS” — and under the fog on the register, two letters can be read: “LINK”.',
  'LA DEUXIÈME ÉCOUTE': 'THE SECOND LISTEN',
  'Fin secrète — ce que la ligne taisait à la première écoute.': 'Secret ending — what the line kept from the first listen.',
  'Fin parfaite exigeante — indices cachés, hypothèses cachées, nuits 10 et 11 sans faute.': 'Demanding perfect ending — hidden clues, hidden hypotheses, flawless Nights 10 and 11.',
  'DOUBLE AUBE': 'DOUBLE DAWN',
  'La voix étouffée avant le nom': 'The voice held back before the name',
  'Nora relie les Tilleuls': 'Nora links Les Tilleuls',
  'La ligne respire deux fois': 'The line breathes twice',
  'Contraste élevé': 'High contrast',
  'Réduire les tremblements d’écran': 'Reduce screen shake',
  'Quatre tailles — petit, normal, grand, très grand : agrandit toute l’interface, les appels et les dialogues, sans changer le monde.': 'Four sizes — small, normal, large, extra large: enlarges the whole interface, calls and dialogues, without changing the world.',
});
