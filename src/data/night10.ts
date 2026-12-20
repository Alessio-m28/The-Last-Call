/**
 * v5.9 — NUIT 10 « L'ÉMETTEUR » (contenu bilingue FR/EN).
 *
 * Dernier appel de l'arc : neuf appels entrants, huit indices, deux
 * cinématiques, un choix final (émettre ou éteindre) et la 18e fin cachée
 * `l_emetteur`, qui exige en plus les sept hypothèses justes du Fil rouge.
 * Module chargé à la demande ; les compteurs historiques ne changent pas.
 */
import type { CinematicDef } from '../core/types';
import type { Night0Clue, Night0Line, Night0Text } from './night0';

export type Night10Text = Night0Text;
export type Night10Line = Night0Line;
export interface Night10Choice {
  label: Night10Text;
  tag?: string;
  next: string;
  note?: Night10Text;
  /** Choix final : diffuser la vérité (`emettre`) ou éteindre l'émetteur (`eteindre`). */
  final?: 'emettre' | 'eteindre';
}
export interface Night10Node {
  id: string;
  lines: Night10Line[];
  choices?: Night10Choice[];
  next?: string;
}
export interface Night10Call {
  id: string;
  label: Night10Text;
  from: Night10Text;
  number: string;
  clock: string;
  ambient?: boolean;
  start: string;
  nodes: Night10Node[];
  clues: string[];
}
export type Night10Clue = Night0Clue;

export const NIGHT10_META = {
  night: 10,
  title: { fr: "L'ÉMETTEUR", en: 'THE TRANSMITTER' },
  subtitle: { fr: 'Nuit du 21 au 22 novembre 2026 — le dernier appel', en: 'Night of 21–22 November 2026 — the last call' },
  duration: { fr: '20 à 30 min', en: '20 to 30 min' },
};

export const NIGHT10_BRIEFING: Night10Text[] = [
  {
    fr: "22 h 04. Le centre 911 de Bellgrave est vide, mais le poste 04 capte une porteuse sur 04,4 MHz : un émetteur de secours SUTURE, installé en 2011 sous le bâtiment, diffuse encore la voix de Nora Vasseur.",
    en: '22:04. The Bellgrave 911 centre is empty, yet desk 04 picks up a carrier on 04.4 MHz: a SUTURE backup transmitter, installed beneath the building in 2011, is still broadcasting Nora Vasseur’s voice.',
  },
  {
    fr: "Neuf appels vont remonter jusqu'à la source : l'émetteur, l'antenne de Bellgrave, la bande de Nora, le registre rouge, le technicien de 06 h 00 et la vérité de SUTURE. Huit indices permettent de comprendre ce que la machine attend.",
    en: 'Nine calls will follow the signal back to its source: the transmitter, the Bellgrave antenna, Nora’s tape, the red register, the 06:00 technician and the truth about SUTURE. Eight clues show what the machine is waiting for.',
  },
  {
    fr: "Au dernier appel, il faudra choisir : émettre la vérité sur la même fréquence, ou éteindre l'émetteur pour de bon. La fin cachée « L'émetteur » exige les sept hypothèses justes du Fil rouge dans le Dossier.",
    en: 'On the last call, you will have to choose: broadcast the truth on the same frequency, or shut the transmitter down for good. The hidden ending “The Transmitter” requires all seven true Red Thread hypotheses in the Dossier.',
  },
  {
    fr: "Votre progression est gardée à part (`tlc.night10.v1`) : ni les sauvegardes 1 à 7, ni la nuit 0, ni les nuits 8 et 9, ni les autres profils ne sont touchés.",
    en: 'Your progress is kept separately (`tlc.night10.v1`): neither saves 1–7, nor Night 0, nor Nights 8 and 9, nor other profiles are touched.',
  },
];

export const NIGHT10_CLUES: Record<string, Night10Clue> = {
  n10_frequence_044: {
    id: 'n10_frequence_044',
    title: { fr: 'La porteuse 04,4 MHz', en: 'The 04.4 MHz carrier' },
    text: {
      fr: "Le poste 04 reçoit une porteuse sur 04,4 MHz, la fréquence d'un émetteur de secours SUTURE que le standard de 1974 ne connaît pas. Elle diffuse une voix de femme en boucle depuis 2011.",
      en: 'Desk 04 picks up a carrier on 04.4 MHz, the frequency of a SUTURE backup transmitter the 1974 switchboard does not know. It has been looping a woman’s voice since 2011.',
    },
  },
  n10_emetteur_2011: {
    id: 'n10_emetteur_2011',
    title: { fr: "L'émetteur de secours", en: 'The backup transmitter' },
    text: {
      fr: "SUTURE a installé en mars 2011 un émetteur de secours dans l'ancien studio du sous-sol. Il devait prendre le relais des lignes coupées ; il a enregistré l'appel de Nora Vasseur et n'a plus jamais cessé de l'émettre.",
      en: 'In March 2011 SUTURE installed a backup transmitter in the old basement studio. It was meant to take over cut lines; it recorded Nora Vasseur’s call and never stopped broadcasting it.',
    },
  },
  n10_antenne_relais: {
    id: 'n10_antenne_relais',
    title: { fr: "L'antenne de Bellgrave", en: 'The Bellgrave antenna' },
    text: {
      fr: "L'antenne du toit relaie la porteuse jusqu'au relais de Mireval, puis revient sur toutes les lignes du centre. C'est pour cela que chaque téléphone de Bellgrave sonne à 02 h 14 : il reçoit l'émission de 2011.",
      en: 'The roof antenna relays the carrier to the Mireval repeater, then back into every line of the centre. That is why every phone in Bellgrave rings at 02:14: it receives the 2011 broadcast.',
    },
  },
  n10_voix_leo: {
    id: 'n10_voix_leo',
    title: { fr: 'La voix du poste 04', en: 'The voice of desk 04' },
    text: {
      fr: "Depuis la nuit 8, l'émetteur utilise la voix de Léo comme jingle de relève. Chaque opérateur qui décroche cède une phrase à la boucle ; la machine la rejoue pour attirer le suivant.",
      en: 'Since Night 8, the transmitter has used Léo’s voice as its handover jingle. Every operator who picks up gives one sentence to the loop; the machine plays it back to draw in the next one.',
    },
  },
  n10_nora_emission: {
    id: 'n10_nora_emission',
    title: { fr: "L'émission de Nora", en: 'Nora’s broadcast' },
    text: {
      fr: "La voix qui tourne sur 04,4 MHz est celle de Nora Vasseur, enregistrée le 14 mars 2011 à 23 h 41. Elle répète : « Ici Nora, je suis au standard, quelqu'un m'entend ? » Sa fille Maëlle n'a jamais répondu.",
      en: 'The voice looping on 04.4 MHz is Nora Vasseur’s, recorded on 14 March 2011 at 23:41. She repeats: “This is Nora, I am at the switchboard, can anyone hear me?” Her daughter Maëlle never answered.',
    },
  },
  n10_registre_rouge: {
    id: 'n10_registre_rouge',
    title: { fr: 'Le registre rouge', en: 'The red register' },
    text: {
      fr: "Dans la salle du fil, un registre à couverture rouge liste les dix hypothèses du Fil rouge. Sept sont justes, trois fausses. La page de garde porte une consigne : « Ne diffuse que ce qui tient debout. »",
      en: 'In the thread room, a red-covered register lists the ten Red Thread hypotheses. Seven are true, three are false. The title page carries one rule: “Broadcast only what holds up.”',
    },
  },
  n10_verite_suture: {
    id: 'n10_verite_suture',
    title: { fr: 'La vérité SUTURE', en: 'The SUTURE truth' },
    text: {
      fr: "Le technicien de 06 h 00 a reçu l'ordre de couper les lignes une à une mais pas l'émetteur : SUTURE veut garder la porteuse comme preuve de continuité. Éteindre l'émetteur efface l'appel de Nora ; l'émettre rend la preuve publique.",
      en: 'The 06:00 technician was ordered to cut the lines one by one, but not the transmitter: SUTURE wants to keep the carrier as proof of continuity. Shutting the transmitter erases Nora’s call; broadcasting it makes the proof public.',
    },
  },
  n10_derniere_onde: {
    id: 'n10_derniere_onde',
    title: { fr: 'La dernière onde', en: 'The last wave' },
    text: {
      fr: "À 02 h 00, la porteuse atteint sa dernière boucle. Si quelqu'un parle sur 04,4 MHz au lieu de laisser Nora tourner seule, la boucle se referme sur une voix vivante et le relais de Mireval peut enfin s'éteindre.",
      en: 'At 02:00, the carrier reaches its final loop. If someone speaks on 04.4 MHz instead of leaving Nora looping alone, the loop closes on a living voice and the Mireval repeater can finally go dark.',
    },
  },
};

export const NIGHT10_CALLS: Night10Call[] = [
  {
    id: 'n10_c01',
    label: { fr: "Appel 1 — La porteuse 04,4", en: 'Call 1 — The 04.4 carrier' },
    from: { fr: "L'émetteur — fréquence 04,4 MHz", en: 'The transmitter — 04.4 MHz frequency' },
    number: '04.4 MHz',
    clock: '22 h 04',
    start: 'a',
    clues: ['n10_frequence_044'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'systeme', text: { fr: "Le poste 04 grésille. Aucune ligne n'est branchée, mais le cadran affiche une fréquence : 04,4 MHz.", en: 'Desk 04 hisses. No line is plugged in, yet the dial shows a frequency: 04.4 MHz.' } },
          { who: 'appelant', text: { fr: "Ici l'émetteur de secours SUTURE. Vous recevez la porteuse parce que vous avez tenu la ligne 0. Ne coupez pas avant la dernière boucle.", en: 'SUTURE backup transmitter here. You receive the carrier because you held line 0. Do not cut before the last loop.' } },
          { who: 'vous', text: { fr: 'Qui parle sur cette fréquence ?', en: 'Who is speaking on this frequency?' } },
          { who: 'appelant', text: { fr: "Une voix enregistrée en 2011. Neuf appels vont vous ramener à elle. Notez ce que vous entendez.", en: 'A voice recorded in 2011. Nine calls will lead you back to it. Write down what you hear.' } },
        ],
        choices: [
          { label: { fr: '« Pourquoi 04,4 MHz ? »', en: '“Why 04.4 MHz?”' }, tag: 'question', next: 'b1', note: { fr: "La porteuse 04,4 MHz est celle d'un émetteur de secours SUTURE.", en: 'The 04.4 MHz carrier belongs to a SUTURE backup transmitter.' } },
          { label: { fr: '« Je vais éteindre la radio. »', en: '“I will turn the radio off.”' }, tag: 'ferme', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: "C'est la fréquence que SUTURE réservait aux secours du centre. En 2011, elle a cessé d'être un secours : elle est devenue une boucle.", en: 'It is the frequency SUTURE reserved for centre backups. In 2011 it stopped being a backup: it became a loop.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: "Le poste 04 n'a pas d'interrupteur. Tant qu'il reste une ligne ouverte dans le bâtiment, la porteuse trouve son chemin.", en: 'Desk 04 has no switch. As long as one line remains open in the building, the carrier finds its way.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: "Le cadran saute à 22 h 17. Un deuxième appel se pose sur la porteuse.", en: 'The dial jumps to 22:17. A second call settles on the carrier.' } }] },
    ],
  },
  {
    id: 'n10_c02',
    label: { fr: "Appel 2 — L'émetteur de 2011", en: 'Call 2 — The 2011 transmitter' },
    from: { fr: 'Claire Delcourt — Archives municipales', en: 'Claire Delcourt — City archives' },
    number: '01 44 08 31 19',
    clock: '22 h 17',
    start: 'a',
    clues: ['n10_emetteur_2011'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: "Léo ? Claire Delcourt. J'ai retrouvé un marché SUTURE de mars 2011 : un émetteur de secours installé dans l'ancien studio du sous-sol.", en: 'Léo? Claire Delcourt. I found a SUTURE contract from March 2011: a backup transmitter installed in the old basement studio.' } },
          { who: 'vous', text: { fr: 'Un émetteur qui sert à quoi ?', en: 'A transmitter used for what?' } },
          { who: 'appelant', text: { fr: "À prendre le relais des lignes coupées. Mais le 14 mars 2011, il a enregistré l'appel de Nora Vasseur et il ne s'est jamais arrêté.", en: 'To take over cut lines. But on 14 March 2011 it recorded Nora Vasseur’s call and it never stopped.' } },
        ],
        choices: [
          { label: { fr: "« Qui a installé l'émetteur ? »", en: '“Who installed the transmitter?”' }, tag: 'question', next: 'b1', note: { fr: "L'émetteur de secours SUTURE date de mars 2011 et diffuse toujours.", en: 'The SUTURE backup transmitter dates from March 2011 and still broadcasts.' } },
          { label: { fr: '« Vous avez le contrat ? »', en: '“Do you have the contract?”' }, tag: 'calme', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: "La cellule de continuité de SUTURE. La même qui a laissé l'appel de 2011 se perdre. Elle voulait une preuve que le centre pouvait continuer sans opérateur.", en: 'SUTURE’s continuity cell. The same one that let the 2011 call go unanswered. It wanted proof the centre could carry on without an operator.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: "Signé par Kessler. En bas de page, une clause : « la porteuse reste active jusqu'à extinction manuelle ». Personne ne l'a jamais éteinte.", en: 'Signed by Kessler. At the bottom, a clause: “the carrier stays active until manual shutdown.” Nobody ever shut it down.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'appelant', text: { fr: "L'antenne du toit relaie tout. Si vous voulez comprendre, écoutez l'antenniste.", en: 'The roof antenna relays everything. If you want to understand, listen to the antenna man.' } }] },
    ],
  },
  {
    id: 'n10_c03',
    label: { fr: "Appel 3 — L'antenne de Bellgrave", en: 'Call 3 — The Bellgrave antenna' },
    from: { fr: 'Yanis Kaddour — route de Mireval', en: 'Yanis Kaddour — Mireval road' },
    number: '01 44 08 17 63',
    clock: '22 h 39',
    start: 'a',
    clues: ['n10_antenne_relais'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: "Yanis. Je passe devant le relais de Mireval. Toutes les lampes sont allumées et il n'y a personne. Ça grésille comme un poste de radio oublié.", en: 'Yanis. I am driving past the Mireval repeater. All the lights are on and nobody is there. It hisses like a forgotten radio set.' } },
          { who: 'vous', text: { fr: 'Le relais de Mireval ?', en: 'The Mireval repeater?' } },
          { who: 'appelant', text: { fr: "Une vieille antenne SUTURE sur la colline. Elle reçoit une porteuse de Bellgrave et la renvoie plus fort. Le technicien du centre m'a dit qu'elle n'avait jamais été coupée.", en: 'An old SUTURE antenna on the hill. It picks up a carrier from Bellgrave and sends it back louder. The centre technician told me it was never cut.' } },
        ],
        choices: [
          { label: { fr: '« Elle diffuse quoi ? »', en: '“What does it broadcast?”' }, tag: 'question', next: 'b1', note: { fr: "L'antenne du toit et le relais de Mireval renvoient la porteuse dans toutes les lignes.", en: 'The roof antenna and the Mireval repeater send the carrier back into every line.' } },
          { label: { fr: '« Coupez le relais. »', en: '“Cut the repeater.”' }, tag: 'ferme', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: "Une voix de femme, toujours la même phrase. Et par moments, une voix d'homme plus récente. On dirait la vôtre, Léo.", en: 'A woman’s voice, always the same sentence. And at times, a more recent man’s voice. It sounds like yours, Léo.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: "Impossible. Le boîtier est soudé. Et si je m'approche trop, mon téléphone se met à sonner.", en: 'I can’t. The box is welded shut. And if I get too close, my phone starts ringing.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'appelant', text: { fr: "Inès m'a dit de ne pas monter sur le toit. Elle vous attend devant le centre.", en: 'Inès told me not to go up on the roof. She is waiting for you outside the centre.' } }] },
    ],
  },
  {
    id: 'n10_c04',
    label: { fr: 'Appel 4 — La voix du poste 04', en: 'Call 4 — The voice of desk 04' },
    from: { fr: 'Inès Ferrand — ligne personnelle', en: 'Inès Ferrand — personal line' },
    number: '01 44 08 22 02',
    clock: '23 h 02',
    start: 'a',
    clues: ['n10_voix_leo'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: "Léo, c'est Inès. Je suis sur le parking. La porte de verre est entrouverte et j'entends ta voix à l'intérieur. Sauf que tu es dehors avec moi.", en: 'Léo, it’s Inès. I am in the car park. The glass door is ajar and I can hear your voice inside. Except you are out here with me.' } },
          { who: 'vous', text: { fr: 'Ma voix ?', en: 'My voice?' } },
          { who: 'appelant', text: { fr: "Elle répète : « Ici le poste 04, la relève est prise. » C'est ce que tu as dit à la fin de la nuit 8. L'émetteur l'a enregistrée.", en: 'It repeats: “Desk 04 here, the watch is taken over.” That is what you said at the end of Night 8. The transmitter recorded it.' } },
        ],
        choices: [
          { label: { fr: "« Qu'est-ce que ça veut dire ? »", en: '“What does that mean?”' }, tag: 'question', next: 'b1', note: { fr: "L'émetteur utilise la voix de Léo pour attirer l'opérateur suivant.", en: 'The transmitter uses Léo’s voice to draw in the next operator.' } },
          { label: { fr: "« Reste dehors, n'entre pas. »", en: '“Stay outside, do not come in.”' }, tag: 'doux', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: "Chaque opérateur qui décroche laisse une phrase dans la boucle. La machine s'en sert pour appeler le suivant. Elle n'a pas besoin de nous tuer : elle a juste besoin qu'on réponde.", en: 'Every operator who picks up leaves a sentence in the loop. The machine uses it to call the next one. It does not need to kill us: it just needs us to answer.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: "Je n'entre pas. Mais ta voix vient de sortir par le haut-parleur du hall. Elle m'a appelée par mon prénom.", en: 'I am not coming in. But your voice just came out of the hall speaker. It called me by my first name.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'appelant', text: { fr: "La bande de Nora tourne encore. Suzanne saura où elle est.", en: 'Nora’s tape is still running. Suzanne will know where it is.' } }] },
    ],
  },
  {
    id: 'n10_c05',
    label: { fr: "Appel 5 — L'émission de Nora", en: 'Call 5 — Nora’s broadcast' },
    from: { fr: 'Suzanne Delcourt — bande 2011', en: 'Suzanne Delcourt — 2011 tape' },
    number: '08 17 00 14',
    clock: '23 h 41',
    start: 'a',
    clues: ['n10_nora_emission'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: "Léo ? Suzanne. À 23 h 41, comme chaque nuit depuis 2011, j'ai décroché. Cette fois, la voix ne disait pas mon nom. Elle disait le vôtre.", en: 'Léo? Suzanne. At 23:41, as every night since 2011, I picked up. This time the voice did not say my name. It said yours.' } },
          { who: 'vous', text: { fr: 'Vous avez reconnu la voix ?', en: 'Did you recognise the voice?' } },
          { who: 'appelant', text: { fr: "C'était Nora Vasseur. Pas un fantôme : son enregistrement. « Ici Nora, je suis au standard, quelqu'un m'entend ? » Elle l'a dit à 23 h 41, le soir de l'incendie. L'émetteur le rejoue depuis.", en: 'It was Nora Vasseur. Not a ghost: her recording. “This is Nora, I am at the switchboard, can anyone hear me?” She said it at 23:41 on the night of the fire. The transmitter has replayed it ever since.' } },
        ],
        choices: [
          { label: { fr: "« Pourquoi Maëlle n'a pas répondu ? »", en: '“Why did Maëlle not answer?”' }, tag: 'question', next: 'b1', note: { fr: "La voix sur 04,4 MHz est l'enregistrement de Nora Vasseur, 14 mars 2011, 23 h 41.", en: 'The voice on 04.4 MHz is Nora Vasseur’s recording, 14 March 2011, 23:41.' } },
          { label: { fr: "« Vous avez sa voix sur bande ? »", en: '“Do you have her voice on tape?”' }, tag: 'calme', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: "Maëlle avait huit ans. Elle a entendu sa mère crier au téléphone et elle a fui dans l'escalier. L'émetteur, lui, n'a jamais raccroché.", en: 'Maëlle was eight. She heard her mother scream on the phone and ran into the stairwell. The transmitter, though, never hung up.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: "Oui. Le technicien de SUTURE m'a tout expliqué à six heures. Il m'a laissé sa bande de service : la voix, l'heure, la boucle. Elle est dans la salle du fil.", en: 'Yes. The SUTURE technician explained everything to me at six. He left me his duty tape: the voice, the time, the loop. It is in the thread room.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'appelant', text: { fr: "Mais avant de l'écouter, ouvrez le registre rouge. Sept pages tiennent debout, trois non.", en: 'But before you listen to it, open the red register. Seven pages hold up, three do not.' } }] },
    ],
  },
  {
    id: 'n10_c06',
    label: { fr: 'Appel 6 — Le registre rouge', en: 'Call 6 — The red register' },
    from: { fr: 'Salle du fil — standard de secours', en: 'Thread room — backup switchboard' },
    number: '08 17 00',
    clock: '00 h 12',
    start: 'a',
    clues: ['n10_registre_rouge'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'standard', text: { fr: "Salle du fil. Vous avez relié les lignes, ou coupé le fil. Peu importe : la porteuse de 2011 n'a jamais dépendu de la salle du fil.", en: 'Thread room. You linked the lines, or cut the thread. Either way, the 2011 carrier never depended on the thread room.' } },
          { who: 'vous', text: { fr: '[Le registre rouge est ouvert sur la console.]', en: '[The red register lies open on the console.]' } },
          { who: 'standard', text: { fr: "Dix hypothèses y sont recopiées. Sept tiennent debout, trois sont fausses. La machine ne diffuse que ce qui tient debout : c'est sa seule règle.", en: 'Ten hypotheses are copied there. Seven hold up, three are false. The machine broadcasts only what holds up: that is its only rule.' } },
        ],
        choices: [
          { label: { fr: '« Et si je n’ai pas tout relié ? »', en: '“What if I have not linked them all?”' }, tag: 'question', next: 'b1', note: { fr: "Le registre rouge exige les sept hypothèses justes du Fil rouge pour la fin cachée.", en: 'The red register requires all seven true Red Thread hypotheses for the hidden ending.' } },
          { label: { fr: '« Je vais tout diffuser, juste ou faux. »', en: '“I will broadcast everything, true or false.”' }, tag: 'ferme', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'standard', text: { fr: "Alors la porteuse refusera votre voix. Elle attend sept pages justes. Les autres restent dans le Dossier, à relier vous-même.", en: 'Then the carrier will refuse your voice. It waits for seven true pages. The others stay in the Dossier, for you to link yourself.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'standard', text: { fr: "Diffuser une fausse page ne la rend pas vraie. Elle revient dans votre bouche, plus tard, avec le visage de quelqu'un que vous aimiez.", en: 'Broadcasting a false page does not make it true. It comes back into your mouth later, with the face of someone you loved.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'standard', text: { fr: "Le technicien de 06 h 00 travaille encore au sous-sol. Il attend une voix sur la bande.", en: 'The 06:00 technician is still working in the basement. He waits for a voice on the tape.' } }] },
    ],
  },
  {
    id: 'n10_c07',
    label: { fr: 'Appel 7 — La vérité SUTURE', en: 'Call 7 — The SUTURE truth' },
    from: { fr: 'Technicien SUTURE — centre 911', en: 'SUTURE technician — 911 centre' },
    number: '01 44 08 06 00',
    clock: '00 h 47',
    start: 'a',
    clues: ['n10_verite_suture'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: "Technicien SUTURE. Je croyais avoir coupé toutes les lignes à six heures. L'émetteur, non : la direction m'a interdit d'y toucher.", en: 'SUTURE technician. I thought I had cut every line at six. The transmitter, no: management forbade me to touch it.' } },
          { who: 'vous', text: { fr: 'Pourquoi le garder ?', en: 'Why keep it?' } },
          { who: 'appelant', text: { fr: "Parce qu'il prouve que SUTURE a entendu l'appel de Nora en 2011 et qu'elle ne l'a pas transmis. La direction préfère une preuve cachée dans un émetteur à une preuve dans un tribunal.", en: 'Because it proves SUTURE heard Nora’s call in 2011 and did not pass it on. Management prefers proof hidden in a transmitter to proof in a courtroom.' } },
        ],
        choices: [
          { label: { fr: "« Éteindre l'émetteur efface quoi ? »", en: '“What does shutting it down erase?”' }, tag: 'question', next: 'b1', note: { fr: "Éteindre efface l'appel de Nora ; émettre en fait une preuve publique.", en: 'Shutting it down erases Nora’s call; broadcasting it makes it public proof.' } },
          { label: { fr: '« Vous avez gardé une copie ? »', en: '“Did you keep a copy?”' }, tag: 'calme', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: "Tout : la voix, l'heure, la boucle. Si quelqu'un parle sur 04,4 MHz à 02 h 00, la boucle se referme sur une voix vivante. Sinon, Nora tourne encore pour personne.", en: 'Everything: the voice, the time, the loop. If someone speaks on 04.4 MHz at 02:00, the loop closes on a living voice. Otherwise, Nora keeps looping for nobody.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: "Une bande de service. Suzanne l'a mise dans la salle du fil. Elle n'attend qu'une chose : que quelqu'un dise son nom sans mentir.", en: 'A duty tape. Suzanne put it in the thread room. It waits for one thing: someone to say her name without lying.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'appelant', text: { fr: "Le dernier appel vient de la boucle elle-même. Ne la laissez pas parler seule.", en: 'The last call comes from the loop itself. Do not leave it speaking alone.' } }] },
    ],
  },
  {
    id: 'n10_c08',
    label: { fr: 'Appel 8 — La dernière onde', en: 'Call 8 — The last wave' },
    from: { fr: 'Nora Vasseur — émetteur 2011', en: 'Nora Vasseur — 2011 transmitter' },
    number: '04.4 MHz',
    clock: '01 h 14',
    start: 'a',
    clues: ['n10_derniere_onde'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: "Ici Nora, je suis au standard, quelqu'un m'entend ?", en: 'This is Nora, I am at the switchboard, can anyone hear me?' } },
          { who: 'vous', text: { fr: 'Je vous entends, Nora.', en: 'I hear you, Nora.' } },
          { who: 'appelant', text: { fr: "La boucle ralentit. À 02 h 00, elle s'arrête. Si quelqu'un parle à ma place, elle se referme sur une voix vivante et le relais de Mireval peut s'éteindre.", en: 'The loop is slowing down. At 02:00 it stops. If someone speaks in my place, it closes on a living voice and the Mireval repeater can go dark.' } },
        ],
        choices: [
          { label: { fr: '« Je vais dire la vérité. »', en: '“I will tell the truth.”' }, tag: 'doux', next: 'b1', note: { fr: "À 02 h 00, une voix vivante peut refermer la boucle de Nora.", en: 'At 02:00, a living voice can close Nora’s loop.' } },
          { label: { fr: '« Et Maëlle ? »', en: '“And Maëlle?”' }, tag: 'question', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: "Alors dites-la sur 04,4 MHz. Pas pour SUTURE : pour ceux qui ont appelé sans réponse. La vérité n'a pas besoin d'être belle. Elle a besoin d'être dite.", en: 'Then say it on 04.4 MHz. Not for SUTURE: for those who called without an answer. The truth does not need to be beautiful. It needs to be said.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: "Elle écoute la radio chaque nuit à 23 h 41. Elle croit que sa mère appelle encore. Dites-lui que j'ai cessé d'appeler, mais que quelqu'un a fini par répondre.", en: 'She listens to the radio every night at 23:41. She thinks her mother is still calling. Tell her I stopped calling, but someone finally answered.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'appelant', text: { fr: "Dernier appel, Léo. La fréquence est à vous.", en: 'Last call, Léo. The frequency is yours.' } }] },
    ],
  },
  {
    id: 'n10_c09',
    label: { fr: 'Appel 9 — La dernière émission', en: 'Call 9 — The final broadcast' },
    from: { fr: 'Poste 04 — émetteur local', en: 'Desk 04 — local transmitter' },
    number: 'LIGNE 0 — 04.4 MHz',
    clock: '01 h 59',
    start: 'a',
    clues: [],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'standard', text: { fr: "Dernière boucle. La porteuse est ouverte. Vous avez lu les huit indices.", en: 'Final loop. The carrier is open. You have read the eight clues.' } },
          { who: 'standard', text: { fr: "Émettre : votre voix remplace celle de Nora sur 04,4 MHz. La vérité SUTURE devient publique, la boucle se referme, le relais s'éteint. Éteindre : la porteuse meurt avec l'enregistrement de Nora. Le silence garde le secret de SUTURE.", en: 'Broadcast: your voice replaces Nora’s on 04.4 MHz. The SUTURE truth becomes public, the loop closes, the repeater goes dark. Shut down: the carrier dies with Nora’s recording. Silence keeps SUTURE’s secret.' } },
          { who: 'vous', text: { fr: 'Et le Fil rouge ?', en: 'And the Red Thread?' } },
          { who: 'standard', text: { fr: "La porteuse n'accepte que sept hypothèses justes. Si le registre rouge n'est pas complet, votre voix ne passera pas. Terminez le Fil rouge dans le Dossier avant de choisir.", en: 'The carrier accepts only seven true hypotheses. If the red register is incomplete, your voice will not get through. Finish the Red Thread in the Dossier before you choose.' } },
        ],
        choices: [
          { label: { fr: 'Émettre la vérité sur 04,4 MHz.', en: 'Broadcast the truth on 04.4 MHz.' }, tag: 'rester', next: 'b1', final: 'emettre', note: { fr: 'Émettre : la voix de Léo referme la boucle de Nora et rend la preuve publique.', en: 'Broadcast: Léo’s voice closes Nora’s loop and makes the proof public.' } },
          { label: { fr: "Éteindre l'émetteur pour de bon.", en: 'Shut the transmitter down for good.' }, tag: 'partir', next: 'b2', final: 'eteindre' },
        ],
      },
      { id: 'b1', lines: [{ who: 'standard', text: { fr: "04,4 MHz, 02 h 00. « Ici Léo Vasseur, poste 04. Nora Vasseur a appelé le 14 mars 2011 à 23 h 41. SUTURE a entendu et n'a pas transmis. La boucle s'arrête ici. »", en: '04.4 MHz, 02:00. “This is Léo Vasseur, desk 04. Nora Vasseur called on 14 March 2011 at 23:41. SUTURE heard and did not pass it on. The loop stops here.”' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'standard', text: { fr: "Émetteur éteint. L'enregistrement de Nora s'efface. Sur 04,4 MHz, il ne reste qu'un souffle, puis rien. SUTURE garde son secret, et Mireval se tait.", en: 'Transmitter off. Nora’s recording is erased. On 04.4 MHz only a breath remains, then nothing. SUTURE keeps its secret, and Mireval falls silent.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: "02 h 00. Le cadran du poste 04 s'éteint. Sur le bureau, le carnet est ouvert à la dernière page.", en: '02:00. The dial of desk 04 goes dark. On the desk, the notebook lies open at its last page.' } }] },
    ],
  },
];

export const NIGHT10_CINEMATICS: Record<string, CinematicDef> = {
  n10_intro: {
    id: 'n10_intro',
    night: 10,
    title: '21 NOVEMBRE 2026 — 22 H 04',
    subtitle: 'Sous le centre 911 — la porteuse 04,4 MHz',
    scenes: [
      { art: 'art/v3-switchboard.jpg', fx: 'flicker', sfx: 'static', text: "21 novembre 2026, 22 h 04. Le centre 911 de Bellgrave est vide depuis l'aube. Pourtant, au fond du poste 04, un cadran que personne n'a branché s'allume sur 04,4 MHz." },
      { art: 'art/v3-handset.jpg', fx: 'static', text: "Dans le sous-sol, derrière la salle du fil, une porte de studio oubliée laisse passer un grésillement régulier. L'émetteur de secours SUTURE tourne depuis quinze ans." },
      { tone: 'mono', sfx: 'dial', text: "« Ici Nora, je suis au standard, quelqu'un m'entend ? » La voix boucle toutes les onze secondes. Elle n'a jamais reçu de réponse." },
      { art: 'art/dawn.jpg', fx: 'rain', text: "Sur le parking, la voiture d'Inès attend. Dans le hall, le téléphone noir sonne une neuvième fois. Vous décrochez : la fréquence est à vous." },
      { text: "Neuf appels. Huit indices. Sept hypothèses justes à réunir. Une dernière émission à trancher." },
    ],
  },
  n10_outro: {
    id: 'n10_outro',
    night: 10,
    title: "L'ÉMETTEUR SE TAIT",
    subtitle: 'Studio du sous-sol — 02 h 00',
    scenes: [
      { art: 'art/v3-switchboard.jpg', fx: 'flicker', sfx: 'static', text: "02 h 00. La porteuse atteint sa dernière boucle. La voix de Nora ralentit, puis s'arrête au milieu d'une phrase." },
      { art: 'art/v3-handset.jpg', fx: 'static', sfx: 'click', text: "Sur 04,4 MHz, une voix vivante prononce le nom de Nora et l'heure du 14 mars 2011. La boucle se referme. Le relais de Mireval s'éteint." },
      { tone: 'mono', text: "Dans la salle du fil, le registre rouge se referme tout seul. Sur la page de garde, une main a ajouté : « Ce qui tient debout a été dit. »" },
      { art: 'art/dawn.jpg', fx: 'rain', text: "Au matin, Claire Delcourt dépose la bande de service aux archives municipales. Maëlle Vasseur écoute la diffusion une seule fois, puis éteint sa radio." },
      { tone: 'dark', text: "Sur le bureau du poste 04, le cadran reste noir. Pour la première fois depuis 1974, plus aucune porteuse ne traverse Bellgrave." },
    ],
  },
};

export const NIGHT10_CALL_COUNT = NIGHT10_CALLS.length;
export const NIGHT10_TESTED_COUNT = NIGHT10_CALL_COUNT;
export const NIGHT10_CLUE_COUNT = Object.keys(NIGHT10_CLUES).length;
export const NIGHT10_CINE_COUNT = Object.keys(NIGHT10_CINEMATICS).length;

export function night10Call(id: string): Night10Call | undefined {
  return NIGHT10_CALLS.find((c) => c.id === id);
}

export function night10Node(call: Night10Call, nodeId: string | null): Night10Node | undefined {
  return call.nodes.find((n) => n.id === nodeId);
}

export function night10FirstCallWithClue(clueId: string): Night10Call | undefined {
  return NIGHT10_CALLS.find((c) => c.clues.includes(clueId));
}

export function night10HasAllClues(): boolean {
  return Object.keys(NIGHT10_CLUES).every((id) => NIGHT10_CALLS.some((c) => c.clues.includes(id)));
}
