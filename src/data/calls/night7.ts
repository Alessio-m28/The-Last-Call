import type { CallDef } from '../../core/types';

/**
 * v5.2 — LA NUIT BLANCHE : six appels inédits (nuit 7).
 * Chaque appel explore une pièce ou un moment de la nuit blanche.
 * Nouveauté v5.2 : certaines options exigent un rang du « standard »
 * (`standardRank`, jauge `n7_standard` gagnée par les choix et les lieux).
 * Les quatre indices inédits sont délivrés sur le chemin obligatoire.
 */
export const NIGHT7_CALLS: CallDef[] = [
  {
    id: 'n7_c01',
    night: 7,
    from: 'Standard 1974',
    number: '00 00',
    label: 'Le standard se réveille',
    tone: 'odd',
    start: 'start',
    nodes: [
      {
        id: 'start',
        effect: { flags: { n7_c01_started: true }, standard: 1 },
        lines: [
          { who: 'narrateur', text: 'La neige tombe derrière les vitres sans un bruit. Le centre 911 n’est plus qu’un bloc de silence blanc. Puis, dans le poste 04, quelque chose s’allume : pas l’écran. Le combiné.' },
          { who: 'narrateur', text: 'Le cadran affiche 02:14. En dessous du numéro, une petite plaque de bakélite que vous n’aviez jamais remarquée : « STANDARD — LIGNE 00 ».', fx: 'static' },
          { who: 'voix', text: '… Ici le standard. Vous m’entendez ? Répondez. Répondez seulement si vous êtes vivant.', fx: 'static' },
          { who: 'narrateur', text: 'La voix est celle d’un vieil appareil qui n’aurait pas servi depuis cinquante ans. Derrière elle, on entend des fiches que l’on branche une à une.' },
        ],
        choices: [
          {
            label: 'Décrocher le crochet du standard et dire : « Ici le poste 04. »',
            next: 'suite',
            tag: 'calme',
            effect: { flags: { n7_hook: true }, standard: 1, note: 'Le standard m’a appelé à 02:14. J’ai répondu.' },
          },
          {
            label: 'Écouter sans répondre, la main sur le combiné.',
            next: 'suite',
            tag: 'question',
            effect: { flags: { n7_listen: true }, standard: 1 },
          },
        ],
      },
      {
        id: 'suite',
        lines: [
          { who: 'voix', text: 'Bon. Vous êtes là. Les autres nuits, vous raccrochiez toujours avant la fin. Cette nuit, personne ne vous demandera de raccrocher.' },
          { who: 'voix', text: 'Le standard s’est rallumé tout seul quand la ligne 0 s’est tue. Six appels vous attendent. Après, vous pourrez choisir : l’éteindre, ou le rallumer pour de bon.' },
          { who: 'narrateur', text: 'Un déclic. La ligne se vide. Sur le bureau, la neige qui s’était glissée sous la porte dessine déjà une flèche vers le couloir.' },
          { who: 'narrateur', text: 'Sur votre montre, l’heure ne bouge plus. Dehors, Bellgrave est blanc jusqu’aux toits.' },
        ],
        next: 'fin',
      },
      {
        id: 'fin',
        end: true,
        effect: { flags: { n7_c01_done: true } },
        lines: [{ who: 'narrateur', text: 'Le standard attend. Vous avez six appels pour décider ce que cette nuit laissera allumé.' }],
      },
    ],
  },
  {
    id: 'n7_c02',
    night: 7,
    from: 'Cage d’escalier',
    number: '04 11',
    label: 'L’enfant qui compte',
    tone: 'odd',
    start: 'start',
    nodes: [
      {
        id: 'start',
        effect: { clue: 'n7_comptine', flags: { n7_c02_started: true }, standard: 1 },
        lines: [
          { who: 'appelant', text: 'Un… deux… trois…' },
          { who: 'narrateur', text: 'La voix est toute petite. Elle compte posément, comme on compte les marches. Derrière elle, le béton renvoie chaque chiffre avec une demi-seconde de retard.', fx: 'whisper' },
          { who: 'appelant', text: 'Quatre… cinq… six… Tu viens de descendre l’escalier. Moi, je monte. On va se croiser à sept.' },
          { who: 'narrateur', text: 'Vous n’avez pas bougé du bureau. Pourtant, sous la fenêtre, une neige intérieure tombe en travers du couloir et forme des empreintes de la taille d’un enfant.' },
        ],
        choices: [
          {
            label: 'Compter avec lui : « Sept. Huit. Neuf. »',
            next: 'suite',
            tag: 'doux',
            effect: { flags: { n7_compte_avec: true }, standard: 1, stress: -2 },
          },
          {
            label: 'Casser le compte : « Arrête. Il n’y a personne dans la cage. »',
            next: 'suite',
            tag: 'ferme',
            effect: { flags: { n7_compte_brise: true }, stress: 6 },
          },
        ],
      },
      {
        id: 'suite',
        lines: [
          { who: 'appelant', text: 'Dix… onze… douze… Treize. C’est treize marches jusqu’au palier du standard. Avant, il y en avait douze. La nuit blanche en a ajouté une.' },
          { who: 'appelant', text: 'Tu peux monter. La porte de la cage n’est plus verrouillée. Mais si tu montes, ne regarde pas derrière toi : derrière, c’est moi qui compte.' },
          { who: 'narrateur', text: 'La communication coupe au moment où un pied nu touche le béton, tout près du combiné.' },
        ],
        next: 'fin',
      },
      {
        id: 'fin',
        end: true,
        effect: { flags: { n7_c02_done: true } },
        lines: [
          { who: 'narrateur', text: 'Dans le carnet, votre main a noté une comptine que vous ne connaissiez pas : « Treize marches, minuit blanc, le standard compte en montant. »' },
        ],
      },
    ],
  },
  {
    id: 'n7_c03',
    night: 7,
    from: 'Mme Arnaud — standardiste',
    number: '02',
    label: 'La standardiste de 1974',
    tone: 'normal',
    start: 'start',
    nodes: [
      {
        id: 'start',
        effect: { clue: 'n7_registre_standard', flags: { n7_c03_started: true }, standard: 1 },
        lines: [
          { who: 'appelant', text: 'Centre 911 de Bellgrave, poste 02, j’écoute. Ici Mme Arnaud. Je tiens le standard depuis 1974.' },
          { who: 'narrateur', text: 'Sa voix sent le tabac froid et la craie. On entend derrière elle un téléphone à cadran et une horloge qui sonne deux coups.' },
          { who: 'appelant', text: 'On nous a dit de ne jamais brancher la ligne 00 après minuit. Le standard n’est pas fait pour les vivants : il est fait pour ceux qui n’ont pas eu de réponse.' },
          { who: 'appelant', text: 'Cette nuit, quelqu’un a rallumé la fiche. Ce n’est pas nous. Ce n’est pas vous non plus, pas encore.' },
        ],
        choices: [
          {
            label: 'Noter les numéros qu’elle dicte : 04, 11, 13, 00.',
            next: 'suite',
            tag: 'calme',
            effect: { flags: { n7_numeros_noted: true }, standard: 1 },
          },
          {
            label: 'Lui demander qui a rallumé le standard.',
            next: 'suite',
            tag: 'question',
            effect: { flags: { n7_qui_rallume: true }, standard: 1 },
          },
        ],
      },
      {
        id: 'suite',
        lines: [
          { who: 'appelant', text: 'Le 04, c’est vous. Le 11, c’est l’enfant de la cage. Le 13, c’est le toit. Et le 00… le 00, c’est le standard lui-même.' },
          { who: 'appelant', text: 'Quand j’ai pris ma retraite, ils ont débranché ma fiche sans me demander. Je n’ai jamais cessé de répondre. Vous comprenez ? Une standardiste ne raccroche pas.' },
          { who: 'appelant', text: 'Vous, vous pouvez encore choisir. Montez jusqu’au toit. Regardez la neige. Si le câble tient, rallumez. Sinon, laissez la nuit blanche se finir.' },
          { who: 'narrateur', text: 'Un choc métallique : une fiche qu’on enfonce dans son logement. Puis la tonalité revient.' },
        ],
        next: 'fin',
      },
      {
        id: 'fin',
        end: true,
        effect: { flags: { n7_c03_done: true } },
        lines: [
          { who: 'narrateur', text: 'Le registre du standard s’est ouvert dans votre tête : 04, 11, 13, 00. Quatre fiches. Vous saurez les reconnaître.' },
        ],
      },
    ],
  },
  {
    id: 'n7_c04',
    night: 7,
    from: 'Ligne sortante',
    number: '9',
    label: 'L’appel sortant',
    tone: 'impossible',
    start: 'start',
    nodes: [
      {
        id: 'start',
        effect: { clue: 'n7_ligne_sortante', flags: { n7_c04_started: true }, standard: 1 },
        lines: [
          { who: 'narrateur', text: 'Le téléphone du poste 04 sonne une fois, puis se tait. Le cadran indique 9, comme si vous aviez vous-même composé le chiffre. Une tonalité monte dans le combiné.', fx: 'static' },
          { who: 'systeme', text: 'LIGNE SORTANTE — AUTORISÉE. UNE SEULE COMMUNICATION.', artefact: true },
          { who: 'narrateur', text: 'Vous n’avez jamais eu de ligne sortante sur ce poste. Dans votre poche, votre téléphone personnel est froid. L’écran affiche : « Appel entrant — 04 ». C’est vous qui appelez. C’est vous qui répondez.' },
          { who: 'voix', text: 'Vous pouvez raccrocher. Vous pouvez aussi aller au bout. Les appels sortants, ici, ne servent qu’à une chose : dire ce qu’on n’a jamais dit.' },
        ],
        choices: [
          {
            label: 'Composer votre propre numéro et attendre.',
            next: 'suite',
            tag: 'question',
            effect: { flags: { n7_self_call: true }, standard: 1, stress: 7 },
          },
          {
            label: 'Raccrocher avant la première sonnerie.',
            next: 'suite',
            tag: 'ignorer',
            effect: { flags: { n7_outgoing_refused: true }, stress: 3 },
          },
          {
            label: 'Basculer l’appel vers le toit : la fiche 13 est libre.',
            next: 'suite',
            tag: 'calme',
            requires: { flag: 'n7_numeros_noted' },
            standardRank: 2,
            effect: { flags: { n7_transfer_toit: true }, standard: 1 },
          },
        ],
      },
      {
        id: 'suite',
        lines: [
          { who: 'narrateur', text: 'Au bout du fil, quelque part dans le bâtiment, une sonnerie répond. Deux coups brefs, un long. Vous savez, sans savoir comment, que c’est le signal du standard.' },
          { who: 'voix', text: 'Le dernier appel de la nuit blanche ne se prend pas ici. Il se prend là où le câble touche le ciel.' },
          { who: 'narrateur', text: 'La ligne se coupe d’elle-même. Sur le cadran, le 9 s’efface et laisse la place à un mot : « TOIT ».' },
        ],
        next: 'fin',
      },
      {
        id: 'fin',
        end: true,
        effect: { flags: { n7_c04_done: true } },
        lines: [
          { who: 'narrateur', text: 'Vous avez utilisé la seule ligne sortante autorisée. Le standard a enregistré votre voix, même si vous n’avez rien dit d’autre que votre nom.' },
        ],
      },
    ],
  },
  {
    id: 'n7_c05',
    night: 7,
    from: 'Nora Vasseur',
    number: '04',
    label: 'Minuit blanc',
    tone: 'normal',
    start: 'start',
    nodes: [
      {
        id: 'start',
        effect: { clue: 'n7_voix_nora', flags: { n7_c05_started: true }, standard: 1 },
        lines: [
          { who: 'appelant', text: 'Léo ? C’est maman. Ne dis rien tout de suite. Laisse-moi juste vérifier que tu es bien au poste quatre.' },
          { who: 'narrateur', text: 'La voix est celle de la photo du couloir. Celle du téléphone noir, il y a quinze ans. Elle est calme. Dehors, la neige s’est arrêtée une seconde, comme si elle écoutait aussi.', fx: 'whisper' },
          { who: 'appelant', text: 'Cette nuit n’est pas une nuit comme les autres. Le standard est ouvert. Toutes les lignes se souviennent en même temps. Ça fait beaucoup de voix pour un seul bâtiment.' },
          { who: 'appelant', text: 'On ne m’a jamais rappelée, tu sais. Pas parce que je n’avais rien à dire. Parce que personne n’a décroché assez longtemps.' },
        ],
        choices: [
          {
            label: 'Lui dire : « Je suis là, maman. Je suis au poste 04. »',
            next: 'suite',
            tag: 'doux',
            effect: { flags: { n7_nora_parle: true }, standard: 1, stress: -4 },
          },
          {
            label: 'Lui demander de compter avec vous jusqu’à treize.',
            next: 'suite',
            tag: 'calme',
            requires: { flag: 'n7_compte_avec' },
            effect: { flags: { n7_nora_compte: true }, standard: 1, stress: -2 },
          },
          {
            label: 'Lui demander si elle a allumé le standard.',
            next: 'suite',
            tag: 'question',
            effect: { flags: { n7_nora_question: true }, standard: 1 },
          },
        ],
      },
      {
        id: 'suite',
        lines: [
          { who: 'appelant', text: 'Le standard ne s’allume pas avec du courant. Il s’allume avec quelqu’un qui reste. Quand tu auras fini tes six appels, monte sur le toit. Tu verras la fiche qui dépasse sous la neige.' },
          { who: 'appelant', text: 'Si tu la rebranches, le centre se réveillera pour de bon. Pas pour te garder. Pour répondre. Tu entends la différence ?' },
          { who: 'appelant', text: 'Je t’ai laissé une clé dans le bureau. Elle n’ouvre aucune porte. Elle sert à rallumer les lignes. Ne la perds pas.' },
          { who: 'narrateur', text: 'La ligne reste ouverte quelques secondes après qu’elle a raccroché. Vous entendez la neige tomber contre le combiné.' },
        ],
        next: 'fin',
      },
      {
        id: 'fin',
        end: true,
        effect: { flags: { n7_c05_done: true } },
        lines: [
          { who: 'narrateur', text: 'Vous ne saurez jamais si c’était elle. Mais dans votre poche, quelque chose de froid a la forme d’une clé de standard.' },
        ],
      },
    ],
  },
  {
    id: 'n7_c06',
    night: 7,
    from: 'Le standard',
    number: 'STANDARD',
    label: 'Le dernier standard',
    tone: 'odd',
    start: 'start',
    nodes: [
      {
        id: 'start',
        effect: { flags: { n7_c06_started: true }, standard: 1 },
        lines: [
          { who: 'voix', text: 'Six appels. Vous êtes allé au bout. Le standard est prêt à écouter votre décision.' },
          { who: 'narrateur', text: 'Toutes les lignes du poste 04 s’allument en même temps. Pas les écrans : les petites lampes à côté des fiches, celles qu’on ne voit jamais parce qu’elles ne devraient plus fonctionner.', fx: 'static' },
          { who: 'voix', text: 'Vous pouvez éteindre la fiche et laisser la nuit blanche se refermer. Vous pouvez aussi rebrancher la ligne 00 et rendre la parole à ceux qui attendent. Le choix vous appartient. Le standard, lui, obéira.' },
          { who: 'narrateur', text: 'Devant vous, le capot de bakélite s’ouvre sur six fiches alignées. Au-dessus de chacune, un nom que vous ne connaissez pas encore. Au-dessus de la dernière, le vôtre : « Léo Vasseur — poste 04 ».' },
        ],
        choices: [
          {
            label: 'Tourner la clé du standard et rallumer toutes les lignes.',
            next: 'allume',
            tag: 'calme',
            effect: { flags: { n7_all_lines: true }, standard: 1 },
          },
          {
            label: 'Poser la clé. Laisser la nuit blanche s’éteindre.',
            next: 'eteint',
            tag: 'ignorer',
            effect: { flags: { n7_extinguished: true } },
          },
          {
            label: 'Tourner la clé, puis rappeler le toit pour donner le signal.',
            next: 'allume',
            tag: 'ferme',
            requires: { flag: 'n7_nora_parle' },
            standardRank: 3,
            effect: { flags: { n7_all_lines: true, n7_roof_signal: true }, standard: 1 },
          },
        ],
      },
      {
        id: 'allume',
        lines: [
          { who: 'narrateur', text: 'La clé tourne dans son logement avec un bruit doux, presque chaud. Une à une, les six lampes s’allument. Le standard respire.' },
          { who: 'voix', text: 'Ligne 00 rétablie. Ligne 02 : Mme Arnaud. Ligne 04 : Léo Vasseur. Ligne 11 : l’enfant de la cage. Ligne 13 : le toit. La nuit blanche tient debout.' },
          { who: 'narrateur', text: 'Tout en bas, dans la salle des opérateurs, vous entendez le carillon d’un téléphone qui sonne pour la première fois depuis quinze ans. Puis un deuxième. Puis tous les autres.' },
        ],
        next: 'fin',
      },
      {
        id: 'eteint',
        lines: [
          { who: 'narrateur', text: 'Vous refermez le capot. Les lampes s’éteignent une par une, sans résistance. La neige reprend sa chute derrière les vitres.' },
          { who: 'voix', text: 'C’est votre droit. Le standard gardera votre nom dans le registre. Quand vous serez prêt, quelqu’un rallumera pour vous.' },
          { who: 'narrateur', text: 'Le silence revient. Pourtant, dans le couloir, la porte de la cage d’escalier reste entrouverte. Le toit attend toujours.' },
        ],
        next: 'fin',
      },
      {
        id: 'fin',
        end: true,
        effect: { flags: { n7_c06_done: true, n7_ready: true } },
        lines: [
          { who: 'narrateur', text: 'Les six appels sont terminés. Il reste une chose à faire : monter sur le toit. Là-haut, la fiche du standard dépasse de la neige. C’est là que la nuit blanche se décide.' },
        ],
      },
    ],
  },
];
