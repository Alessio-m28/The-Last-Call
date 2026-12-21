/**
 * v6.0 — NUIT 11 « LA DERNIÈRE NUIT » (contenu bilingue FR/EN).
 *
 * Conclusion de la saison 1 : dix appels, huit indices, trois cinématiques,
 * trois choix décisifs (émetteur, fil, passé) et un choix final conditionnel.
 * Module chargé à la demande ; les compteurs historiques restent inchangés.
 */
import type { CinematicDef } from '../core/types';
import type { Night0Clue, Night0Line, Night0Text } from './night0';

export type Night11Text = Night0Text;
export type Night11Line = Night0Line;
export type Night11Decisive = 'emetteur' | 'fil' | 'passe';
export interface Night11Choice {
  label: Night11Text;
  tag?: string;
  next: string;
  note?: Night11Text;
  /** Choix décisif : enregistre la valeur dans choices.n11_<decisive>. */
  decisive?: Night11Decisive;
  value?: string;
  /** Option erronée : incrémente le compteur d'erreurs (interdit la fin parfaite). */
  wrong?: boolean;
  /** Choix final : page simple (19e), aube (20e), seconde écoute (21e) ou double aube (22e). */
  final?: 'page' | 'aube' | 'ecoute' | 'double';
  /** Conditions d'affichage du choix (hypothèses du Fil rouge, fin déjà atteinte, sans erreur). */
  requiresThread?: boolean;
  requiresEnding?: string;
  requiresN10Flawless?: boolean;
  requiresPerfect?: boolean;
  /** v6.3 — les 3 indices cachés de la Deuxième écoute sont réunis. */
  requiresHiddenClues?: boolean;
  /** v6.3 — les 3 hypothèses cachées sont validées au plateau d'enquête. */
  requiresHiddenBoard?: boolean;
}
export interface Night11Node {
  id: string;
  lines: Night11Line[];
  choices?: Night11Choice[];
  next?: string;
}
export interface Night11Call {
  id: string;
  label: Night11Text;
  from: Night11Text;
  number: string;
  clock: string;
  ambient?: boolean;
  start: string;
  nodes: Night11Node[];
  clues: string[];
}
export type Night11Clue = Night0Clue;

export const NIGHT11_META = {
  night: 11,
  title: { fr: 'LA DERNIÈRE NUIT', en: 'THE LAST NIGHT' },
  subtitle: { fr: 'Nuit du 22 au 23 novembre 2026 — la conclusion', en: 'Night of 22–23 November 2026 — the conclusion' },
  duration: { fr: '25 à 35 min', en: '25 to 35 min' },
};

export const NIGHT11_BRIEFING: Night11Text[] = [
  {
    fr: "23 h 02. Le centre 911 de Bellgrave n'a plus de porteuse, mais le standard noir sonne une dernière fois. Dix appels ferment la saison : l'émetteur, le Fil, le passé du joueur et ce que SUTURE doit à Nora Vasseur.",
    en: '23:02. The Bellgrave 911 centre has no carrier left, yet the black switchboard rings one last time. Ten calls close the season: the transmitter, the Thread, the player’s past and what SUTURE owes Nora Vasseur.',
  },
  {
    fr: "Trois décisions comptent : ce que vous faites de la voix de l'émetteur, ce que vous faites du registre rouge, et le nom que vous donnez à votre propre histoire. Les options disponibles dépendent des hypothèses justes du Fil rouge et de la fin que vous avez déjà atteinte.",
    en: 'Three decisions matter: what you do with the transmitter’s voice, what you do with the red register, and the name you give your own story. Available options depend on the true Red Thread hypotheses and the ending you have already reached.',
  },
  {
    fr: "La 19e fin « La dernière nuit » couronne la nuit 11. La 20e fin « Aube claire » est la fin parfaite : elle exige la nuit 10 et la nuit 11 réussies sans aucune erreur, les sept hypothèses justes et le choix de l'aube. La 21e fin « La deuxième écoute » et la 22e fin « Double aube », encore plus exigeante, s'ouvrent uniquement avec les trois indices cachés révélés à la 2e écoute des appels.",
    en: 'The 19th ending “The Last Night” crowns Night 11. The 20th ending “Clear Dawn” is the perfect ending: it requires Nights 10 and 11 cleared without a single mistake, all seven true hypotheses and the dawn choice. The 21st ending “The Second Listen” and the even harder 22nd ending “Double Dawn” only open with the three hidden clues revealed on each call’s 2nd listen.',
  },
  {
    fr: "Sauvegarde séparée `tlc.night11.v1`, par profil. Les sauvegardes tlc.night0.v1 à tlc.night10.v1, les profils, les Archives, La Boucle, la Nuit blanche, les sous-titres et l'accessibilité ne sont pas modifiés.",
    en: 'Separate save `tlc.night11.v1`, per profile. Saves tlc.night0.v1 to tlc.night10.v1, profiles, Archives, The Loop, White Night, subtitles and accessibility are not modified.',
  },
];

export const NIGHT11_CLUES: Record<string, Night11Clue> = {
  n11_dossier_final: {
    id: 'n11_dossier_final',
    title: { fr: 'Le dossier de la dernière nuit', en: 'The last-night file' },
    text: {
      fr: "Claire Delcourt a retrouvé une chemise SUTURE jamais archivée : « Bellgrave — clôture de site, nuit du 22 au 23 novembre 2026 ». Elle prévoit dix appels et une voix à rendre.",
      en: 'Claire Delcourt found an unarchived SUTURE folder: “Bellgrave — site closure, night of 22–23 November 2026”. It schedules ten calls and one voice to give back.',
    },
  },
  n11_maelle_verite: {
    id: 'n11_maelle_verite',
    title: { fr: 'Ce que Maëlle demande', en: 'What Maëlle asks' },
    text: {
      fr: "Maëlle Voss ne veut pas entendre la voix de Nora : elle veut savoir ce que SUTURE a fait de la sienne, et pourquoi personne n'a répondu à Ilya pendant trois mois.",
      en: 'Maëlle Voss does not want to hear Nora’s voice: she wants to know what SUTURE did with hers, and why nobody answered Ilya for three months.',
    },
  },
  n11_voix_rendue: {
    id: 'n11_voix_rendue',
    title: { fr: 'La voix rendue', en: 'The voice returned' },
    text: {
      fr: "La porteuse ne garde une voix que si quelqu'un la rend. Rendre la voix de Nora à Maëlle coupe la boucle mieux que n'importe quel interrupteur.",
      en: 'A carrier keeps a voice only if someone gives it back. Returning Nora’s voice to Maëlle cuts the loop better than any switch.',
    },
  },
  n11_ilya_passe: {
    id: 'n11_ilya_passe',
    title: { fr: 'Le passé d’Ilya', en: 'Ilya’s past' },
    text: {
      fr: "Ilya Voss a connu Nora Vasseur au standard en 2011. C'est lui qui a confié Léo, six ans, à Hélène Ferrand la nuit de l'incendie. Il n'a jamais cessé de payer cette dette.",
      en: 'Ilya Voss knew Nora Vasseur at the switchboard in 2011. He handed six-year-old Léo to Hélène Ferrand the night of the fire. He never stopped paying that debt.',
    },
  },
  n11_fil_relie: {
    id: 'n11_fil_relie',
    title: { fr: 'Sept fils, un registre', en: 'Seven threads, one register' },
    text: {
      fr: "Relier les sept hypothèses justes ne referme pas le Fil rouge : cela le transforme en preuve. Couper le registre efface les noms, pas la dette.",
      en: 'Linking the seven true hypotheses does not close the Red Thread: it turns it into evidence. Cutting the register erases names, not the debt.',
    },
  },
  n11_nuit_incendie: {
    id: 'n11_nuit_incendie',
    title: { fr: 'La nuit de l’incendie', en: 'The night of the fire' },
    text: {
      fr: "Le 14 mars 2011, Nora a appelé le 911 depuis les Tilleuls. Ilya a répondu, puis SUTURE a coupé la ligne. Nora est morte en tenant la porte de la cage d'escalier pour laisser sortir Léo.",
      en: 'On 14 March 2011, Nora called 911 from Les Tilleuls. Ilya answered, then SUTURE cut the line. Nora died holding the stairwell door open so Léo could get out.',
    },
  },
  n11_nom_dit: {
    id: 'n11_nom_dit',
    title: { fr: 'Le nom du joueur', en: 'The player’s name' },
    text: {
      fr: "Léo Vasseur a passé sa vie à répondre aux appels des autres. Dire son nom et celui de sa mère sur la dernière ligne, c'est accepter d'être quelqu'un, pas seulement un opérateur.",
      en: 'Léo Vasseur spent his life answering other people’s calls. Saying his name and his mother’s on the last line means accepting he is someone, not only an operator.',
    },
  },
  n11_derniere_page: {
    id: 'n11_derniere_page',
    title: { fr: 'La dernière page', en: 'The last page' },
    text: {
      fr: "La dernière page du registre rouge n'est pas écrite. Elle se remplit au choix : tourner la page pour clore la nuit, ou tenir l'aube pour refermer la saison sans dette.",
      en: 'The last page of the red register is not written. It fills with your choice: turn the page to close the night, or hold the dawn to close the season debt-free.',
    },
  },
};

export const NIGHT11_CALLS: Night11Call[] = [
  {
    id: 'n11_c01',
    label: { fr: 'Appel 1 — Le dossier de clôture', en: 'Call 1 — The closure file' },
    from: { fr: 'Claire Delcourt — archives municipales', en: 'Claire Delcourt — city archives' },
    number: '01 44 08 23 02',
    clock: '23 h 02',
    start: 'a',
    clues: ['n11_dossier_final'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: "Léo ? Claire. Je classe les cartons de SUTURE et il y en a un qui porte votre nom. « Bellgrave — clôture de site, nuit du 22 au 23 novembre 2026 ».", en: 'Léo? Claire. I am filing SUTURE’s boxes and one bears your name. “Bellgrave — site closure, night of 22–23 November 2026”.' } },
          { who: 'vous', text: { fr: 'Une clôture ? Le centre est déjà vide.', en: 'A closure? The centre is already empty.' } },
          { who: 'appelant', text: { fr: "Pas pour SUTURE. La chemise liste dix appels à traiter cette nuit, et une phrase : « rendre la voix ».", en: 'Not for SUTURE. The folder lists ten calls to process tonight, and one sentence: “give the voice back”.' } },
        ],
        choices: [
          { label: { fr: '« Dix appels, c’est tout ? »', en: '“Ten calls, is that all?”' }, tag: 'question', next: 'b1', note: { fr: 'La chemise SUTURE annonce dix appels et une voix à rendre.', en: 'The SUTURE folder announces ten calls and one voice to give back.' } },
          { label: { fr: '« Brûlez cette chemise. »', en: '“Burn that folder.”' }, tag: 'ferme', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: "Dix appels et trois décisions. Ce qui reste de la boucle tient dans cette nuit.", en: 'Ten calls and three decisions. What is left of the loop fits inside this night.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: "Je ne brûle rien. Les archives servent à ça : à ce qu'on ne puisse plus dire qu'on ne savait pas.", en: 'I burn nothing. Archives exist for that: so nobody can say they did not know.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: "23 h 26. La ligne suit son cours. Maëlle Voss demande le poste 04.", en: '23:26. The line runs its course. Maëlle Voss asks for desk 04.' } }] },
    ],
  },
  {
    id: 'n11_c02',
    label: { fr: 'Appel 2 — Maëlle demande la vérité', en: 'Call 2 — Maëlle asks for the truth' },
    from: { fr: 'Maëlle Voss — fille d’Ilya', en: 'Maëlle Voss — Ilya’s daughter' },
    number: '01 44 08 17 98',
    clock: '23 h 26',
    start: 'a',
    clues: ['n11_maelle_verite'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: "Vous avez libéré mon père. Il m'a dit votre nom : Léo Vasseur. Alors répondez-moi : qu'est-ce que SUTURE a fait de la voix de Nora ?", en: 'You freed my father. He told me your name: Léo Vasseur. So answer me: what did SUTURE do with Nora’s voice?' } },
          { who: 'vous', text: { fr: "Elle tourne sur une porteuse depuis 2011. Je l'ai entendue toute la nuit 10.", en: 'It has been looping on a carrier since 2011. I heard it all through Night 10.' } },
          { who: 'appelant', text: { fr: "Je ne veux pas l'entendre. Je veux qu'on me la rende, et qu'ensuite on la laisse se taire.", en: 'I do not want to hear it. I want it given back to me, and then left to fall silent.' } },
        ],
        choices: [
          { label: { fr: '« Je vous la rendrai. »', en: '“I will give it back to you.”' }, tag: 'doux', next: 'b1', note: { fr: 'Maëlle Voss demande qu’on lui rende la voix de Nora, pas de l’entendre.', en: 'Maëlle Voss asks for Nora’s voice to be given back, not to hear it.' } },
          { label: { fr: '« La voix appartient au standard. »', en: '“The voice belongs to the switchboard.”' }, tag: 'ferme', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: "Alors ne la diffusez pas. Rendez-la. Ce n'est pas la même chose.", en: 'Then do not broadcast it. Give it back. It is not the same thing.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: "Elle n'a jamais appartenu qu'à ma mère. Le standard n'a fait que la retenir.", en: 'It only ever belonged to my mother. The switchboard only kept it.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: "23 h 51. Le standard noir décroche tout seul. La voix de l'émetteur attend une décision.", en: '23:51. The black switchboard picks up on its own. The transmitter’s voice waits for a decision.' } }] },
    ],
  },
  {
    id: 'n11_c03',
    label: { fr: 'Appel 3 — Décision : l’émetteur', en: 'Call 3 — Decision: the transmitter' },
    from: { fr: 'L’émetteur — dernière porteuse', en: 'The transmitter — last carrier' },
    number: '04.4 MHz',
    clock: '23 h 51',
    start: 'a',
    clues: ['n11_voix_rendue'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'standard', text: { fr: "Dernière porteuse. Vous avez entendu la voix de Nora pendant quinze ans sans le savoir. Que faites-vous de ce qui reste d'elle ?", en: 'Last carrier. You heard Nora’s voice for fifteen years without knowing. What do you do with what is left of her?' } },
          { who: 'appelant', text: { fr: "Si vous rendez la voix, la boucle se referme. Si vous la gardez, la porteuse continue de tourner pour vous seul.", en: 'If you give the voice back, the loop closes. If you keep it, the carrier keeps turning for you alone.' } },
        ],
        choices: [
          { label: { fr: 'Rendre la voix de Nora à Maëlle', en: 'Give Nora’s voice back to Maëlle' }, tag: 'verite', decisive: 'emetteur', value: 'verite', next: 'b1', note: { fr: 'Vous rendez la voix de Nora au lieu de la diffuser.', en: 'You give Nora’s voice back instead of broadcasting it.' } },
          { label: { fr: 'Garder la porteuse pour vous', en: 'Keep the carrier for yourself' }, tag: 'silence', decisive: 'emetteur', value: 'silence', wrong: true, next: 'b2', note: { fr: 'Erreur : garder la porteuse prolonge la boucle au lieu de la refermer.', en: 'Mistake: keeping the carrier extends the loop instead of closing it.' } },
        ],
      },
      { id: 'b1', lines: [{ who: 'standard', text: { fr: "La voix se détache de la porteuse. Pour la première fois, elle ne répète pas : elle dit merci, et se tait.", en: 'The voice comes loose from the carrier. For the first time it does not repeat: it says thank you, and falls silent.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'standard', text: { fr: "Alors la boucle reste ouverte. Une erreur de plus, et l'aube ne sera pas pour vous.", en: 'Then the loop stays open. One more mistake, and the dawn will not be yours.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: "00 h 14. Un appel sortant de la cellule SUTURE entre sur la ligne.", en: '00:14. A SUTURE cell outgoing call enters the line.' } }] },
    ],
  },
  {
    id: 'n11_c04',
    label: { fr: 'Appel 4 — L’offre de Kessler', en: 'Call 4 — Kessler’s offer' },
    from: { fr: 'Roland Kessler — SUTURE', en: 'Roland Kessler — SUTURE' },
    number: '01 44 08 37 00',
    clock: '00 h 14',
    start: 'a',
    clues: [],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: "Léo. Kessler. Vous avez gagné. Le site est fermé, les bandes sont sous scellés. Il reste une chose à effacer : votre nom dans le dossier.", en: 'Léo. Kessler. You won. The site is closed, the tapes are sealed. One thing is left to erase: your name in the file.' } },
          { who: 'vous', text: { fr: 'Pourquoi vous ferais-je confiance ?', en: 'Why would I trust you?' } },
          { who: 'appelant', text: { fr: "Parce que je peux vous rendre anonyme. Un opérateur sans nom ne peut pas témoigner. Et un témoin sans nom ne peut pas être poursuivi.", en: 'Because I can make you anonymous. An operator without a name cannot testify. And a witness without a name cannot be prosecuted.' } },
        ],
        choices: [
          { label: { fr: '« Gardez votre effacement. »', en: '“Keep your erasure.”' }, tag: 'ferme', next: 'b1' },
          { label: { fr: '« Je vais réfléchir. »', en: '“I will think about it.”' }, tag: 'calme', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: "Comme vous voulez. Mais ce soir, quelqu'un vous demandera votre nom. Ce que vous répondrez décidera de tout.", en: 'As you wish. But tonight, someone will ask your name. What you answer will decide everything.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: "Ne réfléchissez pas trop. SUTURE n'a jamais aimé les noms qu'on prononce à voix haute.", en: 'Do not think too long. SUTURE never liked names spoken aloud.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: "00 h 38. Ilya Voss demande le poste 04.", en: '00:38. Ilya Voss asks for desk 04.' } }] },
    ],
  },
  {
    id: 'n11_c05',
    label: { fr: 'Appel 5 — Le passé d’Ilya', en: 'Call 5 — Ilya’s past' },
    from: { fr: 'Ilya Voss — local technique', en: 'Ilya Voss — utility room' },
    number: '01 44 08 03 09',
    clock: '00 h 38',
    start: 'a',
    clues: ['n11_ilya_passe'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: "Léo. Il faut que vous sachiez : le 14 mars 2011, c'est moi qui étais au standard quand Nora a appelé. J'ai entendu sa voix, puis SUTURE a coupé la ligne.", en: 'Léo. You must know: on 14 March 2011, I was at the switchboard when Nora called. I heard her voice, then SUTURE cut the line.' } },
          { who: 'vous', text: { fr: 'Vous m’avez sorti de l’immeuble.', en: 'You got me out of the building.' } },
          { who: 'appelant', text: { fr: "Non. C'est elle. Elle a tenu la porte de l'escalier. Moi, j'ai pris vos six ans et je vous ai confié à Hélène. Je n'ai jamais eu le courage de vous le dire.", en: 'No. She did. She held the stairwell door. I took your six-year-old self and gave you to Hélène. I never had the courage to tell you.' } },
        ],
        choices: [
          { label: { fr: '« Vous avez fait ce que vous pouviez. »', en: '“You did what you could.”' }, tag: 'doux', next: 'b1', note: { fr: 'Ilya a confié Léo à Hélène la nuit de l’incendie ; Nora tenait la porte.', en: 'Ilya gave Léo to Hélène the night of the fire; Nora held the door.' } },
          { label: { fr: '« Vous auriez pu répondre à sa fille. »', en: '“You could have answered her daughter.”' }, tag: 'ferme', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: "Ce que je pouvais, c'était peu. Mais ce soir, vous pouvez finir ce que Nora a commencé.", en: 'What I could do was little. But tonight, you can finish what Nora started.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: "Oui. Chaque nuit, je le sais. C'est pour ça que je suis resté branché à cette ligne.", en: 'Yes. Every night, I know it. That is why I stayed plugged into that line.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: "00 h 59. La porte de la salle du fil s'ouvre. Le registre rouge attend la suite.", en: '00:59. The thread room door opens. The red register waits for what comes next.' } }] },
    ],
  },
  {
    id: 'n11_c06',
    label: { fr: 'Appel 6 — Décision : le Fil', en: 'Call 6 — Decision: the Thread' },
    from: { fr: 'Salle du fil — registre rouge', en: 'Thread room — red register' },
    number: '08 17 00',
    clock: '01 h 03',
    start: 'a',
    clues: ['n11_fil_relie'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'standard', text: { fr: "Le registre rouge est ouvert sur sa dernière page. Sept hypothèses justes, trois fausses. Que faites-vous du fil qui les tient ?", en: 'The red register is open on its last page. Seven true hypotheses, three false ones. What do you do with the thread that holds them?' } },
          { who: 'appelant', text: { fr: "Relier les sept pages justes en fait une preuve. Couper le registre efface les noms, et la dette avec eux — en apparence.", en: 'Linking the seven true pages turns them into evidence. Cutting the register erases the names, and the debt with them — on the surface.' } },
        ],
        choices: [
          { label: { fr: 'Relier les sept fils justes', en: 'Link the seven true threads' }, tag: 'relier', decisive: 'fil', value: 'relier', next: 'b1', note: { fr: 'Les sept hypothèses justes sont reliées en preuve.', en: 'The seven true hypotheses are linked into evidence.' } },
          { label: { fr: 'Couper le registre rouge', en: 'Cut the red register' }, tag: 'couper', decisive: 'fil', value: 'couper', wrong: true, next: 'b2', note: { fr: 'Erreur : couper le registre efface les noms sans refermer la dette.', en: 'Mistake: cutting the register erases names without closing the debt.' } },
        ],
      },
      { id: 'b1', lines: [{ who: 'standard', text: { fr: "Les sept fils se tendent et tiennent. Pour la première fois, le registre ne tremble pas.", en: 'The seven threads pull taut and hold. For the first time, the register does not shake.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'standard', text: { fr: "Le fil casse. Les noms s'effacent, la dette reste. L'aube se ferme un peu plus.", en: 'The thread snaps. Names fade, the debt remains. The dawn closes a little more.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: "01 h 29. Sonia Varga appelle depuis la salle de surveillance.", en: '01:29. Sonia Varga calls from the surveillance room.' } }] },
    ],
  },
  {
    id: 'n11_c07',
    label: { fr: 'Appel 7 — La caméra 3', en: 'Call 7 — Camera 3' },
    from: { fr: 'Sonia Varga — surveillance', en: 'Sonia Varga — surveillance' },
    number: '01 44 08 03 03',
    clock: '01 h 29',
    start: 'a',
    clues: [],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: "Léo, c'est Sonia. Je regarde la caméra 3. Il n'y a plus personne dans le centre, mais le poste 04 est occupé. L'horodatage dit 14 mars 2011, 23 h 41.", en: 'Léo, it’s Sonia. I am watching camera 3. Nobody is in the centre anymore, yet desk 04 is occupied. The timestamp says 14 March 2011, 23:41.' } },
          { who: 'vous', text: { fr: 'Qu’est-ce qu’on voit ?', en: 'What do you see?' } },
          { who: 'appelant', text: { fr: "Une femme qui tient la porte de l'escalier. Et un enfant de six ans qui sort. La bande n'a jamais été montrée à personne.", en: 'A woman holding the stairwell door. And a six-year-old boy walking out. The tape was never shown to anyone.' } },
        ],
        choices: [
          { label: { fr: '« Gardez la bande. »', en: '“Keep the tape.”' }, tag: 'calme', next: 'b1' },
          { label: { fr: '« Détruisez-la. »', en: '“Destroy it.”' }, tag: 'ferme', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: "Je la garde. Elle vaut mieux que tous les registres du monde.", en: 'I will keep it. It is worth more than every register in the world.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: "Je ne détruis rien. Une image, ça ne s'efface pas en appuyant sur un bouton.", en: 'I destroy nothing. An image does not vanish because you press a button.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: "01 h 52. Hélène Ferrand appelle des Tilleuls.", en: '01:52. Hélène Ferrand calls from Les Tilleuls.' } }] },
    ],
  },
  {
    id: 'n11_c08',
    label: { fr: 'Appel 8 — Les Tilleuls', en: 'Call 8 — Les Tilleuls' },
    from: { fr: 'Hélène Ferrand — résidence des Tilleuls', en: 'Hélène Ferrand — Les Tilleuls residence' },
    number: '01 44 08 14 03',
    clock: '01 h 52',
    start: 'a',
    clues: ['n11_nuit_incendie'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: "Léo. J'ai gardé une chose de cette nuit-là. La porte de la cage d'escalier était bloquée par un meuble. Nora l'a tenue ouverte avec tout son poids.", en: 'Léo. I kept one thing from that night. The stairwell door was blocked by a piece of furniture. Nora held it open with all her weight.' } },
          { who: 'vous', text: { fr: 'Et moi ?', en: 'And me?' } },
          { who: 'appelant', text: { fr: "Vous êtes sorti. Elle a crié ton prénom une seule fois. C'est ce prénom que la porteuse répétait, avant de devenir une phrase.", en: 'You got out. She shouted your first name once. That name is what the carrier repeated before it became a sentence.' } },
        ],
        choices: [
          { label: { fr: '« Merci d’avoir gardé ça. »', en: '“Thank you for keeping that.”' }, tag: 'doux', next: 'b1', note: { fr: 'Nora a tenu la porte de l’escalier pour laisser sortir Léo.', en: 'Nora held the stairwell door open so Léo could get out.' } },
          { label: { fr: '« Vous auriez dû me le dire avant. »', en: '“You should have told me sooner.”' }, tag: 'ferme', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: "Je n'ai pas su avant cette nuit. Maintenant, allez jusqu'au bout, mon petit.", en: 'I did not know before tonight. Now go all the way, little one.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: "Je sais. Mais on ne dit pas ça à un enfant. On attend qu'il soit assez grand pour porter la vérité.", en: 'I know. But you do not tell a child that. You wait until they are old enough to carry the truth.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: "02 h 14. Le standard noir sonne. Ce n'est plus une porteuse : c'est une voix qui attend.", en: '02:14. The black switchboard rings. It is no longer a carrier: it is a voice waiting.' } }] },
    ],
  },
  {
    id: 'n11_c09',
    label: { fr: 'Appel 9 — Décision : votre nom', en: 'Call 9 — Decision: your name' },
    from: { fr: 'Nora Vasseur — dernière ligne', en: 'Nora Vasseur — last line' },
    number: '02 14',
    clock: '02 h 14',
    start: 'a',
    clues: ['n11_nom_dit'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'voix', text: { fr: "Léo ? C'est maman. Je ne peux pas rester. Dis-moi qui tu es, maintenant. Pas le numéro du poste. Toi.", en: 'Léo? It’s Mum. I cannot stay. Tell me who you are now. Not the desk number. You.' } },
          { who: 'vous', text: { fr: 'Je suis opérateur au poste 04.', en: 'I am an operator at desk 04.' } },
          { who: 'voix', text: { fr: "Ce n'est pas un nom. Un opérateur, ça répond aux autres. Un fils, ça dit d'où il vient.", en: 'That is not a name. An operator answers others. A son says where he comes from.' } },
        ],
        choices: [
          { label: { fr: 'Dire votre nom et celui de Nora', en: 'Say your name and Nora’s' }, tag: 'nom', decisive: 'passe', value: 'nom', next: 'b1', note: { fr: 'Vous avez dit votre nom et celui de Nora sur la dernière ligne.', en: 'You said your name and Nora’s on the last line.' } },
          { label: { fr: 'Rester l’opérateur anonyme', en: 'Stay the anonymous operator' }, tag: 'oublier', decisive: 'passe', value: 'oublier', wrong: true, next: 'b2', note: { fr: 'Erreur : rester anonyme refuse le nom et ferme l’aube.', en: 'Mistake: staying anonymous refuses the name and closes the dawn.' } },
        ],
      },
      { id: 'b1', lines: [{ who: 'voix', text: { fr: "Léo Vasseur. Mon fils. Alors la dernière ligne ne sera pas une boucle : ce sera une réponse.", en: 'Léo Vasseur. My son. Then the last line will not be a loop: it will be an answer.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'voix', text: { fr: "Alors tu resteras le poste 04. La nuit te gardera, et l'aube ne saura pas ton nom.", en: 'Then you will remain desk 04. The night will keep you, and dawn will not know your name.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: "02 h 40. La dernière ligne est ouverte. Il reste une page à écrire.", en: '02:40. The last line is open. One page remains to be written.' } }] },
    ],
  },
  {
    id: 'n11_c10',
    label: { fr: 'Appel 10 — La dernière page', en: 'Call 10 — The last page' },
    from: { fr: 'Le standard — dernière ligne', en: 'The switchboard — last line' },
    number: '00 00',
    clock: '02 h 40',
    start: 'a',
    clues: ['n11_derniere_page'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'standard', text: { fr: "Dernière ligne. Le registre est ouvert sur la page blanche. Le centre attend votre décision.", en: 'Last line. The register is open on the blank page. The centre waits for your decision.' } },
          { who: 'appelant', text: { fr: "Tourner la page clôt la nuit : la saison s'arrête, avec ses noms et ses dettes. Tenir l'aube referme tout : l'émetteur, le Fil et votre passé.", en: 'Turning the page closes the night: the season ends, with its names and debts. Holding the dawn closes everything: the transmitter, the Thread and your past.' } },
        ],
        choices: [
          { label: { fr: 'Tourner la page — clore la nuit', en: 'Turn the page — close the night' }, tag: 'page', final: 'page', next: 'b1', note: { fr: 'Vous tournez la dernière page : la nuit 11 est close.', en: 'You turn the last page: Night 11 is closed.' } },
          {
            label: { fr: 'Tenir l’aube — refermer la saison', en: 'Hold the dawn — close the season' },
            tag: 'aube',
            final: 'aube',
            next: 'b2',
            requiresThread: true,
            requiresEnding: 'l_emetteur',
            requiresN10Flawless: true,
            requiresPerfect: true,
            note: { fr: 'Vous tenez l’aube : la saison se referme sans dette.', en: 'You hold the dawn: the season closes debt-free.' },
          },
          {
            label: { fr: 'Écouter la seconde ligne — entendre ce que la ligne taisait', en: 'Listen to the second line — hear what the line kept hidden' },
            tag: 'ecoute',
            final: 'ecoute',
            next: 'b3',
            requiresHiddenClues: true,
            note: { fr: 'Vous écoutez la seconde fois : les trois indices cachés se remettent à l’endroit.', en: 'You listen a second time: the three hidden clues turn the right way round.' },
          },
          {
            label: { fr: 'Tenir la double aube — refermer les deux lignes', en: 'Hold the double dawn — close both lines' },
            tag: 'aube',
            final: 'double',
            next: 'b4',
            requiresThread: true,
            requiresEnding: 'l_emetteur',
            requiresN10Flawless: true,
            requiresPerfect: true,
            requiresHiddenClues: true,
            requiresHiddenBoard: true,
            note: { fr: 'Vous tenez la double aube : la ligne a été écoutée deux fois, la saison se referme deux fois sans dette.', en: 'You hold the double dawn: the line was heard twice, the season closes twice debt-free.' },
          },
        ],
      },
      { id: 'b1', lines: [{ who: 'standard', text: { fr: "La page se tourne. Le standard noir s'éteint doucement. Au matin, Bellgrave gardera la trace de ce que vous avez répondu.", en: 'The page turns. The black switchboard goes dark gently. In the morning, Bellgrave will keep the trace of what you answered.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'standard', text: { fr: "Vous tenez l'aube. La porteuse se tait, le registre se ferme, et pour la première fois la lumière entre dans la salle du fil.", en: 'You hold the dawn. The carrier falls silent, the register closes, and for the first time light enters the thread room.' } }], next: 'end' },
      { id: 'b3', lines: [{ who: 'standard', text: { fr: "Vous laissez la page ouverte et vous dites : « J’écoute la seconde fois. » Le souffle qui précédait Berthe revient avec la voix de Nora ; le mot à l’envers se remet à l’endroit. La ligne a parlé deux fois.", en: 'You leave the page open and say: “I am listening a second time.” The breath that preceded Berthe returns in Nora’s voice; the backward word turns the right way round. The line has spoken twice.' } }], next: 'end' },
      { id: 'b4', lines: [{ who: 'standard', text: { fr: "Vous tenez le combiné et le registre rouge. Les trois indices cachés et leurs trois hypothèses se croisent sans brûler aucune fiche. « Léo Vasseur. Fils de Nora. Deuxième écoute terminée. » Le standard s’éteint sans un souffle de trop.", en: 'You hold the handset and the red register. The three hidden clues and their three hypotheses cross without burning any card. “Léo Vasseur. Son of Nora. Second listen complete.” The switchboard goes dark without one breath too many.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: "02 h 40. La dernière ligne se coupe. Fin de la saison 1.", en: '02:40. The last line cuts out. End of season 1.' } }] },
    ],
  },
];

export const NIGHT11_CINEMATICS: Record<string, CinematicDef> = {
  n11_intro: {
    id: 'n11_intro',
    night: 11,
    title: '22 NOVEMBRE 2026 — 23 H 02',
    subtitle: 'Centre 911 de Bellgrave — la dernière nuit',
    scenes: [
      { art: 'art/scenes/n11-hall.svg', fx: 'flicker', sfx: 'static', text: "22 novembre 2026, 23 h 02. La porteuse s'est tue depuis hier, mais le hall du centre 911 garde une lumière allumée au-dessus du poste 04." },
      { art: 'art/scenes/n11-studio.svg', fx: 'static', sfx: 'dial', text: "Sous le bâtiment, le studio de secours est vide pour la première fois. Sur la console, une dernière ligne clignote : dix appels, pas un de plus." },
      { tone: 'mono', sfx: 'click', text: "Dans le Dossier, le registre rouge a gardé la trace des hypothèses. Sept pages justes, trois fausses, et une page blanche qui attend un nom." },
      { art: 'art/scenes/n11-dawn.svg', fx: 'rain', text: "Dehors, la nuit du 22 au 23 novembre est la plus longue de l'année. Quelque part sur la colline, le relais de Mireval achève de refroidir." },
      { text: "Dix appels. Trois décisions. Deux fins. La dernière nuit commence." },
    ],
  },
  n11_mid: {
    id: 'n11_mid',
    night: 11,
    title: '23 NOVEMBRE 2026 — 00 H 59',
    subtitle: 'Salle du fil — le registre rouge',
    scenes: [
      { art: 'art/scenes/n11-thread.svg', fx: 'flicker', sfx: 'static', text: "00 h 59. Cinq appels sont derrière vous. Dans la salle du fil, le registre rouge s'ouvre sur la dernière page." },
      { art: 'art/scenes/n11-studio.svg', fx: 'static', sfx: 'carrier', text: "La voix de Nora n'est plus une boucle : elle attend une décision. Ce que vous avez répondu à l'émetteur pèse déjà sur la suite." },
      { tone: 'mono', sfx: 'switch', text: "Les sept hypothèses justes du Fil rouge brillent d'un seul tenant. Les trois fausses sont restées dans la marge, écartées." },
      { art: 'art/scenes/n11-thread.svg', fx: 'scan', text: "Il reste cinq appels, un registre à trancher et un nom à dire. Le standard noir ne sonnera pas une troisième fois." },
    ],
  },
  n11_outro: {
    id: 'n11_outro',
    night: 11,
    title: 'LA DERNIÈRE NUIT SE TERME',
    subtitle: 'Poste 04 — 02 h 40',
    scenes: [
      { art: 'art/scenes/n11-hall.svg', fx: 'flicker', sfx: 'static', text: "02 h 40. La dernière ligne se coupe. Le standard noir s'éteint pièce par pièce, comme un bâtiment qui s'endort." },
      { art: 'art/scenes/n11-thread.svg', fx: 'scan', sfx: 'click', text: "Dans le registre rouge, la page blanche s'est remplie. Ce qui a été dit cette nuit ne s'effacera plus." },
      { art: 'art/scenes/n11-studio.svg', fx: 'static', sfx: 'carrier', text: "Sous le centre, le studio de secours ne diffuse plus rien. La fréquence 04,4 MHz est redevenue un silence de cave." },
      { art: 'art/scenes/n11-dawn.svg', fx: 'rain', sfx: 'chime', text: "Sur la colline, le ciel de Bellgrave pâlit. Le relais de Mireval est froid, et la première voiture passe sur la route des Tilleuls." },
      { tone: 'dark', text: "Vous posez le combiné. Pour la première fois depuis quinze ans, personne ne répond à votre place : la saison 1 est finie." },
    ],
  },
};

export const NIGHT11_CALL_COUNT = NIGHT11_CALLS.length;
export const NIGHT11_CLUE_COUNT = Object.keys(NIGHT11_CLUES).length;
export const NIGHT11_CINE_COUNT = Object.keys(NIGHT11_CINEMATICS).length;

export function night11Call(id: string): Night11Call | undefined {
  return NIGHT11_CALLS.find((c) => c.id === id);
}

export function night11Node(call: Night11Call, nodeId: string | null): Night11Node | undefined {
  return call.nodes.find((n) => n.id === (nodeId ?? call.start)) ?? call.nodes.find((n) => n.id === call.start);
}

export function night11FirstCallWithClue(clueId: string): Night11Call | undefined {
  return NIGHT11_CALLS.find((c) => (c.clues ?? []).includes(clueId));
}
