import type { CallDef } from '../../core/types';

/**
 * v5.1 — CINQ APPELS OPTIONNELS, un par nuit (2 à 6).
 * Courts, étranges, facultatifs : ils n'entrent pas dans le parcours principal
 * et ne bloquent jamais la nuit. Chacun ajoute un indice au carnet et un
 * fragment de lore ; un choix attentif pose un drapeau utile à la 8e fin.
 */
export const OPTIONAL_CALLS: CallDef[] = [
  // ── Nuit 2 — la machine à café appelle le 911 ─────────────────────────────
  {
    id: 'n2_opt_machine',
    night: 2,
    from: 'Ligne 2 — salle de repos',
    number: '— — —',
    label: 'Appel 911 — la machine à café',
    tone: 'odd',
    start: 'a',
    ambient: true,
    optional: true,
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: 'Allô ? Ici la machine à café du premier étage. Je crois que j’ai composé le 911 sans le faire exprès.' },
          { who: 'appelant', text: 'Il est 03 h 12 et je verse un café que personne n’a demandé. Toujours à la même heure. La tasse ne se remplit jamais complètement.' },
          { who: 'narrateur', text: 'Dans le combiné, un filet de vapeur chuinte. Sur la console, l’horloge du standard indique 03:12, alors que la vôtre indique 02:58.', fx: 'static' },
        ],
        choices: [
          {
            label: '« Je vous écoute. Qui a mis la tasse sous la buse ? »',
            next: 'b',
            tag: 'calme',
            effect: { flags: { opt_n2_ecoute: true } },
          },
          { label: '« Une machine ne compose pas le 911. »', next: 'b2', tag: 'ferme' },
          { label: 'Raccrocher doucement.', next: 'b3', tag: 'ignorer' },
        ],
        timeout: 20,
        timeoutNext: 'b2',
      },
      {
        id: 'b',
        lines: [
          { who: 'appelant', text: 'C’est elle qui vient. Elle a les mains froides, elle dit toujours « une pause, s’il vous plaît ». Elle pose la tasse et elle regarde le couloir.' },
          { who: 'appelant', text: 'Ce matin, elle a laissé ses initiales dans la mousse. N. V. Le café est resté chaud jusqu’à l’aube.' },
          { who: 'vous', text: 'Nora Vasseur.' },
          { who: 'appelant', text: 'Je ne connais pas les noms. Je chauffe seulement l’eau. Mais je me souviens de ses mains.' },
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'appelant', text: 'Je sais. C’est pour ça que je vous appelle. Vous êtes la seule ligne qui décroche à cette heure-ci.' },
          { who: 'appelant', text: 'Le café est prêt. Personne ne vient le chercher. Si vous passez, il y a des initiales dans la mousse.' },
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          { who: 'narrateur', text: 'Vous reposez le combiné. La sonnerie reprend aussitôt, plus douce, comme une bouilloire qui monte.' },
          { who: 'appelant', text: 'Pardon. J’ai oublié de raccrocher. Il y a des initiales dans la mousse de la tasse. N. V. Vous devriez aller voir.' },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: 'Bonne nuit, opérateur. Je laisse le café allumé. Elle n’aime pas le noir.' },
          { who: 'narrateur', text: 'La ligne se coupe. Une odeur de café brûlé reste dans le combiné.' },
        ],
        effect: { clue: 'opt_cafe_minuit', stress: 1 },
        end: true,
      },
    ],
  },

  // ── Nuit 3 — un enfant compte les flocons ────────────────────────────────
  {
    id: 'n3_opt_neige',
    night: 3,
    from: 'Ligne 2 — Mireval',
    number: '04 38 00 00 14',
    label: 'Appel 911 — un enfant dans la neige',
    tone: 'odd',
    start: 'a',
    ambient: true,
    optional: true,
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: 'Vous voyez la neige ? Il neige sur Bellgrave. Moi je compte les flocons. Un, deux, trois…' },
          { who: 'appelant', text: 'Elle m’a dit que tant qu’il neige, la ligne se tait. Elle est debout derrière la vitre, avec sa main posée dessus.' },
          { who: 'narrateur', text: 'Derrière sa voix, vous entendez le grésil contre une vitre. Ici, il neige aussi, très légèrement.', fx: 'static' },
        ],
        choices: [
          { label: '« Continue de compter avec moi. »', next: 'b', tag: 'doux', effect: { flags: { opt_n3_ecoute: true } } },
          { label: '« Qu’est-ce qu’elle te dit, exactement ? »', next: 'b2', tag: 'question' },
          { label: '« Ce n’est pas un numéro d’urgence. »', next: 'b3', tag: 'ferme' },
        ],
        timeout: 22,
        timeoutNext: 'b2',
      },
      {
        id: 'b',
        lines: [
          { who: 'appelant', text: 'Quatre, cinq, six… Elle dit que la neige efface les pas. Les siens, elle ne peut plus les voir.' },
          { who: 'vous', text: 'Elle a froid ?' },
          { who: 'appelant', text: 'Non. Elle dit qu’elle a arrêté d’avoir froid le 14 mars. Elle attend que quelqu’un réponde pour pouvoir s’arrêter de compter.' },
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'appelant', text: 'Elle ne parle pas. Elle pose la main sur la vitre et la buée dessine des doigts. Puis elle les efface avec sa manche.' },
          { who: 'appelant', text: 'Elle m’a chargé de compter jusqu’à quatorze. C’est le numéro de sa porte, elle dit. Après quatorze, il faut que je raccroche.' },
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          { who: 'appelant', text: 'Je sais. Mais elle m’a dit de vous appeler quand la neige tombe. Elle dit que vous travaillez encore au poste quatre.' },
          { who: 'appelant', text: 'Un, deux, trois… vous devriez regarder la fenêtre. Elle est juste derrière vous.' },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: 'Douze, treize, quatorze. J’ai fini. La vitre est toute blanche, là où elle a posé la main.' },
          { who: 'narrateur', text: 'La ligne se coupe. Le grésil continue contre les vitres, très doux, comme un doigt qui tapote.' },
        ],
        effect: { clue: 'opt_neige_comptait', stress: 2 },
        end: true,
      },
    ],
  },

  // ── Nuit 4 — l’éclair qui montre 2011 ────────────────────────────────────
  {
    id: 'n4_opt_eclair',
    night: 4,
    from: 'Ligne 2 — extérieur',
    number: '00 00 20 11',
    label: 'Appel 911 — l’éclair',
    tone: 'impossible',
    start: 'a',
    ambient: true,
    optional: true,
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: 'Ne quittez pas des yeux la fenêtre. L’orage arrive. Quand l’éclair tombera, comptez avec moi.' },
          { who: 'appelant', text: 'Un. Regardez. Le couloir n’est pas le même : les murs sont jaunes, il n’y a pas encore de caméras.' },
          { who: 'narrateur', text: 'Un éclair blanc bleuit la pièce. Pendant une fraction de seconde, les affiches ont un autre texte, daté du 14 mars 2011.', fx: 'static' },
        ],
        choices: [
          { label: '« Comptez jusqu’au prochain éclair. »', next: 'b', tag: 'calme', effect: { flags: { opt_n4_ecoute: true } } },
          { label: '« Qui êtes-vous ? »', next: 'b2', tag: 'question' },
          { label: '« C’est un orage. Rien de plus. »', next: 'b3', tag: 'ferme' },
        ],
        timeout: 20,
        timeoutNext: 'b2',
      },
      {
        id: 'b',
        lines: [
          { who: 'appelant', text: 'Deux. Vous voyez la femme au bout du couloir ? Elle tient un téléphone noir. Elle répète le même numéro : poste quatre.' },
          { who: 'vous', text: 'Elle appelle le 911 ?' },
          { who: 'appelant', text: 'Non. Elle appelle quelqu’un pour qu’il réponde. Chaque éclair la rapproche d’une pièce. Au quatorzième, elle sera derrière vous.' },
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'appelant', text: 'Je suis l’orage de 2011. On m’a débranché cette nuit-là, mais je reviens quand la pluie est assez forte.' },
          { who: 'appelant', text: 'Chaque éclair rouvre le couloir d’avant. Regardez encore : la date sur le panneau, c’est toujours le 14 mars 2011.' },
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          { who: 'appelant', text: 'Bien sûr. Un orage. Alors pourquoi la pluie tombe-t-elle à l’intérieur de la fenêtre, derrière la vitre ?' },
          { who: 'appelant', text: 'Un éclair. Le couloir jaune. La femme au téléphone noir. Elle compte les éclairs elle aussi.' },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: 'Trois… quatre… La pluie efface le couloir de 2011. Mais elle n’efface pas la femme. Bonne nuit, opérateur.' },
          { who: 'narrateur', text: 'L’orage éclate au-dessus du bâtiment. Les vitres tremblent. La ligne est déjà coupée.' },
        ],
        effect: { clue: 'opt_orage_2011', stress: 3 },
        end: true,
      },
    ],
  },

  // ── Nuit 5 — la bande qui ne finit jamais ────────────────────────────────
  {
    id: 'n5_opt_bande',
    night: 5,
    from: 'Ligne 2 — magnétophone',
    number: '11 44 08',
    label: 'Appel 911 — la bande sans fin',
    tone: 'impossible',
    start: 'a',
    ambient: true,
    optional: true,
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: 'Vous entendez ce compteur ? 14:02… 14:02… 14:02… Il refuse de passer à 14:03.' },
          { who: 'appelant', text: 'Je suis la cassette 11-44-08. À chaque tour, la même voix d’enfant demande : « Veuillez patienter ». Puis une femme dit : « Un, deux, trois… »' },
          { who: 'narrateur', text: 'La bande grésille dans le combiné. Le compteur du standard saute de 14:02 à 14:02, comme un cœur qui rate un battement.', fx: 'static' },
        ],
        choices: [
          { label: '« Laisse la bande tourner. Je reste en ligne. »', next: 'b', tag: 'calme', effect: { flags: { opt_n5_ecoute: true } } },
          { label: '« Quelle femme compte ? »', next: 'b2', tag: 'question' },
          { label: '« Je vais arrêter le magnétoscope. »', next: 'b3', tag: 'ferme' },
        ],
        timeout: 20,
        timeoutNext: 'b2',
      },
      {
        id: 'b',
        lines: [
          { who: 'appelant', text: 'Elle compte pour que l’enfant ne se taise pas. Tant qu’elle compte, la ligne reste ouverte. Tant que la ligne est ouverte, quelqu’un peut encore répondre.' },
          { who: 'appelant', text: 'Vous êtes le premier à ne pas raccrocher. Alors le compteur avance. 14:03. Vous avez entendu ? 14:03.' },
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'appelant', text: 'Une femme qui connaît les fiches par cœur. Elle branche les lignes avec deux doigts. Elle a oublié son prénom, mais pas le numéro du poste quatre.' },
          { who: 'appelant', text: 'La bande tourne depuis quinze ans. Personne n’a jamais écouté jusqu’au bout. Vous, vous êtes encore là.' },
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          { who: 'appelant', text: 'Vous pouvez essayer. Le magnétoscope n’est branché sur rien. Et pourtant il tourne. Et pourtant je vous parle.' },
          { who: 'appelant', text: 'Écoutez encore un tour. 14:02… « Veuillez patienter »… « Un, deux, trois… » Vous ne pouvez pas ne pas avoir entendu.' },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: 'Le compteur avance d’une seconde quand quelqu’un écoute. Ne raccrochez pas trop vite, la prochaine fois.' },
          { who: 'narrateur', text: 'Clac. La bande s’arrête. Dans le silence, le compteur du standard affiche 14:03.' },
        ],
        effect: { clue: 'opt_bande_zero', stress: 2 },
        end: true,
      },
    ],
  },

  // ── Nuit 6 — la dernière sonnerie ────────────────────────────────────────
  {
    id: 'n6_opt_sonnerie',
    night: 6,
    from: 'Ligne 2 — poste 04',
    number: '04',
    label: 'Appel 911 — la dernière sonnerie',
    tone: 'impossible',
    start: 'a',
    ambient: true,
    optional: true,
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: 'Ne dites rien tout de suite. Laissez-moi seulement entendre la salle. Les néons. La chaise. Votre respiration.' },
          { who: 'appelant', text: 'Dans quelques minutes, la ligne 0 va sonner pour la dernière fois. Après, il n’y aura plus d’appels. Ni pour vous, ni pour elle.' },
          { who: 'narrateur', text: 'La voix est calme, presque douce. Derrière elle, vous reconnaissez le léger décalage d’une bande qui tourne à vide.', fx: 'static' },
        ],
        choices: [
          { label: '« Je reste en ligne jusqu’à la dernière sonnerie. »', next: 'b', tag: 'doux', effect: { flags: { opt_n6_ecoute: true } } },
          { label: '« C’est elle qui vous envoie ? »', next: 'b2', tag: 'question' },
          { label: '« Je raccroche. Je ne veux pas savoir. »', next: 'b3', tag: 'ignorer' },
        ],
        timeout: 22,
        timeoutNext: 'b2',
      },
      {
        id: 'b',
        lines: [
          { who: 'appelant', text: 'Alors écoutez bien. Une sonnerie. Deux. À la troisième, dites simplement : « Ici le poste quatre. » Pas les mots de la machine. Les vôtres.' },
          { who: 'vous', text: 'Et ensuite ?' },
          { who: 'appelant', text: 'Ensuite, vous pourrez raccrocher. C’est tout ce que demandent les lignes qu’on a laissées sonner trop longtemps.' },
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'appelant', text: 'Non. Elle ne demande rien. Elle vérifie seulement que quelqu’un répond encore. Moi, je suis ce qui reste quand plus personne ne décroche.' },
          { who: 'appelant', text: 'La dernière sonnerie approche. Vous l’entendrez. Tout le monde l’entend, au poste quatre.' },
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          { who: 'appelant', text: 'Vous pouvez raccrocher. La sonnerie continuera sans vous. C’est bien ça, le pire : elle continue toujours.' },
          { who: 'narrateur', text: 'Vous reposez le combiné. Il sonne encore une fois, tout seul, puis se tait. Vous savez que ce n’était pas la dernière.' },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: 'Une dernière chose. Quand la ligne 0 sonnera, ne cherchez pas les mots de la machine. Cherchez ceux d’un homme qui a répondu.' },
          { who: 'narrateur', text: 'La communication se termine. Sur la console, une seule ligne reste allumée : la ligne 0.' },
        ],
        effect: { clue: 'opt_derniere_sonnerie', stress: 2 },
        end: true,
      },
    ],
  },
];
