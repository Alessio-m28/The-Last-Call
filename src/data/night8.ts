/**
 * v5.7 — NUIT 8 « LE DERNIER OPÉRATEUR » (contenu bilingue FR/EN).
 *
 * Dernière nuit du centre 911 de Bellgrave, après la nuit 7 : 8 appels
 * entrants, 6 indices, 2 cinématiques, 1 choix final et la 16e fin secrète
 * `dernier_operateur`. Module chargé à la demande ; les compteurs historiques
 * (CALLS, CLUES) ne sont pas modifiés.
 */
import type { CinematicDef } from '../core/types';
import type { Night0Clue, Night0Line, Night0Text } from './night0';

export type Night8Text = Night0Text;
export type Night8Line = Night0Line;
export interface Night8Choice {
  label: Night8Text;
  tag?: string;
  next: string;
  note?: Night8Text;
  /** Choix final de l'appel 8 : prendre la relève (`rester`) ou raccrocher (`partir`). */
  final?: 'rester' | 'partir';
}
export interface Night8Node {
  id: string;
  lines: Night8Line[];
  choices?: Night8Choice[];
  next?: string;
}
export interface Night8Call {
  id: string;
  label: Night8Text;
  from: Night8Text;
  number: string;
  clock: string;
  ambient?: boolean;
  start: string;
  nodes: Night8Node[];
  clues: string[];
}
export type Night8Clue = Night0Clue;

export const NIGHT8_META = {
  night: 8,
  title: { fr: 'LE DERNIER OPÉRATEUR', en: 'THE LAST OPERATOR' },
  subtitle: { fr: 'Nuit du 19 au 20 novembre 2026 — la dernière garde', en: 'Night of 19–20 November 2026 — the last shift' },
  duration: { fr: '20 à 30 min', en: '20 to 30 min' },
};

export const NIGHT8_BRIEFING: Night8Text[] = [
  { fr: '21 h 52. Le centre 911 ferme à l’aube. Vous avez signé la dernière feuille de service : nuit 8, poste 04.', en: '21:52. The 911 centre closes at dawn. You signed the last duty sheet: Night 8, desk 04.' },
  { fr: 'Huit appels entrants vont encore sonner. Certains viennent de postes vides, d’autres de personnes qui ne devraient plus pouvoir appeler.', en: 'Eight incoming calls will still ring. Some come from empty desks, others from people who should no longer be able to call.' },
  { fr: 'Écoutez, notez, tranchez. Six indices sont répartis dans ces huit appels ; deux d’entre eux ne laissent aucune trace écrite.', en: 'Listen, write it down, decide. Six clues are spread across these eight calls; two of them leave no written trace.' },
  { fr: 'Votre progression est gardée à part (`tlc.night8.v1`) : ni les sauvegardes 1 à 7, ni la nuit 0, ni les autres profils ne sont touchés.', en: 'Your progress is kept separately (`tlc.night8.v1`): neither saves 1–7, nor Night 0, nor the other profiles are touched.' },
];

export const NIGHT8_CLUES: Record<string, Night8Clue> = {
  n8_ordre_fermeture: {
    id: 'n8_ordre_fermeture',
    title: { fr: 'L’ordre de fermeture', en: 'The closure order' },
    text: {
      fr: 'Kessler a reçu l’ordre de fermer le centre à 06 h 00. La dernière ligne ne doit pas être coupée par un technicien : elle doit être transmise par un opérateur qui reste au poste jusqu’au bout.',
      en: 'Kessler was ordered to close the centre at 06:00. The last line must not be cut by a technician: it must be handed over by an operator who stays at the desk to the end.',
    },
  },
  n8_ines_adieu: {
    id: 'n8_ines_adieu',
    title: { fr: 'Le départ d’Inès', en: 'Inès’s departure' },
    text: {
      fr: 'Inès quitte le centre à 05 h 00, comme prévu. Sur le planning, la nuit 8 porte deux noms : le vôtre, et celui d’Ilya Voss, barré en septembre mais jamais remplacé.',
      en: 'Inès leaves the centre at 05:00, as planned. On the roster, Night 8 has two names: yours, and Ilya Voss’s, crossed out in September but never replaced.',
    },
  },
  n8_voix_ilya: {
    id: 'n8_voix_ilya',
    title: { fr: 'La relève d’Ilya', en: 'Ilya’s handover' },
    text: {
      fr: 'Ilya Voss ne peut pas quitter le local technique tant que la ligne 0 n’a pas été transmise à quelqu’un. Il n’est pas prisonnier : il est la fiche précédente, et il attend qu’on le relève.',
      en: 'Ilya Voss cannot leave the technical room until line 0 has been handed over to someone. He is not a prisoner: he is the previous jack, waiting to be relieved.',
    },
  },
  n8_nora_relais: {
    id: 'n8_nora_relais',
    title: { fr: 'Ce que veut la ligne 0', en: 'What line 0 wants' },
    text: {
      fr: 'Nora Vasseur dit la vérité : la ligne 0 ne réclame pas une victime. Elle attend un opérateur qui tienne jusqu’au matin et prononce la formule de clôture : « Ici le poste 04, la relève est prise. »',
      en: 'Nora Vasseur tells the truth: line 0 is not asking for a victim. It waits for an operator who holds until morning and says the closing formula: “Desk 04 here, the watch is taken over.”',
    },
  },
  n8_fiche_vierge: {
    id: 'n8_fiche_vierge',
    title: { fr: 'La fiche seize', en: 'Jack sixteen' },
    text: {
      fr: 'Le standard de 1974 n’a que vingt fiches, mais la dix-septième est libre et marquée d’un trait de cire : c’est la fiche de l’opérateur sortant. Elle ne se remplit que si quelqu’un accepte la relève.',
      en: 'The 1974 switchboard has only twenty jacks, yet the seventeenth is free and marked with a line of wax: it is the outgoing operator’s jack. It is only filled if someone accepts the handover.',
    },
  },
  n8_derniere_ligne: {
    id: 'n8_derniere_ligne',
    title: { fr: 'La dernière sonnerie', en: 'The last ring' },
    text: {
      fr: 'Le dernier appel de la nuit 8 vient du poste 04 lui-même, à 05 h 59. Il ne demande plus d’écouter : il demande de choisir entre rester à la relève ou raccrocher pour toute la ligne.',
      en: 'The last call of Night 8 comes from desk 04 itself, at 05:59. It no longer asks you to listen: it asks you to choose between taking over the watch or hanging up for the whole line.',
    },
  },
};

export const NIGHT8_CALLS: Night8Call[] = [
  {
    id: 'n8_c01',
    label: { fr: 'Appel 1 — L’ordre de fermeture', en: 'Call 1 — The closure order' },
    from: { fr: 'Roland Kessler — ligne interne', en: 'Roland Kessler — internal line' },
    number: 'POSTE 01',
    clock: '22 h 04',
    start: 'a',
    clues: ['n8_ordre_fermeture'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: 'Léo. Kessler. Je vous appelle du bureau, pas du couloir.', en: 'Léo. Kessler. I am calling from the office, not the corridor.' } },
          { who: 'vous', text: { fr: 'Vous n’êtes pas au centre, monsieur ?', en: 'You are not at the centre, sir?' } },
          { who: 'appelant', text: { fr: 'Plus maintenant. Le centre ferme à 06 h 00. La société m’a envoyé l’ordre de fermeture cet après-midi.', en: 'Not anymore. The centre closes at 06:00. The company sent me the closure order this afternoon.' } },
          { who: 'appelant', text: { fr: 'Un technicien viendra couper les lignes à six heures. Toutes, sauf une. La ligne 0 ne se coupe pas : elle se transmet.', en: 'A technician will cut the lines at six. All of them, except one. Line 0 cannot be cut: it is handed over.' } },
        ],
        choices: [
          { label: { fr: '« Me transmettre à qui ? »', en: '“Hand it over to whom?”' }, tag: 'question', next: 'b1', note: { fr: 'Kessler a dit « se transmet », pas « se débranche ».', en: 'Kessler said “handed over”, not “unplugged”.' } },
          { label: { fr: '« Vous saviez pour la nuit 8 ? »', en: '“Did you know about Night 8?”' }, tag: 'calme', next: 'b2' },
          { label: { fr: '« Je ne resterai pas seul ici. »', en: '“I won’t stay here alone.”' }, tag: 'ferme', next: 'b3' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: 'À celui qui est déjà dans le standard. Il attend quelqu’un qui tienne jusqu’au matin. Vous avez signé la feuille, Léo.', en: 'To the one already in the switchboard. It is waiting for someone to hold until morning. You signed the sheet, Léo.' } }], next: 'c' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: 'La nuit 8 figure au planning depuis 1974. Personne ne l’avait prise depuis quinze ans. Vous êtes le premier à la demander.', en: 'Night 8 has been on the roster since 1974. Nobody had taken it for fifteen years. You are the first to ask for it.' } }], next: 'c' },
      { id: 'b3', lines: [{ who: 'appelant', text: { fr: 'Vous ne serez pas seul. C’est bien ça le problème. Tout ce qui a décroché avant vous sera dans la ligne.', en: 'You will not be alone. That is the problem. Everything that picked up before you will be in the line.' } }], next: 'c' },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: { fr: 'Je ne vous rappellerai plus. Si la ligne 0 vous parle, écoutez-la jusqu’au bout. Et ne dites pas votre nom trop vite.', en: 'I will not call you again. If line 0 speaks to you, listen to the end. And do not give your name too quickly.' } },
          { who: 'vous', text: { fr: 'Monsieur Kessler ?', en: 'Mr Kessler?' } },
          { who: 'appelant', text: { fr: 'Bonne dernière nuit, opérateur.', en: 'Have a good last night, operator.' } },
          { who: 'systeme', text: { fr: 'Communication terminée — 22 h 07.', en: 'Call ended — 22:07.' } },
        ],
      },
    ],
  },
  {
    id: 'n8_c02',
    label: { fr: 'Appel 2 — Le départ d’Inès', en: 'Call 2 — Inès’s departure' },
    from: { fr: 'Inès Ferrand — poste 02', en: 'Inès Ferrand — desk 02' },
    number: '01 44 08 22 02',
    clock: '22 h 26',
    start: 'a',
    clues: ['n8_ines_adieu'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: 'Léo ? C’est Inès. Tu es encore au poste 04 ?', en: 'Léo? It’s Inès. Are you still at desk 04?' } },
          { who: 'vous', text: { fr: 'Oui. Kessler m’a appelé. Le centre ferme à six heures.', en: 'Yes. Kessler called me. The centre closes at six.' } },
          { who: 'appelant', text: { fr: 'Je sais. J’ai vu le planning. La nuit 8 porte ton nom et celui d’Ilya Voss, barré en septembre. Ils n’ont jamais pris la peine de l’effacer.', en: 'I know. I saw the roster. Night 8 has your name and Ilya Voss’s, crossed out in September. They never bothered to erase it.' } },
          { who: 'appelant', text: { fr: 'Je pars à cinq heures, comme c’est prévu. Je viendrai te chercher dans la salle des opérateurs. Si tu n’y es pas, je ne t’attendrai pas.', en: 'I leave at five, as planned. I will come and get you from the operators’ room. If you are not there, I will not wait for you.' } },
        ],
        choices: [
          { label: { fr: '« Tu crois que je dois partir avec toi ? »', en: '“Do you think I should leave with you?”' }, tag: 'question', next: 'b1' },
          { label: { fr: '« Reste au poste 02 jusqu’à cinq heures. »', en: '“Stay at desk 02 until five.”' }, tag: 'ferme', next: 'b2' },
          { label: { fr: '« Merci d’être venue, Inès. »', en: '“Thank you for coming, Inès.”' }, tag: 'doux', next: 'b3' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: 'Je crois surtout que le centre n’a pas besoin d’un mort de plus. Il a besoin de quelqu’un qui sache raccrocher au bon moment.', en: 'I mostly think the centre does not need one more dead person. It needs someone who knows how to hang up at the right moment.' } }], next: 'c' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: 'Je reste. Mais à cinq heures, je prends mon manteau et je descends. Ne me demande pas de rester après.', en: 'I will stay. But at five, I take my coat and go down. Do not ask me to stay after that.' } }], next: 'c' },
      { id: 'b3', lines: [{ who: 'appelant', text: { fr: 'Ne me remercie pas. Écoute les appels jusqu’au bout et note tout. C’est comme ça qu’on sort d’une nuit.', en: 'Do not thank me. Listen to the calls to the end and write everything down. That is how you get out of a night.' } }], next: 'c' },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: { fr: 'Un dernier truc. Si le poste 02 sonne après mon départ, ne décroche pas. Ce ne sera pas moi.', en: 'One last thing. If desk 02 rings after I leave, do not pick up. It will not be me.' } },
          { who: 'vous', text: { fr: 'Qui ce sera ?', en: 'Who will it be?' } },
          { who: 'appelant', text: { fr: 'Quelqu’un qui a besoin qu’on lui réponde. Bonne nuit, Léo.', en: 'Someone who needs an answer. Good night, Léo.' } },
          { who: 'systeme', text: { fr: 'Communication terminée — poste 02.', en: 'Call ended — desk 02.' } },
        ],
      },
    ],
  },
  {
    id: 'n8_c03',
    label: { fr: 'Appel 3 — La relève d’Ilya', en: 'Call 3 — Ilya’s handover' },
    from: { fr: 'Ilya Voss — local technique', en: 'Ilya Voss — technical room' },
    number: 'NIVEAU −1 / POSTE 04',
    clock: '22 h 51',
    start: 'a',
    clues: ['n8_voix_ilya'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: 'Léo. C’est Ilya. Ne dis rien tout de suite, écoute ma voix.', en: 'Léo. It’s Ilya. Do not say anything yet, listen to my voice.' } },
          { who: 'vous', text: { fr: 'Vous êtes dans le local technique ? Kessler a dit que vous étiez parti.', en: 'Are you in the technical room? Kessler said you had left.' } },
          { who: 'appelant', text: { fr: 'Je suis parti le 3 septembre. On m’a débranché, plutôt. Le local a gardé ma voix parce que personne n’a pris la relève.', en: 'I left on 3 September. Unplugged, rather. The room kept my voice because nobody took over.' } },
          { who: 'appelant', text: { fr: 'La ligne 0 n’est pas un piège. C’est un poste de nuit sans fin. Quelqu’un doit tenir la fiche pour que les autres puissent raccrocher.', en: 'Line 0 is not a trap. It is a night desk without end. Someone has to hold the jack so the others can hang up.' } },
        ],
        choices: [
          { label: { fr: '« Si je prends la relève, vous sortez ? »', en: '“If I take over, will you get out?”' }, tag: 'question', next: 'b1', note: { fr: 'Ilya a dit « la fiche précédente ». Pas un fantôme : un poste à transmettre.', en: 'Ilya said “the previous jack”. Not a ghost: a post to hand over.' } },
          { label: { fr: '« Je ne veux pas finir comme vous. »', en: '“I don’t want to end up like you.”' }, tag: 'calme', next: 'b2' },
          { label: { fr: '« Pourquoi moi et pas Kessler ? »', en: '“Why me and not Kessler?”' }, tag: 'ferme', next: 'b3' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: 'Je sortirai. Je remonterai l’escalier, je verrai la porte de verre, et je ne me retournerai pas. C’est comme ça que ça marche.', en: 'I will get out. I will climb the stairs, see the glass door, and not look back. That is how it works.' } }], next: 'c' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: 'Je suis resté par peur, pas par devoir. Toi, tu peux choisir. La ligne ne prend que ce qu’on lui laisse.', en: 'I stayed out of fear, not duty. You can choose. The line only takes what you leave it.' } }], next: 'c' },
      { id: 'b3', lines: [{ who: 'appelant', text: { fr: 'Kessler a signé la fermeture. Il a passé quinze ans à éviter cette fiche. Toi, tu es jeune : le standard croit que tu tiendras plus longtemps.', en: 'Kessler signed the closure. He spent fifteen years avoiding this jack. You are young: the switchboard thinks you will hold longer.' } }], next: 'c' },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: { fr: 'Quand la dernière sonnerie viendra, ne réponds pas avec ton nom. Réponds avec la formule de clôture. Nora te dira laquelle.', en: 'When the last ring comes, do not answer with your name. Answer with the closing formula. Nora will tell you which one.' } },
          { who: 'vous', text: { fr: 'Ma mère ?', en: 'My mother?' } },
          { who: 'appelant', text: { fr: 'Elle a tenu la ligne jusqu’au bout en 2011. Elle sait ce que ça coûte.', en: 'She held the line to the end in 2011. She knows what it costs.' } },
          { who: 'systeme', text: { fr: 'Communication terminée — niveau −1.', en: 'Call ended — level −1.' } },
        ],
      },
    ],
  },
  {
    id: 'n8_c04',
    label: { fr: 'Appel 4 — Ce que veut la ligne 0', en: 'Call 4 — What line 0 wants' },
    from: { fr: 'Nora Vasseur — LIGNE 0', en: 'Nora Vasseur — LINE 0' },
    number: 'LIGNE 0',
    clock: '23 h 18',
    start: 'a',
    clues: ['n8_nora_relais'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'voix', text: { fr: 'Léo. C’est maman. Ne raccroche pas, je ne peux plus rappeler deux fois.', en: 'Léo. It’s Mum. Do not hang up, I cannot call twice anymore.' } },
          { who: 'vous', text: { fr: 'Maman… Kessler ferme le centre à six heures.', en: 'Mum… Kessler closes the centre at six.' } },
          { who: 'voix', text: { fr: 'Je sais. C’est pour ça que la ligne est ouverte ce soir. Elle n’a pas besoin d’une victime, Léo. Elle a besoin d’un opérateur qui tienne jusqu’au matin.', en: 'I know. That is why the line is open tonight. It does not need a victim, Léo. It needs an operator who holds until morning.' } },
          { who: 'voix', text: { fr: 'En 2011, j’ai tenu quatorze minutes. Personne ne m’a dit la formule. Toi, je peux te la donner.', en: 'In 2011, I held for fourteen minutes. Nobody told me the formula. You, I can give it to you.' } },
        ],
        choices: [
          { label: { fr: '« Quelle formule ? »', en: '“Which formula?”' }, tag: 'question', next: 'b1' },
          { label: { fr: '« Pourquoi tu ne me l’as pas dit avant ? »', en: '“Why didn’t you tell me before?”' }, tag: 'doux', next: 'b2' },
          { label: { fr: '« Je ne veux pas rester toute une nuit. »', en: '“I don’t want to stay all night.”' }, tag: 'ferme', next: 'b3' },
        ],
      },
      { id: 'b1', lines: [{ who: 'voix', text: { fr: 'Quand le poste 04 sonnera la dernière fois, réponds : « Ici le poste 04, la relève est prise. » Pas ton nom. La formule. C’est elle qui referme la boucle.', en: 'When desk 04 rings for the last time, answer: “Desk 04 here, the watch is taken over.” Not your name. The formula. It is what closes the loop.' } }], next: 'c' },
      { id: 'b2', lines: [{ who: 'voix', text: { fr: 'Parce qu’il fallait d’abord que tu écoutes les appels. Un fils qui obéit n’aurait pas tenu. Un opérateur qui comprend, oui.', en: 'Because you first had to listen to the calls. A son who obeys would not have held. An operator who understands, yes.' } }], next: 'c' },
      { id: 'b3', lines: [{ who: 'voix', text: { fr: 'Alors raccroche à la fin et laisse la ligne se refermer sur elle-même. Tu partiras, mais le centre continuera de sonner dans le noir. C’est un choix aussi.', en: 'Then hang up at the end and let the line close on itself. You will leave, but the centre will keep ringing in the dark. That is a choice too.' } }], next: 'c' },
      {
        id: 'c',
        lines: [
          { who: 'voix', text: { fr: 'Je ne te demande pas de rester pour toujours. Seulement de tenir cette nuit et de faire ce que personne n’a fait en 1974 : transmettre proprement.', en: 'I am not asking you to stay forever. Only to hold this night and do what nobody did in 1974: hand over cleanly.' } },
          { who: 'vous', text: { fr: 'Et toi ?', en: 'And you?' } },
          { who: 'voix', text: { fr: 'Moi, j’ai fini mon quart. À toi de voir si tu prends le suivant.', en: 'Me, my shift is over. Up to you whether you take the next one.' } },
          { who: 'systeme', text: { fr: 'Ligne 0 — mise en attente.', en: 'Line 0 — on hold.' } },
        ],
      },
    ],
  },
  {
    id: 'n8_c05',
    label: { fr: 'Appel 5 — Le chœur des lignes', en: 'Call 5 — The choir of lines' },
    from: { fr: 'Toutes les lignes — voix superposées', en: 'All lines — overlapping voices' },
    number: '24 LIGNES',
    clock: '23 h 47',
    start: 'a',
    clues: [],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'voix', text: { fr: 'Bonsoir, ici le poste quatre.', en: 'Good evening, desk four here.' } },
          { who: 'voix', text: { fr: 'Bonsoir, ici le poste quatre. Vous êtes nouveau ?', en: 'Good evening, desk four here. Are you new?' } },
          { who: 'voix', text: { fr: 'Il ne restera pas. Ils partent tous à six heures.', en: 'He will not stay. They all leave at six.' } },
          { who: 'voix', text: { fr: 'Celui-là a écouté les appels. Celui-là sait compter jusqu’à treize.', en: 'This one listened to the calls. This one can count to thirteen.' } },
          { who: 'vous', text: { fr: 'Qui êtes-vous ?', en: 'Who are you?' } },
          { who: 'voix', text: { fr: 'Nous sommes ce que le standard a gardé. Tais-toi un instant. Écoute comme c’est calme quand personne ne raccroche.', en: 'We are what the switchboard kept. Be quiet for a moment. Listen how calm it is when nobody hangs up.' } },
        ],
        choices: [
          { label: { fr: 'Écouter en silence.', en: 'Listen in silence.' }, tag: 'calme', next: 'b1', note: { fr: 'Vingt-quatre voix, un seul souffle. Aucune ne demandait d’aide.', en: 'Twenty-four voices, one breath. None of them was asking for help.' } },
          { label: { fr: '« Je ne suis pas l’un de vous. »', en: '“I am not one of you.”' }, tag: 'ferme', next: 'b2' },
          { label: { fr: '« Que dois-je faire pour vous libérer ? »', en: '“What must I do to free you?”' }, tag: 'question', next: 'b3' },
        ],
      },
      { id: 'b1', lines: [{ who: 'voix', text: { fr: '…', en: '…' } }, { who: 'voix', text: { fr: 'Il écoute. Peut-être qu’il tiendra.', en: 'He listens. Maybe he will hold.' } }], next: 'c' },
      { id: 'b2', lines: [{ who: 'voix', text: { fr: 'Pas encore. Mais tu as déjà leur voix dans le carnet.', en: 'Not yet. But you already have their voices in the notebook.' } }], next: 'c' },
      { id: 'b3', lines: [{ who: 'voix', text: { fr: 'Une seule chose : que quelqu’un réponde à la dernière sonnerie et dise que la relève est prise. Ensuite, on pourra se taire.', en: 'One thing only: someone must answer the last ring and say the watch is taken over. Then we can be quiet.' } }], next: 'c' },
      {
        id: 'c',
        lines: [
          { who: 'voix', text: { fr: 'La ligne se coupe dans dix minutes.', en: 'The line cuts in ten minutes.' } },
          { who: 'voix', text: { fr: 'Non. Elle ne se coupe pas. Elle attend.', en: 'No. It does not cut. It waits.' } },
          { who: 'systeme', text: { fr: 'Appel interrompu — 24 lignes raccrochées en même temps.', en: 'Call interrupted — 24 lines hung up at once.' } },
        ],
      },
    ],
  },
  {
    id: 'n8_c06',
    label: { fr: 'Appel 6 — La fiche seize', en: 'Call 6 — Jack sixteen' },
    from: { fr: 'Standard de 1974 — débarras', en: '1974 switchboard — storage room' },
    number: 'POSTE 1974',
    clock: '01 h 12',
    start: 'a',
    clues: ['n8_fiche_vierge'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'standard', text: { fr: 'La cire est chaude, ce soir. Vous avez amené votre propre fiche.', en: 'The wax is warm tonight. You brought your own jack.' } },
          { who: 'vous', text: { fr: 'Je n’ai rien apporté. Je suis au poste 04.', en: 'I brought nothing. I am at desk 04.' } },
          { who: 'standard', text: { fr: 'Le poste 04 est une fiche, monsieur Vasseur. Le standard en a vingt. La dix-septième est vide depuis 1974 : c’est celle de l’opérateur sortant.', en: 'Desk 04 is a jack, Mr Vasseur. The switchboard has twenty. The seventeenth has been empty since 1974: it is the outgoing operator’s jack.' } },
          { who: 'standard', text: { fr: 'Elle ne se remplit que si quelqu’un accepte la relève. Si vous raccrochez sans la formule, la fiche reste vide et la ligne continue de sonner.', en: 'It is only filled if someone accepts the handover. If you hang up without the formula, the jack stays empty and the line keeps ringing.' } },
        ],
        choices: [
          { label: { fr: '« Qui a occupé la fiche seize avant moi ? »', en: '“Who held jack sixteen before me?”' }, tag: 'question', next: 'b1' },
          { label: { fr: '« Je peux laisser la fiche vide. »', en: '“I can leave the jack empty.”' }, tag: 'ferme', next: 'b2' },
          { label: { fr: '« Comment on remplit la fiche ? »', en: '“How do you fill the jack?”' }, tag: 'calme', next: 'b3' },
        ],
      },
      { id: 'b1', lines: [{ who: 'standard', text: { fr: 'Personne. C’est pour ça que la ligne a dû apprendre à parler toute seule. Vous êtes le premier à qui on propose la place.', en: 'Nobody. That is why the line had to learn to speak by itself. You are the first one offered the place.' } }], next: 'c' },
      { id: 'b2', lines: [{ who: 'standard', text: { fr: 'Vous pouvez. Alors à six heures, le technicien coupera le courant et la ligne 0 sonnera dans un bâtiment vide. Les voix n’auront plus personne à qui parler.', en: 'You can. Then at six, the technician will cut the power and line 0 will ring in an empty building. The voices will have nobody left to speak to.' } }], next: 'c' },
      { id: 'b3', lines: [{ who: 'standard', text: { fr: 'Avec la formule, à la dernière sonnerie. Et en restant assis jusqu’à ce que le standard l’entende. La cire garde l’empreinte de la paume.', en: 'With the formula, at the last ring. And by staying seated until the switchboard hears it. The wax keeps the print of the palm.' } }], next: 'c' },
      {
        id: 'c',
        lines: [
          { who: 'standard', text: { fr: 'Vous avez encore le temps d’écouter les deux derniers appels. Après, il faudra répondre.', en: 'You still have time to listen to the last two calls. After that, you will have to answer.' } },
          { who: 'vous', text: { fr: 'Vous ne me laisserez pas tranquille ?', en: 'Will you not leave me alone?' } },
          { who: 'standard', text: { fr: 'Je suis un standard, monsieur. Je ne fais que transmettre.', en: 'I am a switchboard, sir. I only pass things on.' } },
          { who: 'systeme', text: { fr: 'Communication terminée — poste 1974.', en: 'Call ended — desk 1974.' } },
        ],
      },
    ],
  },
  {
    id: 'n8_c07',
    label: { fr: 'Appel 7 — La caméra 3', en: 'Call 7 — Camera 3' },
    from: { fr: 'Sonia Varga — ligne interne 03', en: 'Sonia Varga — internal line 03' },
    number: 'INTERNE 03',
    clock: '03 h 06',
    start: 'a',
    clues: [],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: 'Léo ? Sonia. Je regarde la caméra 3 depuis chez moi.', en: 'Léo? Sonia. I am watching camera 3 from home.' } },
          { who: 'vous', text: { fr: 'Vous voyez quoi ?', en: 'What do you see?' } },
          { who: 'appelant', text: { fr: 'La salle des opérateurs est vide. Tous les écrans sont éteints. Pourtant, sur la caméra 3, le poste 04 est occupé. L’horodatage dit 05 h 59.', en: 'The operators’ room is empty. All screens are off. Yet on camera 3, desk 04 is occupied. The timestamp says 05:59.' } },
          { who: 'appelant', text: { fr: 'Et le type assis à ta place… il porte ton badge. Il tient le combiné à deux mains. Ne monte pas dans la salle, Léo. Reste où tu es.', en: 'And the guy sitting in your seat… he wears your badge. He holds the handset with both hands. Do not go up to the room, Léo. Stay where you are.' } },
        ],
        choices: [
          { label: { fr: '« Regardez l’heure, Sonia. Il est trois heures. »', en: '“Look at the time, Sonia. It is three.”' }, tag: 'question', next: 'b1', note: { fr: 'Sur la caméra 3, la nuit 8 est déjà finie : 05 h 59. L’image ne montre pas le présent.', en: 'On camera 3, Night 8 is already over: 05:59. The picture does not show the present.' } },
          { label: { fr: '« Vous avez gardé la bande ? »', en: '“Did you keep the tape?”' }, tag: 'calme', next: 'b2' },
          { label: { fr: '« Pourquoi vous m’appelez maintenant ? »', en: '“Why are you calling me now?”' }, tag: 'ferme', next: 'b3' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: 'Je sais. C’est pour ça que je t’appelle. La caméra montre la fin de la nuit avant qu’elle arrive. Quelqu’un est déjà assis à ta place à 05 h 59.', en: 'I know. That is why I am calling. The camera shows the end of the night before it arrives. Someone is already sitting in your seat at 05:59.' } }], next: 'c' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: 'Oui. Je l’ai copiée sur une cassette. Si tu sors du centre à six heures, je la donnerai à Inès. Si tu restes… elle ne servira à rien.', en: 'Yes. I copied it onto a tape. If you leave the centre at six, I will give it to Inès. If you stay… it will be useless.' } }], next: 'c' },
      { id: 'b3', lines: [{ who: 'appelant', text: { fr: 'Parce que c’est la dernière nuit où je peux te joindre. Après six heures, la ligne 03 sera coupée avec les autres.', en: 'Because this is the last night I can reach you. After six, line 03 will be cut with the others.' } }], next: 'c' },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: { fr: 'Je coupe la caméra, je ne veux pas voir la suite. Quoi que tu choisisses à la fin, Léo, choisis-le les yeux ouverts.', en: 'I am turning off the camera, I do not want to see the rest. Whatever you choose at the end, Léo, choose it with your eyes open.' } },
          { who: 'vous', text: { fr: 'Sonia ?', en: 'Sonia?' } },
          { who: 'systeme', text: { fr: 'Communication terminée — ligne interne 03.', en: 'Call ended — internal line 03.' } },
        ],
      },
    ],
  },
  {
    id: 'n8_c08',
    label: { fr: 'Appel 8 — La dernière sonnerie', en: 'Call 8 — The last ring' },
    from: { fr: 'Poste 04 — vous-même', en: 'Desk 04 — yourself' },
    number: 'POSTE 04 / LIGNE 0',
    clock: '05 h 59',
    start: 'a',
    clues: ['n8_derniere_ligne'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'voix', text: { fr: 'Le poste 04 sonne une dernière fois. Vous êtes assis devant. Il n’y a plus personne dans le centre.', en: 'Desk 04 rings one last time. You are sitting in front of it. There is nobody left in the centre.' } },
          { who: 'voix', text: { fr: 'Décrochez. Dites la formule, ou dites votre nom. Les deux referment la nuit ; seul l’un des deux libère la ligne.', en: 'Pick up. Say the formula, or say your name. Both close the night; only one of them frees the line.' } },
          { who: 'vous', text: { fr: 'Ici le poste 04.', en: 'Desk 04 here.' } },
          { who: 'voix', text: { fr: '…', en: '…' } },
        ],
        choices: [
          { label: { fr: '« Ici le poste 04, la relève est prise. »', en: '“Desk 04 here, the watch is taken over.”' }, tag: 'answer', next: 'b1', final: 'rester', note: { fr: 'Vous avez prononcé la formule de clôture et accepté la relève.', en: 'You said the closing formula and accepted the handover.' } },
          { label: { fr: '« Ici le poste 04. La nuit est terminée. Je raccroche. »', en: '“Desk 04 here. The night is over. I am hanging up.”' }, tag: 'hangup', next: 'b2', final: 'partir', note: { fr: 'Vous avez raccroché sans prendre la relève.', en: 'You hung up without taking over.' } },
        ],
      },
      {
        id: 'b1',
        lines: [
          { who: 'voix', text: { fr: 'Relève enregistrée. Fiche seize remplie. Vous pouvez poser la paume sur la cire.', en: 'Watch recorded. Jack sixteen filled. You may rest your palm on the wax.' } },
          { who: 'voix', text: { fr: 'Le standard ne vous garde pas. Il vous passe la ligne. Tenez jusqu’à six heures et le centre pourra fermer sans laisser une seule sonnerie derrière lui.', en: 'The switchboard does not keep you. It hands you the line. Hold until six and the centre can close without leaving a single ring behind.' } },
          { who: 'voix', text: { fr: 'Quand la dernière fiche sera retirée, vous entendrez une voix d’enfant dire merci. Ce sera la vôtre, plus tard, ou celle de quelqu’un qui prendra le poste après vous.', en: 'When the last jack is pulled, you will hear a child’s voice say thank you. It will be yours, later, or that of someone who takes the desk after you.' } },
          { who: 'systeme', text: { fr: 'Relève acceptée — opérateur : Léo Vasseur — 06 h 00.', en: 'Watch accepted — operator: Léo Vasseur — 06:00.' } },
        ],
      },
      {
        id: 'b2',
        lines: [
          { who: 'voix', text: { fr: 'Vous raccrochez. Le combiné se pose. La ligne 0 reste allumée derrière vous.', en: 'You hang up. The handset goes down. Line 0 stays lit behind you.' } },
          { who: 'voix', text: { fr: 'À six heures, le technicien coupera tout. Une seule sonnerie continuera dans le bâtiment vide, et personne ne saura plus qu’elle attend.', en: 'At six, the technician will cut everything. One ring will keep going in the empty building, and nobody will know anymore that it is waiting.' } },
          { who: 'systeme', text: { fr: 'Appel terminé — poste 04, 06 h 00.', en: 'Call ended — desk 04, 06:00.' } },
        ],
      },
    ],
  },
];

export const NIGHT8_CINEMATICS: Record<string, CinematicDef> = {
  n8_intro: {
    id: 'n8_intro',
    night: 8,
    title: '19 NOVEMBRE 2026 — 21 H 52',
    subtitle: 'Centre 911 de Bellgrave — dernière feuille de service',
    scenes: [
      { art: 'art/v3-menu.jpg', fx: 'rain', text: '19 novembre 2026, 21 h 52. Le centre 911 de Bellgrave n’a plus que six heures à vivre. Sur la porte de verre, un avis de fermeture : « Transfert des lignes le 20 novembre à 06 h 00 ». Les néons du hall clignotent un par un, comme si le bâtiment comptait ses dernières minutes.' },
      { art: 'art/kessler.jpg', fx: 'flicker', text: 'Dans le bureau du superviseur, la chaise de Kessler est vide. Sur le buvard, une feuille de service pour la nuit 8 : deux noms, le vôtre et celui d’Ilya Voss, barré en septembre.' },
      { art: 'art/v3-switchboard.jpg', fx: 'flicker', sfx: 'dial', text: 'Vous prenez le poste 04. Le téléphone noir n’est relié à aucun câble. À 22 h 04, il sonne. La ligne 0 s’allume, puis le standard de 1974, au sous-sol.' },
      { tone: 'mono', sfx: 'static', text: 'Une voix très ancienne, polie, dit : « Huit appels. Six morceaux de la nuit. À la dernière sonnerie, il faudra dire si vous prenez la relève. »' },
      { text: 'Vous ouvrez le carnet à une page blanche. Le standard attend. Le centre entier retient son souffle.' },
    ],
  },
  n8_outro: {
    id: 'n8_outro',
    night: 8,
    title: 'LA DERNIÈRE RELÈVE',
    subtitle: 'Salle des opérateurs — 06 h 00',
    scenes: [
      { art: 'art/dawn.jpg', fx: 'rain', text: '06 h 00. La pluie s’arrête sur Bellgrave. Le technicien de SUTURE entre dans le hall, sa caisse à outils à la main. Il trouve la salle des opérateurs éclairée et le standard de 1974 ouvert.' },
      { art: 'art/v3-handset.jpg', fx: 'static', sfx: 'click', text: 'Sur la console du poste 04, le téléphone noir repose, décroché. La ligne 0 est éteinte pour la première fois depuis quinze ans. Dans le carnet, une phrase à l’encre fraîche : « Ici le poste 04, la relève est prise. »' },
      { tone: 'mono', text: 'Le standard a attendu quelqu’un qui tienne jusqu’au matin et prononce la formule. Pas une victime. Un opérateur. Quelqu’un qui sache transmettre la ligne au lieu de la laisser sonner dans le vide.' },
      { art: 'art/switchboard.jpg', fx: 'flicker', text: 'Sur la cire des fiches, l’empreinte d’une paume est creusée à côté de celle de 1974. La dix-septième fiche porte désormais un nom : Léo Vasseur, nuit 8, 06 h 00.' },
      { text: 'Le technicien coupe les lignes une à une. À la dernière, il hésite : le fil de la ligne 0 est tiède. Il le débranche. Le bâtiment ne sonne plus. Nulle part.' },
      { tone: 'dark', text: 'Dehors, Inès attend devant la porte de verre. Sur le parking, une silhouette maigre descend l’escalier de service sans se retourner. Le centre 911 de Bellgrave ferme ses portes. La ligne, elle, a enfin trouvé quelqu’un pour la tenir.' },
    ],
  },
};

export const NIGHT8_CALL_COUNT = NIGHT8_CALLS.length;
export const NIGHT8_TESTED_COUNT = NIGHT8_CALL_COUNT;
export const NIGHT8_CLUE_COUNT = Object.keys(NIGHT8_CLUES).length;
export const NIGHT8_CINE_COUNT = Object.keys(NIGHT8_CINEMATICS).length;

export function night8Call(id: string): Night8Call | undefined {
  return NIGHT8_CALLS.find((c) => c.id === id);
}

export function night8Node(call: Night8Call, nodeId: string | null): Night8Node | undefined {
  return call.nodes.find((n) => n.id === nodeId);
}

export function night8FirstCallWithClue(clueId: string): Night8Call | undefined {
  return NIGHT8_CALLS.find((c) => c.clues.includes(clueId));
}

export function night8HasAllClues(): boolean {
  return Object.keys(NIGHT8_CLUES).every((id) => NIGHT8_CALLS.some((c) => c.clues.includes(id)));
}
