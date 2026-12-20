import type { CallDef } from '../../core/types';

/**
 * v5.4 — LES APPELS MANQUÉS.
 *
 * Six appels optionnels, un par nuit (1 à 6), que le joueur n'a pas décrochés
 * pendant la nuit. Ils se retrouvent a posteriori dans le Dossier, une fois la
 * nuit correspondante terminée. Chacun ajoute un indice utilisable dans les
 * déductions et un morceau d'histoire qui éclaire les événements passés, sans
 * modifier la fin ni le parcours principal.
 */
export const MISSED_CALL_IDS = ['mf_n1_ferrand', 'mf_n2_milo', 'mf_n3_delcourt', 'mf_n4_technicien', 'mf_n5_ilya', 'mf_n6_nora'] as const;

export const MISSED_CALLS: CallDef[] = [
  // ── Nuit 1 — Hélène Ferrand rappelle le centre ───────────────────────────
  {
    id: 'mf_n1_ferrand',
    night: 1,
    from: 'Hélène Ferrand',
    number: '04 78 22 19 11',
    label: 'Appel manqué — la voisine des Tilleuls',
    tone: 'odd',
    start: 'a',
    optional: true,
    missed: true,
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: 'Bonjour. C’est Hélène Ferrand, j’habite encore aux Tilleuls. J’ai appelé tout à l’heure, personne n’a décroché.' },
          { who: 'appelant', text: 'Je voulais seulement dire au nouvel opérateur de ne pas rester seul devant la ligne 0. Le petit Vasseur est jeune. Il croit que le poste est vide.' },
          { who: 'narrateur', text: 'La communication grésille. Derrière sa voix, on entend un radiateur qui compte lentement.' },
        ],
        choices: [
          { label: 'Rappeler le numéro et écouter jusqu’au bout.', next: 'b', tag: 'doux', effect: { flags: { missed_n1_ecoute: true } } },
          { label: 'Vérifier si un message a été laissé sur le répondeur.', next: 'b2', tag: 'question' },
        ],
        timeout: 26,
        timeoutNext: 'b',
      },
      {
        id: 'b',
        lines: [
          { who: 'appelant', text: 'Vous avez rappelé ? Bien. Je ne dirai pas deux fois ce que j’ai vu cette nuit-là.' },
          { who: 'appelant', text: 'Le 14 mars, la porte de la cuisine n’était pas verrouillée. Quelqu’un est monté par l’escalier de service avant que le feu prenne.' },
          { who: 'appelant', text: 'SUTURE m’a payé pour garder le petit. J’ai signé. Je n’ai jamais dépensé l’argent. Il est là, dans le tiroir, avec la décharge.' },
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'appelant', text: 'Il y a dix-sept secondes de silence sur votre répondeur. Puis une voix d’enfant qui demande si quelqu’un répond encore.' },
          { who: 'appelant', text: 'Ce n’est pas le petit qui a rappelé. C’est la maison. Elle apprend les numéros par cœur.' },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: 'Si vous retrouvez cette nuit-là, dites-lui que je n’ai pas oublié le petit garçon dans l’escalier. Dites-lui que je suis désolée.' },
          { who: 'narrateur', text: 'Elle raccroche. Le ventilateur du standard tourne une seconde de trop, comme s’il attendait une autre voix.' },
        ],
        effect: { clue: 'mf_ferrand_appel', stress: 1 },
        end: true,
      },
    ],
  },

  // ── Nuit 2 — Milo rappelle depuis les Tilleuls ───────────────────────────
  {
    id: 'mf_n2_milo',
    night: 2,
    from: 'Milo Dufresne',
    number: '04 78 00 00 08',
    label: 'Appel manqué — un garçon de huit ans',
    tone: 'odd',
    start: 'a',
    optional: true,
    missed: true,
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: 'C’est Milo. J’ai appelé le 911, mais ça a coupé avant que vous répondiez.' },
          { who: 'appelant', text: 'Le monsieur du radiateur compte encore. Cette fois il est allé jusqu’à treize, puis il s’est arrêté.' },
          { who: 'narrateur', text: 'On entend un enfant souffler et un meuble qu’on traîne contre une porte.' },
        ],
        choices: [
          { label: '« Reste en ligne avec moi, Milo. Où est ta mère ? »', next: 'b', tag: 'doux', effect: { flags: { missed_n2_ecoute: true } } },
          { label: '« Qui t’a dit d’appeler ce numéro ? »', next: 'b2', tag: 'question' },
        ],
        timeout: 24,
        timeoutNext: 'b',
      },
      {
        id: 'b',
        lines: [
          { who: 'appelant', text: 'Maman est chez la voisine. Elle a dit de ne pas ouvrir. Moi je n’ai pas ouvert.' },
          { who: 'appelant', text: 'Mais la voix derrière le mur a dit « quatorze » et puis « tu peux raccrocher ». Elle a la voix d’un garçon plus grand. Ou d’un monsieur qui essaie de se souvenir.' },
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'appelant', text: 'Personne. C’est le téléphone qui a sonné tout seul. Quand je décroche, il y a quelqu’un qui compte dans le mur.' },
          { who: 'appelant', text: 'Ma mère dit que l’ancien locataire était opérateur de nuit. Elle ne veut pas que je répète son nom.' },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: 'Je vais raccrocher maintenant. Si ça recompte, je ne répondrai plus.' },
          { who: 'narrateur', text: 'La ligne se coupe. Une seconde plus tard, le radiateur reprend : « un, deux, trois… »' },
        ],
        effect: { clue: 'mf_milo_coupe', stress: 1 },
        end: true,
      },
    ],
  },

  // ── Nuit 3 — Suzanne Delcourt à 23 h 41 ──────────────────────────────────
  {
    id: 'mf_n3_delcourt',
    night: 3,
    from: 'Suzanne Delcourt',
    number: '04 78 41 23 41',
    label: 'Appel manqué — l’ancienne standardiste',
    tone: 'odd',
    start: 'a',
    optional: true,
    missed: true,
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: 'Ici Suzanne Delcourt. Vous n’avez pas décroché à 23 h 41. Ce n’est pas grave. Je connais l’heure.' },
          { who: 'appelant', text: 'Je voulais vous parler de la bande. Celle que votre prédécesseur rembobinait chaque nuit sans jamais l’écouter jusqu’au bout.' },
        ],
        choices: [
          { label: '« Parlez-moi de cette bande, madame Delcourt. »', next: 'b', tag: 'calme', effect: { flags: { missed_n3_ecoute: true } } },
          { label: '« Pourquoi appelez-vous le centre à cette heure ? »', next: 'b2', tag: 'question' },
        ],
        timeout: 24,
        timeoutNext: 'b',
      },
      {
        id: 'b',
        lines: [
          { who: 'appelant', text: 'En 2011, j’ai entendu un enfant compter sur ma ligne. Quatorze minutes. Puis la machine a répondu « veuillez patienter ».' },
          { who: 'appelant', text: 'La bande a gardé la voix. Mais elle a aussi gardé la mienne, quand j’ai dit « décrochez ». Personne ne l’a jamais écoutée.' },
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'appelant', text: 'Parce que c’est l’heure exacte où le standard s’est tut. Je veux savoir s’il s’est tu pour toujours.' },
          { who: 'appelant', text: 'Vous êtes le premier à me rappeler. Les autres écoutent et raccrochent.' },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: 'Réécoutez la bobine 6. À la quatorzième minute, quelqu’un respire derrière la voix de l’enfant. Ce n’est pas lui.' },
          { who: 'narrateur', text: 'On entend une horloge sonner deux coups. La ligne se coupe à la seconde où la pendule s’arrête.' },
        ],
        effect: { clue: 'mf_delcourt_14', stress: 1 },
        end: true,
      },
    ],
  },

  // ── Nuit 4 — un technicien de SUTURE ─────────────────────────────────────
  {
    id: 'mf_n4_technicien',
    night: 4,
    from: 'Technicien SUTURE',
    number: 'Numéro masqué',
    label: 'Appel manqué — ligne de service',
    tone: 'odd',
    start: 'a',
    optional: true,
    missed: true,
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: 'Service technique SUTURE. On a reçu une alerte de votre poste, mais personne n’a répondu. Je laisse un compte rendu.' },
          { who: 'appelant', text: 'La session 04 a été rouverte cette nuit. Ce n’est pas normal. Nous avions verrouillé la ligne 0 après le départ de Voss.' },
        ],
        choices: [
          { label: 'Écouter le compte rendu jusqu’au bout.', next: 'b', tag: 'calme', effect: { flags: { missed_n4_ecoute: true } } },
          { label: '« Qui a autorisé la réouverture de la ligne 0 ? »', next: 'b2', tag: 'question' },
        ],
        timeout: 24,
        timeoutNext: 'b',
      },
      {
        id: 'b',
        lines: [
          { who: 'appelant', text: 'Le protocole demandait de ne pas fermer la session. Juste de la rendre silencieuse. On a retiré la plaque du local, on a changé le cadenas.' },
          { who: 'appelant', text: 'Le problème, c’est que quelqu’un à l’intérieur a continué à décrocher. Le petit Vasseur, ou ce qu’il reste de lui.' },
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'appelant', text: 'Personne. C’est la ligne qui s’est rouverte seule quand la camionnette est passée route de Mireval.' },
          { who: 'appelant', text: 'Ne cherchez pas le chauffeur. Il ne se souvient pas de nous avoir forcés dans le fossé.' },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: 'Un dernier point : la camionnette sans plaque n’était pas là pour vous faire taire. Elle transportait la bobine 6 d’un centre à l’autre.' },
          { who: 'narrateur', text: 'Le compte rendu s’arrête sur une tonalité de fax. Sur le standard, le voyant de la ligne 0 clignote deux fois.' },
        ],
        effect: { clue: 'mf_technicien_04', stress: 1 },
        end: true,
      },
    ],
  },

  // ── Nuit 5 — Ilya Voss au bout du fil ────────────────────────────────────
  {
    id: 'mf_n5_ilya',
    night: 5,
    from: 'I. Voss',
    number: 'Ligne interne — niveau −1',
    label: 'Appel manqué — depuis le local technique',
    tone: 'impossible',
    start: 'a',
    optional: true,
    missed: true,
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: '… Allô ? Il reste quelqu’un à la surface ?' },
          { who: 'appelant', text: 'C’est Ilya. Je n’ai que quelques secondes. La ligne se coupe dès que quelqu’un décroche au poste 04.' },
          { who: 'narrateur', text: 'La voix est proche du mur, comme si le combiné était posé sur le béton.' },
        ],
        choices: [
          { label: '« Ilya, où êtes-vous ? »', next: 'b', tag: 'doux', effect: { flags: { missed_n5_ecoute: true } } },
          { label: '« Pourquoi n’avez-vous pas fermé la session ? »', next: 'b2', tag: 'question' },
        ],
        timeout: 22,
        timeoutNext: 'b',
      },
      {
        id: 'b',
        lines: [
          { who: 'appelant', text: 'Niveau moins un. Derrière la bâtie. Je ne peux pas partir tant que la boucle n’est pas fermée.' },
          { who: 'appelant', text: 'J’ai essayé de dire les mots de l’enfant. Chaque fois, c’est ma voix qui sort. La machine veut la voix de quelqu’un qui a perdu quelqu’un.' },
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'appelant', text: 'Parce que la fermer, c’était fermer ce qui reste de ma fille sur la bande. Je ne pouvais pas.' },
          { who: 'appelant', text: 'Le nouvel opérateur, lui, a perdu quelqu’un. Il peut fermer la boucle sans se perdre.' },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: 'Écoutez la voix de l’enfant jusqu’au bout. Quatorze minutes, pas une de moins. Et ne dites pas « je suis là » avant d’avoir entendu « tu peux raccrocher ».' },
          { who: 'narrateur', text: 'La communication coupe. Dans le combiné, il ne reste qu’un souffle, régulier, patient.' },
        ],
        effect: { clue: 'mf_ilya_attente', stress: 2 },
        end: true,
      },
    ],
  },

  // ── Nuit 6 — Nora à 02:14 ────────────────────────────────────────────────
  {
    id: 'mf_n6_nora',
    night: 6,
    from: 'Nora Vasseur',
    number: '02 14',
    label: 'Appel manqué — 02 h 14',
    tone: 'impossible',
    start: 'a',
    optional: true,
    missed: true,
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: 'Deux heures quatorze. C’est l’heure où le standard s’est arrêté, il y a quinze ans.' },
          { who: 'appelant', text: 'Je n’ai pas appelé le 911 cette nuit-là. J’ai appelé mon fils. Il n’a pas décroché. Il avait six ans.' },
          { who: 'narrateur', text: 'La voix vient de loin, avec le bruit d’un couloir blanc derrière elle.' },
        ],
        choices: [
          { label: '« Nora, que voulez-vous que je dise à Léo ? »', next: 'b', tag: 'doux', effect: { flags: { missed_n6_ecoute: true } } },
          { label: '« Pourquoi le poste 04 ? Pourquoi lui ? »', next: 'b2', tag: 'question' },
        ],
        timeout: 24,
        timeoutNext: 'b',
      },
      {
        id: 'b',
        lines: [
          { who: 'appelant', text: 'Dites-lui que je n’ai pas raccroché. Je suis restée en ligne tout du long, même quand la cuisine brûlait.' },
          { who: 'appelant', text: 'Dites-lui que sa voix d’enfant est toujours là. Mais qu’il n’a pas à la porter tout seul.' },
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'appelant', text: 'Parce que j’ai tenu ce poste avant lui. Le standard garde ceux qui ont répondu. Il n’a pas choisi la ligne, c’est la ligne qui l’a reconnu.' },
          { who: 'appelant', text: 'Je fais la ronde pour vérifier qu’on répond encore. Ce soir, c’est lui qui répond.' },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: 'Quand la ligne sonnera pour la dernière fois, ne le laissez pas seul devant le combiné. Même si vous ne pouvez pas répondre à sa place.' },
          { who: 'narrateur', text: 'La pendule du couloir marque 02:14. Puis 02:15. Le souffle disparaît.' },
        ],
        effect: { clue: 'mf_nora_0214', stress: 1 },
        end: true,
      },
    ],
  },
];
