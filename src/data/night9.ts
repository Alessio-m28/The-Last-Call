/**
 * v5.8 — NUIT 9 « LE FIL » (contenu bilingue FR/EN).
 *
 * Après la nuit 8, le poste 04 reçoit huit appels qui suivent la même piste :
 * les appels sortants de la v5.7 ont laissé un fil. 8 appels entrants,
 * 6 indices, 2 cinématiques, 1 choix final et la 17e fin secrète `le_fil`.
 * Module chargé à la demande ; les compteurs historiques ne sont pas modifiés.
 */
import type { CinematicDef } from '../core/types';
import type { Night0Clue, Night0Line, Night0Text } from './night0';

export type Night9Text = Night0Text;
export type Night9Line = Night0Line;
export interface Night9Choice {
  label: Night9Text;
  tag?: string;
  next: string;
  note?: Night9Text;
  /** Choix final : relier toutes les lignes (`relier`) ou couper le fil (`couper`). */
  final?: 'relier' | 'couper';
}
export interface Night9Node {
  id: string;
  lines: Night9Line[];
  choices?: Night9Choice[];
  next?: string;
}
export interface Night9Call {
  id: string;
  label: Night9Text;
  from: Night9Text;
  number: string;
  clock: string;
  ambient?: boolean;
  start: string;
  nodes: Night9Node[];
  clues: string[];
}
export type Night9Clue = Night0Clue;

export const NIGHT9_META = {
  night: 9,
  title: { fr: 'LE FIL', en: 'THE THREAD' },
  subtitle: { fr: 'Nuit du 20 au 21 novembre 2026 — la ligne de contrôle', en: 'Night of 20–21 November 2026 — the control line' },
  duration: { fr: '20 à 30 min', en: '20 to 30 min' },
};

export const NIGHT9_BRIEFING: Night9Text[] = [
  { fr: '22 h 10. Le centre 911 a fermé ses portes, mais le poste 04 sonne encore. Au bout du fil, une ligne de contrôle de SUTURE : elle a gardé la trace de tous les appels sortants que vous avez passés.', en: '22:10. The 911 centre has closed its doors, yet desk 04 is still ringing. On the other end, a SUTURE control line: it kept a record of every outgoing call you made.' },
  { fr: 'Huit appels entrants remontent le même fil : Inès, Hélène, le commissariat, Yanis, Suzanne, le standard de 1974. Chaque numéro composé a laissé un nœud.', en: 'Eight incoming calls follow the same thread: Inès, Hélène, the police station, Yanis, Suzanne, the 1974 switchboard. Every number dialled left a knot.' },
  { fr: 'Six indices permettent de comprendre où mène le fil. Au dernier appel, il faudra choisir : relier toutes les lignes, ou couper le fil pour de bon.', en: 'Six clues show where the thread leads. On the last call, you will have to choose: link every line, or cut the thread for good.' },
  { fr: 'Votre progression est gardée à part (`tlc.night9.v1`) : ni les sauvegardes 1 à 7, ni la nuit 0, ni la nuit 8, ni les autres profils ne sont touchés.', en: 'Your progress is kept separately (`tlc.night9.v1`): neither saves 1–7, nor Night 0, nor Night 8, nor other profiles are touched.' },
];

export const NIGHT9_CLUES: Record<string, Night9Clue> = {
  n9_ligne_controle: {
    id: 'n9_ligne_controle',
    title: { fr: 'La ligne de contrôle', en: 'The control line' },
    text: {
      fr: 'Après la fermeture du centre, une ligne de contrôle SUTURE continue d’appeler le poste 04. Elle enregistre chaque appel sortant et le transforme en nœud d’un même fil.', en: 'After the centre closes, a SUTURE control line keeps calling desk 04. It records each outgoing call and turns it into a knot on one single thread.',
    },
  },
  n9_registre_sortants: {
    id: 'n9_registre_sortants',
    title: { fr: 'Le registre des sortants', en: 'The outgoing register' },
    text: {
      fr: 'Les six numéros sortants de la v5.7 forment une chaîne : Inès mène à Hélène, Hélène au dépôt, le dépôt au commissariat, le commissariat à Yanis, Yanis à Suzanne, Suzanne au standard de 1974.', en: 'The six outgoing numbers form a chain: Inès leads to Hélène, Hélène to the depot, the depot to the police station, the police station to Yanis, Yanis to Suzanne, Suzanne to the 1974 switchboard.',
    },
  },
  n9_numero_manquant: {
    id: 'n9_numero_manquant',
    title: { fr: 'Le numéro 08 17 00', en: 'Number 08 17 00' },
    text: {
      fr: 'Il manque un numéro dans le registre : le 08 17 00, ligne d’origine du commissariat de Bellgrave. C’est le seul numéro que personne n’a composé, et celui qui a ouvert le fil.', en: 'One number is missing from the register: 08 17 00, the original line of Bellgrave police station. It is the only number nobody dialled, and the one that opened the thread.',
    },
  },
  n9_voix_claire: {
    id: 'n9_voix_claire',
    title: { fr: 'La voix de Claire', en: 'Claire’s voice' },
    text: {
      fr: 'Claire Delcourt, archiviste municipale, est la petite-fille de Suzanne. Elle a numérisé les bandes de 2011 et reconnaît la voix qui relie les appels : c’est celle de sa grand-mère, enregistrée la nuit de l’incendie.', en: 'Claire Delcourt, city archivist, is Suzanne’s granddaughter. She digitised the 2011 tapes and recognises the voice linking the calls: it is her grandmother’s, recorded the night of the fire.',
    },
  },
  n9_carton_2011: {
    id: 'n9_carton_2011',
    title: { fr: 'Le carton de 2011', en: 'The 2011 box' },
    text: {
      fr: 'Au dépôt SUTURE, un carton étiqueté « Bellgrave 14/03/2011 » contient six bandes et un plan de dérivation : toutes les lignes du centre 911 passent par un standard de secours appelé « salle du fil ».', en: 'At the SUTURE depot, a box labelled “Bellgrave 14/03/2011” holds six tapes and a diversion plan: every line of the 911 centre runs through a backup switchboard called “the thread room”.',
    },
  },
  n9_fil_complet: {
    id: 'n9_fil_complet',
    title: { fr: 'Le fil complet', en: 'The complete thread' },
    text: {
      fr: 'Le fil relie huit numéros et huit voix : les vivants, les disparus de 2011 et le standard. Le relier ne piège personne : cela rend enfin la ligne à tous ceux qui y sont restés accrochés.', en: 'The thread links eight numbers and eight voices: the living, the missing of 2011 and the switchboard. Linking it traps nobody: it finally gives the line back to everyone still hanging on it.',
    },
  },
};

export const NIGHT9_CALLS: Night9Call[] = [
  {
    id: 'n9_c01',
    label: { fr: 'Appel 1 — Le réveil du poste 04', en: 'Call 1 — Desk 04 wakes' },
    from: { fr: 'Ligne de contrôle — SUTURE', en: 'Control line — SUTURE' },
    number: '08 17 00 04',
    clock: '22 h 10',
    start: 'a',
    clues: ['n9_ligne_controle'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'systeme', text: { fr: 'Le centre est fermé. Le poste 04 sonne pourtant, sur une ligne qui n’apparaît sur aucun plan.', en: 'The centre is closed. Yet desk 04 rings, on a line that appears on no floor plan.' } },
          { who: 'appelant', text: { fr: 'Ici la ligne de contrôle SUTURE. Vous avez passé six appels sortants cette nuit. Ils ont laissé un fil.', en: 'SUTURE control line here. You made six outgoing calls tonight. They left a thread.' } },
          { who: 'vous', text: { fr: 'Le centre a fermé. Qui êtes-vous ?', en: 'The centre has closed. Who are you?' } },
          { who: 'appelant', text: { fr: 'Une ligne qui ne raccroche pas. Huit appels vont remonter le fil jusqu’à vous. Écoutez-les dans l’ordre.', en: 'A line that does not hang up. Eight calls will follow the thread back to you. Listen to them in order.' } },
        ],
        choices: [
          { label: { fr: '« Quel fil ? »', en: '“What thread?”' }, tag: 'question', next: 'b1', note: { fr: 'La ligne de contrôle parle d’un fil laissé par les appels sortants.', en: 'The control line speaks of a thread left by the outgoing calls.' } },
          { label: { fr: '« Je n’ai passé aucun appel. »', en: '“I made no call.”' }, tag: 'ferme', next: 'b2' },
          { label: { fr: '« Pourquoi le poste 04 ? »', en: '“Why desk 04?”' }, tag: 'calme', next: 'b3' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: 'Le fil de vos sortants. Chaque numéro composé a réveillé un autre numéro. Le premier appel est déjà en route.', en: 'The thread of your outgoing calls. Every number dialled woke another number. The first call is already on its way.' } }], next: 'c' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: 'Pas cette nuit. La nuit dernière. Le registre garde tout : les heures, les voix, les silences.', en: 'Not tonight. Last night. The register keeps everything: times, voices, silences.' } }], next: 'c' },
      { id: 'b3', lines: [{ who: 'appelant', text: { fr: 'Parce que vous êtes le dernier opérateur à avoir tenu la ligne 0. Le fil commence et finit à votre poste.', en: 'Because you are the last operator to hold line 0. The thread starts and ends at your desk.' } }], next: 'c' },
      { id: 'c', lines: [{ who: 'appelant', text: { fr: 'Notez ce que vous entendez. Dans six appels, vous saurez où mène le fil.', en: 'Write down what you hear. In six calls, you will know where the thread leads.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: 'La communication coupe. Le cadran du poste 04 affiche 22 h 14, puis un second appel s’allume.', en: 'The line cuts. The dial of desk 04 reads 22:14, then a second call lights up.' } }] },
    ],
  },
  {
    id: 'n9_c02',
    label: { fr: 'Appel 2 — Le registre des sortants', en: 'Call 2 — The outgoing register' },
    from: { fr: 'Claire Delcourt — archiviste', en: 'Claire Delcourt — archivist' },
    number: '01 44 08 31 19',
    clock: '22 h 26',
    start: 'a',
    clues: ['n9_registre_sortants'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: 'Léo ? Claire Delcourt, les archives municipales. Suzanne était ma grand-mère. Vous avez appelé six numéros cette nuit, n’est-ce pas ?', en: 'Léo? Claire Delcourt, city archives. Suzanne was my grandmother. You called six numbers tonight, didn’t you?' } },
          { who: 'vous', text: { fr: 'Comment le savez-vous ?', en: 'How do you know?' } },
          { who: 'appelant', text: { fr: 'Parce que le standard les a tous enregistrés. Ils forment une chaîne : Inès, Hélène, le dépôt, le commissariat, Yanis, Suzanne, puis 1974.', en: 'Because the switchboard recorded all of them. They form a chain: Inès, Hélène, the depot, the police station, Yanis, Suzanne, then 1974.' } },
        ],
        choices: [
          { label: { fr: '« Une chaîne vers quoi ? »', en: '“A chain to what?”' }, tag: 'question', next: 'b1', note: { fr: 'Les six sortants forment une chaîne dans le registre.', en: 'The six outgoing calls form a chain in the register.' } },
          { label: { fr: '« Qui a ouvert le fil ? »', en: '“Who opened the thread?”' }, tag: 'question', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: 'Vers le premier numéro de ma grand-mère. Celui qu’elle appelait depuis le centre le 14 mars 2011. Vous ne l’avez jamais composé.', en: 'To my grandmother’s first number. The one she called from the centre on 14 March 2011. You never dialled it.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: 'Suzanne. Puis Inès, en croyant l’aider. Au bout du fil, il y a toujours un numéro que personne n’a composé.', en: 'Suzanne. Then Inès, thinking she was helping. At the end of the thread, there is always a number nobody dialled.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'appelant', text: { fr: 'Lisez le registre jusqu’au bout. Le numéro manquant va revenir.', en: 'Read the register to the end. The missing number will come back.' } }] },
    ],
  },
  {
    id: 'n9_c03',
    label: { fr: 'Appel 3 — Le carton de 2011', en: 'Call 3 — The 2011 box' },
    from: { fr: 'Dépôt SUTURE — salle 3', en: 'SUTURE depot — room 3' },
    number: '01 44 08 17 63',
    clock: '22 h 48',
    start: 'a',
    clues: ['n9_carton_2011'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'voix', text: { fr: 'Dépôt SUTURE, salle 3. Ici l’archiviste de nuit. On m’a demandé de sortir un carton pour vous.', en: 'SUTURE depot, room 3. Night archivist speaking. I was asked to bring out a box for you.' } },
          { who: 'vous', text: { fr: 'Quel carton ?', en: 'Which box?' } },
          { who: 'appelant', text: { fr: '« Bellgrave 14/03/2011 ». Six bandes, un plan de dérivation. Toutes les lignes du 911 passaient par un standard de secours : la salle du fil.', en: '“Bellgrave 14/03/2011”. Six tapes, a diversion plan. Every 911 line ran through a backup switchboard: the thread room.' } },
        ],
        choices: [
          { label: { fr: '« Lisez-moi le plan. »', en: '“Read me the plan.”' }, tag: 'question', next: 'b1', note: { fr: 'Le plan de 2011 montre une salle du fil : un standard de secours.', en: 'The 2011 plan shows a thread room: a backup switchboard.' } },
          { label: { fr: '« Détruisez le carton. »', en: '“Destroy the box.”' }, tag: 'ferme', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: 'Huit branches, un seul fil. La huitième branche porte le numéro d’origine du commissariat : 08 17 00.', en: 'Eight branches, one thread. The eighth branch carries the police station’s original number: 08 17 00.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: 'Trop tard. Le carton est vide depuis cette nuit. Quelqu’un a déjà lu le plan.', en: 'Too late. The box has been empty since tonight. Someone already read the plan.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'appelant', text: { fr: 'Si vous trouvez le carton, ouvrez-le avant le dernier appel.', en: 'If you find the box, open it before the last call.' } }] },
    ],
  },
  {
    id: 'n9_c04',
    label: { fr: 'Appel 4 — La voix de Claire', en: 'Call 4 — Claire’s voice' },
    from: { fr: 'Claire Delcourt', en: 'Claire Delcourt' },
    number: '01 44 08 31 19',
    clock: '23 h 17',
    start: 'a',
    clues: ['n9_voix_claire'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: 'J’ai écouté les bandes de 2011. La voix qui relie les appels, ce n’est pas un inconnu. C’est Suzanne.', en: 'I listened to the 2011 tapes. The voice linking the calls is not a stranger. It is Suzanne.' } },
          { who: 'vous', text: { fr: 'Suzanne Delcourt ? Elle est morte en 2011.', en: 'Suzanne Delcourt? She died in 2011.' } },
          { who: 'appelant', text: { fr: 'Elle est morte dans l’incendie après avoir appelé le centre. Sa voix est restée sur les bandes, et le standard a continué de la faire sonner.', en: 'She died in the fire after calling the centre. Her voice stayed on the tapes, and the switchboard kept ringing it.' } },
        ],
        choices: [
          { label: { fr: '« Que voulait-elle dire ? »', en: '“What did she want to say?”' }, tag: 'question', next: 'b1', note: { fr: 'La voix qui relie les appels est celle de Suzanne Delcourt.', en: 'The voice linking the calls is Suzanne Delcourt’s.' } },
          { label: { fr: '« Vous avez peur de sa voix ? »', en: '“Are you afraid of her voice?”' }, tag: 'doux', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: 'Elle disait : « Ne coupez pas les lignes, reliez-les. » Personne ne l’a écoutée. Alors elle a commencé par la vôtre.', en: 'She said: “Do not cut the lines, link them.” Nobody listened. So she started with yours.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: 'Ce n’est pas sa voix qui me fait peur. C’est qu’elle soit plus vivante que nous dans le standard.', en: 'It is not her voice that scares me. It is that she is more alive than us inside the switchboard.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'appelant', text: { fr: 'Le commissariat détient la dernière bande. Appelez-le, ou attendez son appel.', en: 'The police station holds the last tape. Call them, or wait for their call.' } }] },
    ],
  },
  {
    id: 'n9_c05',
    label: { fr: 'Appel 5 — Le numéro manquant', en: 'Call 5 — The missing number' },
    from: { fr: 'Commissariat — brigadier Rondeau', en: 'Police station — Sergeant Rondeau' },
    number: '01 44 08 17 00',
    clock: '23 h 41',
    start: 'a',
    clues: ['n9_numero_manquant'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: 'Brigadier Rondeau. Vous m’avez appelé pour l’incendie des Tilleuls. Je vous ai dit que le dossier était classé.', en: 'Sergeant Rondeau. You called me about the Tilleuls fire. I told you the file was closed.' } },
          { who: 'vous', text: { fr: 'Et vous m’appelez maintenant ?', en: 'And now you are calling me?' } },
          { who: 'appelant', text: { fr: 'Je n’appelle pas. Le commissariat n’a plus de ligne depuis 2011. Votre fil a retrouvé l’ancien numéro : 08 17 00.', en: 'I am not calling. The station has had no line since 2011. Your thread found the old number: 08 17 00.' } },
        ],
        choices: [
          { label: { fr: '« Qui a composé ce numéro ? »', en: '“Who dialled that number?”' }, tag: 'question', next: 'b1', note: { fr: 'Le 08 17 00 est le numéro manquant du registre.', en: '08 17 00 is the missing number in the register.' } },
          { label: { fr: '« Rouvrez le dossier. »', en: '“Reopen the file.”' }, tag: 'ferme', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: 'Le standard de 1974. À 23 h 41, le 14 mars 2011. La bande est dans la salle du fil.', en: 'The 1974 switchboard. At 23:41, on 14 March 2011. The tape is in the thread room.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: 'Il est rouvert. Il n’y a qu’une page, et elle porte votre nom au bas de la feuille.', en: 'It is reopened. There is only one page, and it carries your name at the bottom of the sheet.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'appelant', text: { fr: 'Raccrochez, maintenant. Gardez le fil dans la main.', en: 'Hang up now. Keep the thread in your hand.' } }] },
    ],
  },
  {
    id: 'n9_c06',
    label: { fr: 'Appel 6 — Les six lignes', en: 'Call 6 — The six lines' },
    from: { fr: 'Salle du fil — standard de secours', en: 'Thread room — backup switchboard' },
    number: '08 17 00',
    clock: '00 h 13',
    start: 'a',
    clues: ['n9_fil_complet'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'standard', text: { fr: 'Ici la salle du fil. Huit numéros, six lignes, une seule main pour les tenir.', en: 'Thread room here. Eight numbers, six lines, one hand to hold them.' } },
          { who: 'vous', text: { fr: 'Vous êtes le standard de 1974 ?', en: 'Are you the 1974 switchboard?' } },
          { who: 'standard', text: { fr: 'Je suis le standard de secours. Celui de 1974 n’a fait que vous passer la ligne. Le fil relie les vivants, les disparus de 2011 et moi.', en: 'I am the backup switchboard. The 1974 one only handed you the line. The thread links the living, the missing of 2011 and me.' } },
        ],
        choices: [
          { label: { fr: '« Relier ne piège personne ? »', en: '“Does linking trap nobody?”' }, tag: 'question', next: 'b1', note: { fr: 'Relier le fil rend la ligne à tous ceux qui y sont restés accrochés.', en: 'Linking the thread gives the line back to everyone still hanging on it.' } },
          { label: { fr: '« Que se passe-t-il si je coupe ? »', en: '“What happens if I cut it?”' }, tag: 'calme', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'standard', text: { fr: 'Aucune. Chaque voix repart vers son numéro. Seulement, il faut quelqu’un au poste 04 pour tenir la fiche pendant la dérivation.', en: 'Nobody. Each voice goes back to its number. Only, someone must sit at desk 04 to hold the jack during the diversion.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'standard', text: { fr: 'Les huit voix restent en attente. Pas perdues : en attente. Pour toujours, ou jusqu’à la prochaine nuit 8.', en: 'The eight voices stay on hold. Not lost: on hold. Forever, or until the next Night 8.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'standard', text: { fr: 'Deux appels encore. À la dernière sonnerie, dites si vous reliez ou si vous coupez.', en: 'Two calls left. At the last ring, say whether you link or cut.' } }] },
    ],
  },
  {
    id: 'n9_c07',
    label: { fr: 'Appel 7 — Ce que le fil retient', en: 'Call 7 — What the thread keeps' },
    from: { fr: 'Inès Ferrand — ligne personnelle', en: 'Inès Ferrand — personal line' },
    number: '01 44 08 22 02',
    clock: '01 h 06',
    start: 'a',
    clues: [],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: 'Léo, c’est Inès. Je ne sais pas pourquoi je t’appelle. Je n’ai pas composé ton numéro.', en: 'Léo, it’s Inès. I don’t know why I’m calling you. I didn’t dial your number.' } },
          { who: 'vous', text: { fr: 'Tu es où ?', en: 'Where are you?' } },
          { who: 'appelant', text: { fr: 'Devant le centre. La porte de verre est éclairée. Il y a un fil rouge tendu d’un mur à l’autre, et il entre par le poste 04.', en: 'Outside the centre. The glass door is lit. There is a red thread stretched from one wall to the other, and it runs into desk 04.' } },
        ],
        choices: [
          { label: { fr: '« N’entre pas. »', en: '“Do not come in.”' }, tag: 'ferme', next: 'b1', note: { fr: 'Inès voit le fil relier les murs jusqu’au poste 04.', en: 'Inès sees the thread linking the walls to desk 04.' } },
          { label: { fr: '« Suis le fil. »', en: '“Follow the thread.”' }, tag: 'calme', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: 'Je n’entre pas. Mais le fil, lui, est déjà entré. Je reste près de la voiture. Si tu sors, je serai là.', en: 'I am not coming in. But the thread is already inside. I will stay by the car. If you come out, I will be there.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: 'Il est tiède. Il ne tire pas. On dirait qu’il attend que quelqu’un décide où il doit aller.', en: 'It is warm. It does not pull. It is as if it waits for someone to decide where it should go.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'appelant', text: { fr: 'Dernier appel, Léo. Quoi que tu choisisses, ne le fais pas dans le dos de ceux qui sont sur le fil.', en: 'Last call, Léo. Whatever you choose, do not do it behind the backs of those on the thread.' } }] },
    ],
  },
  {
    id: 'n9_c08',
    label: { fr: 'Appel 8 — La dernière dérivation', en: 'Call 8 — The final diversion' },
    from: { fr: 'Poste 04 — boucle locale', en: 'Desk 04 — local loop' },
    number: 'LIGNE 0',
    clock: '01 h 59',
    start: 'a',
    clues: [],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'standard', text: { fr: 'Dernière sonnerie. Huit voix sur le fil, un seul opérateur au poste 04. Vous avez lu les six indices.', en: 'Last ring. Eight voices on the thread, one operator at desk 04. You have read the six clues.' } },
          { who: 'standard', text: { fr: 'Relier les lignes : chaque voix repart vers son numéro, et le fil se referme sans casser. Couper : les voix restent en attente, et le poste 04 se tait.', en: 'Link the lines: each voice goes back to its number, and the thread closes unbroken. Cut: the voices stay on hold, and desk 04 falls silent.' } },
          { who: 'vous', text: { fr: 'Et si je relie, je reste au poste ?', en: 'And if I link, do I stay at the desk?' } },
          { who: 'standard', text: { fr: 'Le temps de la dérivation. Ensuite, la porte de verre s’ouvre sur le parking. Inès attend.', en: 'For the length of the diversion. Then the glass door opens onto the car park. Inès is waiting.' } },
        ],
        choices: [
          { label: { fr: 'Relier les huit lignes.', en: 'Link all eight lines.' }, tag: 'rester', next: 'b1', final: 'relier', note: { fr: 'Relier : les voix repartent vers leur numéro.', en: 'Link: the voices go back to their numbers.' } },
          { label: { fr: 'Couper le fil pour de bon.', en: 'Cut the thread for good.' }, tag: 'partir', next: 'b2', final: 'couper' },
        ],
      },
      { id: 'b1', lines: [{ who: 'standard', text: { fr: 'Dérivation en cours. Huit branches, huit noms : Inès, Hélène, Rondeau, Yanis, Suzanne, Claire, Ilya, Nora. Le fil se referme.', en: 'Diversion in progress. Eight branches, eight names: Inès, Hélène, Rondeau, Yanis, Suzanne, Claire, Ilya, Nora. The thread closes.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'standard', text: { fr: 'Fil coupé. Les huit voix restent en attente dans le standard. Le poste 04 ne sonne plus.', en: 'Thread cut. The eight voices remain on hold in the switchboard. Desk 04 no longer rings.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: '02 h 00. Le cadran s’éteint. Sur le bureau, le fil rouge repose, noué ou tranché.', en: '02:00. The dial goes dark. On the desk, the red thread lies tied or severed.' } }] },
    ],
  },
];

export const NIGHT9_CINEMATICS: Record<string, CinematicDef> = {
  n9_intro: {
    id: 'n9_intro',
    night: 9,
    title: '20 NOVEMBRE 2026 — 22 H 10',
    subtitle: 'Poste 04 — la ligne de contrôle',
    scenes: [
      { art: 'art/v3-menu.jpg', fx: 'rain', text: '20 novembre 2026, 22 h 10. Le centre 911 de Bellgrave est fermé depuis six heures. Dans le hall, les néons sont éteints ; seule la salle des opérateurs garde une lampe allumée au-dessus du poste 04.' },
      { art: 'art/v3-switchboard.jpg', fx: 'flicker', sfx: 'dial', text: 'Le téléphone noir sonne. Ce n’est pas la ligne 0 : c’est une ligne de contrôle SUTURE, reliée au registre des appels sortants que vous avez passés la nuit dernière.' },
      { tone: 'mono', sfx: 'static', text: '« Ici la ligne de contrôle. Vous avez passé six appels sortants. Ils ont laissé un fil. Huit appels vont remonter jusqu’à vous. »' },
      { art: 'art/v3-handset.jpg', fx: 'static', text: 'Sur le bureau, un fil rouge part du combiné, longe le mur et sort par la porte de verre. Il est tiède. Il attend.' },
      { text: 'Huit appels. Six indices. Une dernière dérivation. Vous ouvrez le carnet à une page blanche.' },
    ],
  },
  n9_outro: {
    id: 'n9_outro',
    night: 9,
    title: 'LE FIL SE REFERME',
    subtitle: 'Parking du centre 911 — 02 h 00',
    scenes: [
      { art: 'art/dawn.jpg', fx: 'rain', text: '02 h 00. Le fil rouge se détend le long du mur, puis remonte vers le poste 04. Dans le combiné, huit voix disent leur numéro, l’une après l’autre, avant de raccrocher.' },
      { art: 'art/v3-handset.jpg', fx: 'static', sfx: 'click', text: '« Huit branches, huit noms. Le fil se referme. » Le téléphone noir redevient un téléphone noir : plus de ligne 0, plus de standard, plus de sonnerie.' },
      { tone: 'mono', text: 'Sur le parking, Inès attend près de sa voiture. La porte de verre s’ouvre sur la nuit froide. Le centre 911 de Bellgrave est vide, enfin vide.' },
      { art: 'art/switchboard.jpg', fx: 'flicker', text: 'Dans la salle du fil, le standard de secours s’éteint. Sur le bureau du poste 04, il reste un fil rouge noué et une page de carnet : « Le fil ne casse plus. »' },
      { tone: 'dark', text: 'Au matin, Claire Delcourt dépose le carton de 2011 aux archives municipales. Sur la fiche, une main a ajouté : « Lignes reliées le 21 novembre 2026, 02 h 00. »' },
    ],
  },
};

export const NIGHT9_CALL_COUNT = NIGHT9_CALLS.length;
export const NIGHT9_TESTED_COUNT = NIGHT9_CALL_COUNT;
export const NIGHT9_CLUE_COUNT = Object.keys(NIGHT9_CLUES).length;
export const NIGHT9_CINE_COUNT = Object.keys(NIGHT9_CINEMATICS).length;

export function night9Call(id: string): Night9Call | undefined {
  return NIGHT9_CALLS.find((c) => c.id === id);
}

export function night9Node(call: Night9Call, nodeId: string | null): Night9Node | undefined {
  return call.nodes.find((n) => n.id === nodeId);
}

export function night9FirstCallWithClue(clueId: string): Night9Call | undefined {
  return NIGHT9_CALLS.find((c) => c.clues.includes(clueId));
}

export function night9HasAllClues(): boolean {
  return Object.keys(NIGHT9_CLUES).every((id) => NIGHT9_CALLS.some((c) => c.clues.includes(id)));
}
