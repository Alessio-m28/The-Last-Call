import type { CallDef } from '../../core/types';

/**
 * v4.1 — Bellgrave, nuit après nuit.
 * Six appels ajoutés, un par nuit. Chacun a sa fiche 911, ses choix et ses
 * conséquences. Plusieurs indices ne s'obtiennent que sur certaines réponses.
 * Les identifiants existants ne changent pas.
 */
export const EXTRA_CALLS: CallDef[] = [
  // ── Nuit 1 — une dame seule, ancienne standardiste ────────────────────────
  {
    id: 'n1_c10',
    night: 1,
    from: 'Suzanne Delcourt',
    number: '01 44 08 19 47',
    label: 'Appel 911 — dame seule, 86 ans',
    tone: 'normal',
    start: 'a',
    requiresReport: true,
    reportHint: 'Appelante âgée seule, ancienne standardiste du central de Bellgrave, dit que son téléphone sonne chaque soir à 23 h 41.',
    briefing: 'Dame âgée seule. Restez à l’écoute, vérifiez qu’elle n’est pas blessée.',
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: 'Bonsoir. C’est bien le 911, ici ?' },
          { who: 'vous', text: 'Centre 911 de Bellgrave, bonsoir. Je vous écoute.' },
          { who: 'appelant', text: 'Ah. Vous avez une voix de nuit. Ça se reconnaît. Moi aussi, j’en avais une.' },
          { who: 'vous', text: 'Vous avez besoin d’aide, madame ?' },
          {
            who: 'appelant',
            text: 'Mon téléphone a encore sonné. Un seul coup, à 23 h 41. Il fait ça chaque soir. Je décroche, il n’y a personne. Enfin, il y a quelqu’un. C’est ça qui m’embête.',
          },
        ],
        choices: [
          {
            label: '« Racontez-moi ce que vous entendez. »',
            next: 'b',
            tag: 'calme',
            effect: { flags: { delcourt_ecoute: true } },
          },
          { label: '« Êtes-vous blessée ou en danger ? »', next: 'b2', tag: 'question' },
          {
            label: '« Madame, si personne ne répond, ne rappelez pas le 911. »',
            next: 'b3',
            tag: 'ferme',
            effect: { stress: 2, flags: { delcourt_brusque: true } },
          },
        ],
        timeout: 24,
        timeoutNext: 'b2',
      },
      {
        id: 'b',
        lines: [
          { who: 'appelant', text: 'J’étais standardiste au central manuel, avant. De 1974 à 1998. Je branchais les fiches avec deux doigts, sans regarder.' },
          { who: 'appelant', text: 'Le 14 mars 2011, à 23 h 41, mon téléphone a sonné. J’ai décroché. J’ai entendu un enfant qui comptait. Et une voix de machine qui disait : « Veuillez patienter ».' },
          { who: 'vous', text: 'Vous avez composé un numéro ?' },
          { who: 'appelant', text: 'Non. Cette ligne-là ne se compose pas. Elle se réveille. Le 23 h 41, elle n’a jamais fini son appel.' },
          { who: 'narrateur', text: 'Sur votre console, l’horloge passe de 22 h 58 à 22 h 59. Vous auriez juré qu’elle était restée bloquée plus longtemps.', fx: 'static' },
        ],
        effect: { clue: 'delcourt_2341', stress: 3 },
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'appelant', text: 'Blessée ? Non. Je marche encore jusqu’au bout de la rue. C’est mon téléphone qui est blessé.' },
          { who: 'appelant', text: 'J’ai été standardiste au central, figurez-vous. Je connais les lignes mieux que mon âge.' },
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          { who: 'appelant', text: 'Oh. Je sais. On me l’a déjà dit. Les gens n’aiment pas qu’on leur parle.' },
          { who: 'appelant', text: 'J’ai été standardiste au central, vous savez. Toute ma vie. Maintenant je n’ai plus personne à qui passer mes communications.' },
        ],
        next: 'c',
        effect: { stress: 2 },
      },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: 'Vous êtes nouveau au poste 04. L’autre ne répondait jamais quand je disais mon nom.' },
          { who: 'vous', text: 'Quel autre ?' },
          { who: 'appelant', text: 'Celui qui écrivait. Il notait tout. Moi, je notais les numéros. Et vous, vous êtes quoi ?' },
        ],
        effect: { stress: 1 },
        choices: [
          {
            label: '« Je suis celui qui répond. »',
            next: 'd',
            tag: 'doux',
            effect: { flags: { delcourt_apaisee: true }, stress: -2 },
          },
          { label: '« Je suis de garde cette nuit. »', next: 'd2', tag: 'calme' },
          {
            label: '« Pourquoi ne raccrochez-vous pas, vous ? »',
            next: 'd3',
            tag: 'question',
            effect: { stress: 2 },
          },
        ],
      },
      {
        id: 'd',
        lines: [
          { who: 'appelant', text: 'Alors notez juste : « Mme Delcourt a appelé. Pas pour un chat. Pour un bouton. »' },
          { who: 'appelant', text: 'Bonne nuit, monsieur du quatre. Et si le 23 h 41 sonne chez vous, ne dites pas « veuillez patienter ».' },
          { who: 'narrateur', text: 'Elle raccroche. Vous restez un instant avec le combiné à la main. Dehors, la pluie s’est arrêtée.', fx: 'whisper' },
        ],
        effect: { flags: { delcourt_done: true }, stress: -1 },
        end: true,
      },
      {
        id: 'd2',
        lines: [
          { who: 'appelant', text: 'C’est déjà ça. Un homme qui répond à son poste.' },
          { who: 'appelant', text: 'Bonne garde. Et ne réveillez pas la ligne 0. Elle n’aime pas qu’on la secoue.' },
        ],
        effect: { flags: { delcourt_done: true } },
        end: true,
      },
      {
        id: 'd3',
        lines: [
          { who: 'appelant', text: 'Parce que si je raccroche, il sonne encore plus fort.' },
          { who: 'appelant', text: 'Vous comprendrez quand vous aurez mon âge. Ou quand vous aurez son âge.' },
          { who: 'narrateur', text: 'La ligne coupe. Sur la console, l’horloge indique 23 h 41, puis repasse à 22 h 59.', fx: 'static' },
        ],
        effect: { flags: { delcourt_done: true }, stress: 3 },
        end: true,
      },
    ],
  },

  // ── Nuit 2 — un accident de voiture, et une camionnette qui s'efface ──────
  {
    id: 'n2_c10',
    night: 2,
    from: 'Yanis Kaddour',
    number: '01 44 08 56 12',
    label: 'Appel 911 — accident route de Mireval',
    tone: 'urgent',
    start: 'a',
    requiresReport: true,
    reportHint: 'Jeune homme de 19 ans dans le fossé, route de Mireval, après avoir été forcé par une camionnette blanche qui a retiré sa plaque.',
    briefing: 'Accident de la route signalé sur la route de Mireval, après le pont des Tilleuls. Un blessé dans le fossé.',
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: 'Allô ? Il y a quelqu’un ? Je suis dans le fossé.' },
          { who: 'vous', text: 'Centre 911 de Bellgrave. Je vous écoute. Êtes-vous blessé ?' },
          { who: 'appelant', text: 'Ma jambe. Je l’ai frappée contre la portière. Je peux plus la bouger. Et mon scooter est en morceaux.' },
          { who: 'appelant', text: 'Une camionnette m’a poussé. Route de Mireval, après le pont des Tilleuls. Elle a freiné devant moi. Puis elle est repartie.' },
        ],
        choices: [
          { label: '« Décrivez-moi la camionnette. »', next: 'b', tag: 'calme' },
          { label: '« Dites-moi surtout comment vous respirez. »', next: 'b2', tag: 'question' },
          {
            label: '« Vous avez bu, ce soir ? »',
            next: 'b3',
            tag: 'ferme',
            effect: { stress: 1, flags: { yanis_vexe: true } },
          },
        ],
        timeout: 20,
        timeoutNext: 'b2',
      },
      {
        id: 'b',
        lines: [
          { who: 'appelant', text: 'Blanche. Une camionnette de service, avec un logo vert sur la portière. SUTURE, je crois. J’ai lu ça dans mes phares.' },
          { who: 'appelant', text: 'Le type est descendu. Il a retiré la plaque avant avec un tournevis. Il a regardé mon scooter et il a dit : « pas de trace ».' },
          { who: 'vous', text: 'Il ne vous a pas aidé ?' },
          { who: 'appelant', text: 'Il a regardé ma jambe. Puis il a regardé sa montre. Il avait un siège d’enfant à l’arrière. Vide.' },
        ],
        effect: { clue: 'voiture_suture', stress: 4 },
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'appelant', text: 'Je respire. Ça siffle un peu. Le type de la camionnette est descendu, il a enlevé sa plaque, et il est reparti sans me regarder.' },
          { who: 'appelant', text: 'Blanche, la camionnette. Avec un truc écrit dessus.' },
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          { who: 'appelant', text: 'J’ai dix-neuf ans, monsieur. Je bois pas. Et je travaille demain à six heures.' },
          { who: 'appelant', text: 'La camionnette blanche m’a poussé, elle a enlevé sa plaque, elle est partie. C’est tout.' },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'narrateur', text: 'Derrière lui, on entend un moteur au ralenti qui ne s’éloigne pas. Puis un grésillement sur la ligne, comme si quelqu’un branchait une seconde écoute.', fx: 'static' },
          { who: 'appelant', text: 'Vous êtes toujours là ? Ma jambe saigne un peu. Je sens le froid de l’herbe.' },
        ],
        choices: [
          {
            label: '« Je vous passe les pompiers. Restez en ligne avec eux. »',
            next: 'd',
            tag: 'calme',
            effect: { flags: { yanis_pompiers: true } },
          },
          {
            label: '« Ne bougez pas. Une ambulance est envoyée. »',
            next: 'd',
            tag: 'doux',
            effect: { flags: { yanis_ambulance: true } },
          },
          {
            label: '« Pourquoi SUTURE retirerait-elle sa plaque ? »',
            next: 'd3',
            tag: 'question',
            requires: { clue: 'voiture_suture' },
            effect: { stress: 3, flags: { yanis_suture: true } },
          },
        ],
      },
      {
        id: 'd',
        lines: [
          { who: 'appelant', text: 'D’accord. Dites-leur que je suis dans le fossé, côté champ. La camionnette est partie vers l’ancien dépôt.' },
          { who: 'narrateur', text: 'Des phares balaient le fossé. Dans le combiné, une voix d’homme répète « ne quittez pas » avec un demi-ton de retard. Ce n’est pas celle des pompiers.', fx: 'whisper' },
        ],
        effect: { flags: { yanis_done: true }, stress: 3 },
        end: true,
      },
      {
        id: 'd3',
        lines: [
          { who: 'appelant', text: 'Je sais pas. Pour pas qu’on la retrouve ?' },
          { who: 'vous', text: 'Ni la camionnette, ni vous. Vous êtes le seul à l’avoir vue.' },
          { who: 'appelant', text: 'Il avait l’air pressé. Comme quelqu’un qui finit son service. Il a même pas claqué la portière.' },
          { who: 'narrateur', text: 'La ligne coupe. Sur la console, la fiche d’appel se ferme seule. Le rapport automatique indique : « aucune trace matérielle ».', fx: 'static' },
        ],
        effect: { flags: { yanis_done: true }, stress: 5, note: 'Yanis Kaddour : la camionnette SUTURE a retiré sa plaque avant de partir.' },
        end: true,
      },
    ],
  },

  // ── Nuit 3 — un enfant seul, un bruit dans le mur ─────────────────────────
  {
    id: 'n3_c10',
    night: 3,
    from: 'Milo Dufresne',
    number: '01 44 08 31 06',
    label: 'Appel 911 — enfant seul, 8 ans',
    tone: 'odd',
    start: 'a',
    requiresReport: true,
    reportHint: 'Enfant de huit ans seul à la résidence des Tilleuls, bâtiment D ; un bruit compte jusqu’à quatorze derrière le radiateur de la cuisine.',
    briefing: 'Appel d’un mineur. Vérifier qu’il est en sécurité et joindre un adulte.',
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: '(à voix basse) Bonjour. C’est le 911 ?' },
          { who: 'vous', text: 'Oui. Où sont tes parents ?' },
          { who: 'appelant', text: 'Maman travaille. Elle rentre à minuit. J’ai le droit de téléphoner que si c’est important.' },
          { who: 'vous', text: 'C’est important ?' },
          { who: 'appelant', text: 'Il y a un monsieur dans le mur. Il compte.' },
        ],
        choices: [
          { label: '« Comment il compte ? »', next: 'b', tag: 'calme' },
          {
            label: '« Va voir le compteur électrique. »',
            next: 'b2',
            tag: 'ferme',
            effect: { stress: 2, flags: { milo_compteur: true } },
          },
          { label: '« Est-ce que tu es en sécurité ? »', next: 'b3', tag: 'doux', effect: { flags: { milo_rassure: true } } },
        ],
      },
      {
        id: 'b',
        lines: [
          { who: 'appelant', text: 'Un… deux… trois… Il s’arrête à quatorze. À chaque fois quatorze. Après, il y a un déclic, et il recommence.' },
          { who: 'appelant', text: 'C’est dans le mur de la cuisine, derrière le radiateur. Ça gratte aussi, comme un doigt sur le papier peint.' },
          { who: 'vous', text: 'Tu entends ça depuis longtemps ?' },
          { who: 'appelant', text: 'Depuis qu’on a emménagé. Maman dit que c’est la tuyauterie. La tuyauterie sait compter jusqu’à quatorze ?' },
        ],
        effect: { clue: 'milo_comptage', stress: 4 },
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'appelant', text: 'J’y vais… (bruits de pas) Le compteur tourne tout seul. Il tourne à l’envers.' },
          { who: 'narrateur', text: 'Un disjoncteur claque dans le combiné. Les cris de l’enfant sont couverts par le silence.', fx: 'static' },
          { who: 'appelant', text: 'La lumière s’est éteinte. Revenez, s’il vous plaît.' },
        ],
        effect: { stress: 3, flags: { milo_peur: true } },
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          { who: 'appelant', text: 'Oui. J’ai fermé la porte de ma chambre. Je suis sous la couverture.' },
          { who: 'appelant', text: 'Le monsieur compte derrière le radiateur. Il s’arrête toujours à quatorze.' },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'vous', text: 'Tu es au bâtiment D, c’est ça ?' },
          { who: 'appelant', text: 'Oui. Résidence des Tilleuls. Maman dit que l’immeuble d’avant a brûlé. Il y a longtemps. Des fois, le mur compte encore.' },
          { who: 'narrateur', text: 'Bâtiment D. L’immeuble reconstruit après l’incendie du bâtiment C. Le même terrain. Les mêmes canalisations.', fx: 'whisper' },
        ],
        choices: [
          {
            label: '« Reste avec moi. On va compter ensemble. »',
            next: 'd',
            tag: 'doux',
            effect: { flags: { milo_ecoute: true } },
          },
          { label: '« Reste dans le couloir éclairé, près de la porte d’entrée. »', next: 'd2', tag: 'calme', effect: { flags: { milo_couloir: true } } },
          { label: '« Je préviens la police, ils vont venir frapper. »', next: 'd3', tag: 'ferme', effect: { flags: { milo_police: true } } },
        ],
      },
      {
        id: 'd',
        lines: [
          { who: 'vous', text: 'Un. Deux. Trois. Quatre…' },
          { who: 'appelant', text: '… douze… treize… quatorze.' },
          { who: 'narrateur', text: 'Déclic. Dans le combiné, un souffle d’enfant passe sous celui de Milo. Une voix très proche chuchote : « Tu peux raccrocher maintenant. »', fx: 'whisper' },
          { who: 'appelant', text: 'C’est un copain ? Il est où ?' },
          { who: 'vous', text: 'Reste sous ta couverture, Milo. Je ne raccroche pas.' },
        ],
        effect: { flags: { milo_done: true }, stress: 6, note: 'Milo Dufresne : le comptage s’arrête à quatorze, puis une voix d’enfant dit de raccrocher.' },
        end: true,
      },
      {
        id: 'd2',
        lines: [
          { who: 'appelant', text: 'D’accord. J’entends le compteur d’en bas. Et ta voix dans le téléphone.' },
          { who: 'appelant', text: 'Une voix de madame dit aussi « veuillez patienter ». Elle est sous la tienne.' },
          { who: 'narrateur', text: 'La police est prévenue. Quand elle arrive, Milo est endormi sur le paillasson, le combiné encore dans la main. Le radiateur est froid.', fx: 'static' },
        ],
        effect: { flags: { milo_done: true }, stress: 4 },
        end: true,
      },
      {
        id: 'd3',
        lines: [
          { who: 'appelant', text: 'Ils vont venir tout de suite ?' },
          { who: 'vous', text: 'Oui. Ne touche à rien.' },
          { who: 'appelant', text: 'D’accord. Le monsieur vient de s’arrêter à quatorze. Il écoute.' },
          { who: 'narrateur', text: 'La communication coupe avant que vous puissiez répondre. Sur la console, la ligne indique : « appel en attente ».', fx: 'static' },
        ],
        effect: { flags: { milo_done: true }, stress: 3 },
        end: true,
      },
    ],
  },

  // ── Nuit 4 — une collègue signale quelque chose de louche au central ──────
  {
    id: 'n4_c10',
    night: 4,
    from: 'Sonia Varga — ligne interne 03',
    number: 'POSTE 03 — SURVEILLANCE',
    label: 'Appel interne — surveillance',
    tone: 'odd',
    start: 'a',
    requiresReport: true,
    reportHint: 'Appel interne de Sonia Varga : le poste 04 apparaît occupé sur la caméra 3, avec un horodatage du 14 mars 2011 à 23 h 41.',
    briefing: 'Ligne interne du poste de surveillance. Sonia Varga signale une anomalie d’image.',
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'sonia', text: 'Léo ? C’est Sonia. Ne raccrochez pas. Ne dites pas mon nom si quelqu’un est entré.' },
          { who: 'vous', text: 'Je suis seul au poste.' },
          { who: 'sonia', text: 'Sur la caméra 3, il y a quelqu’un à votre place. Il porte votre badge. Il décroche les appels un par un.' },
          { who: 'vous', text: 'Je suis au poste. Je vous parle.' },
          { who: 'sonia', text: 'Je sais. C’est pour ça que j’ai peur. L’image est datée du 14 mars 2011. Le serveur affiche 23 h 41.' },
        ],
        choices: [
          {
            label: '« Je vous crois. Gardez une copie de la bande, quoi qu’il arrive. »',
            next: 'b',
            tag: 'calme',
            effect: { clue: 'bande_sonia', flags: { sonia_cam_copy: true }, relation: { sonia: 1 } },
          },
          {
            label: '« Vous êtes sûre de ce que vous voyez ? Vérifiez la date. »',
            next: 'b2',
            tag: 'question',
            effect: { relation: { sonia: -1 }, flags: { sonia_doute: true } },
          },
          {
            label: '« Effacez ça. Kessler a raison, il ne faut pas regarder. »',
            next: 'b3',
            tag: 'ferme',
            effect: { relation: { sonia: -2 }, flags: { sonia_efface: true }, stress: 3 },
          },
        ],
        timeout: 22,
        timeoutNext: 'b2',
      },
      {
        id: 'b',
        lines: [
          { who: 'sonia', text: 'C’est fait. Clé bleue, gaine des sanitaires, derrière le troisième lavabo. Si je disparais, elle est là.' },
          { who: 'sonia', text: 'Kessler m’a appelée à 22 h. Il m’a dit : « si la caméra 3 s’allume, ce n’est pas vous ». Je n’ai pas compris. Maintenant, si.' },
        ],
        effect: { flags: { sonia_ally: true } },
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'sonia', text: 'La date est en haut de l’image. 14/03/2011. Je sais lire une date.' },
          { who: 'sonia', text: 'Mon père réparait les lignes du vieux central. Il disait qu’une ligne ne s’éteint jamais vraiment. Elle attend qu’on décroche.' },
          { who: 'sonia', text: 'Je croyais qu’il exagérait.' },
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          { who: 'sonia', text: '… D’accord. Je l’efface.' },
          { who: 'narrateur', text: 'Un déclic. Puis un second, plus lent. Sur votre console, la ligne 0 s’allume une seconde et s’éteint.', fx: 'static' },
          { who: 'sonia', text: 'Vous êtes comme les autres. Bonne nuit, Léo.' },
        ],
        effect: { flags: { sonia_done: true }, stress: 3 },
        end: true,
      },
      {
        id: 'c',
        lines: [
          { who: 'narrateur', text: 'Derrière vous, la porte de la salle grince. Personne n’entre. Vous ne vous retournez pas.', fx: 'whisper' },
          { who: 'sonia', text: 'Ne restez pas seul dans le couloir après trois heures. Et si je ne réponds plus, ne venez pas me chercher. Regardez la caméra 3.' },
        ],
        choices: [
          {
            label: '« Où êtes-vous ? Je viens vous aider. »',
            next: 'd',
            tag: 'doux',
            effect: { relation: { sonia: 1 } },
          },
          { label: '« Envoyez la copie au poste 04, maintenant. »', next: 'd2', tag: 'calme' },
          { label: '« Sortez du bâtiment. Tout de suite. »', next: 'd3', tag: 'ferme', effect: { flags: { sonia_partie: true } } },
        ],
      },
      {
        id: 'd',
        lines: [
          { who: 'sonia', text: 'Je suis dans la salle de surveillance. La porte s’est refermée de l’extérieur il y a vingt minutes.' },
          { who: 'vous', text: 'Je viens.' },
          { who: 'sonia', text: 'Non. Finissez la nuit. Vous êtes le seul à l’entendre encore.' },
          { who: 'narrateur', text: 'La ligne coupe. Sur l’écran de la caméra 3, on vous voit de dos, à votre poste. Derrière vous, une silhouette attend. Vous vous retournez : personne.', fx: 'static' },
        ],
        effect: { flags: { sonia_done: true }, stress: 6, note: 'Sonia est enfermée dans la surveillance. La caméra 3 montre quelqu’un derrière le poste 04.' },
        end: true,
      },
      {
        id: 'd2',
        lines: [
          { who: 'sonia', text: 'Envoyée. Si vous ne recevez rien, c’est que je n’ai pas eu le temps.' },
          { who: 'narrateur', text: 'Un bip de message. Dans votre boîte interne, un fichier sans nom : 14-03-2011_2341.jpg. Vous ne l’ouvrez pas tout de suite.', fx: 'static' },
        ],
        effect: { flags: { sonia_done: true, sonia_ally: true, sonia_cam_copy: true }, stress: 3 },
        end: true,
      },
      {
        id: 'd3',
        lines: [
          { who: 'sonia', text: 'Vous avez raison. Je prends mon sac. Si je ne suis pas à l’arrêt de bus à 05 h 10, ne me cherchez pas.' },
          { who: 'narrateur', text: 'Elle raccroche. Vous entendez ses pas dans le couloir, puis plus rien. La caméra 3 est éteinte.', fx: 'whisper' },
        ],
        effect: { flags: { sonia_done: true }, stress: 2 },
        end: true,
      },
    ],
  },

  // ── Nuit 5 — un canular qui cache quelque chose ───────────────────────────
  {
    id: 'n5_c10',
    night: 5,
    from: 'Cabine 2 — parking des Tilleuls',
    number: '01 44 08 00 00',
    label: 'Appel 911 — canular probable',
    tone: 'odd',
    start: 'a',
    requiresReport: true,
    reportHint: 'Canular probable d’adolescents depuis une cabine désaffectée du parking des Tilleuls ; appel passé par la ligne 0.',
    briefing: 'Appel bref, plusieurs voix jeunes. Probable canular. Vérifier l’origine.',
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: 'Allô ? C’est le vrai numéro ?' },
          { who: 'vous', text: 'Vous êtes sur le centre 911 de Bellgrave. Qui est à l’appareil ?' },
          { who: 'appelant', text: '(rires étouffés) On a parié. Lucas, il dit que ça marche pas, la cabine.' },
          { who: 'appelant', text: 'Elle marche. J’ai mis une pièce. Elle a rien mangé.' },
          { who: 'narrateur', text: 'Derrière les rires, un autre téléphone sonne. Pas dans la cabine. Sur votre poste 04.', fx: 'static' },
        ],
        choices: [
          { label: '« Où est cette cabine ? »', next: 'b', tag: 'calme' },
          {
            label: '« Un canular au 911, c’est une infraction. »',
            next: 'b2',
            tag: 'ferme',
            effect: { stress: 1, flags: { canular_raccroche: true } },
          },
          {
            label: '« Une pièce dans une cabine ? Elles n’en prennent plus depuis vingt ans. »',
            next: 'b3',
            tag: 'question',
            effect: { flags: { lucas_curieux: true } },
          },
        ],
        timeout: 18,
        timeoutNext: 'b2',
      },
      {
        id: 'b',
        lines: [
          { who: 'appelant', text: 'Au parking des Tilleuls. Derrière le bâtiment C. La cabine 2. Elle est débranchée, il y a même plus de fil.' },
          { who: 'appelant', text: 'Mon cousin a dit qu’elle marchait si on faisait le 0. On a fait le 0. Et là il y a un petit qui a dit « allô madame ».' },
          { who: 'vous', text: 'Un petit ?' },
          { who: 'appelant', text: 'Il est où, le 0 ? C’est pas un vrai numéro, le 0.' },
        ],
        effect: { clue: 'canular_cabine', flags: { lucas_cabine: true }, stress: 3 },
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'appelant', text: 'C’est bon, on rigole. On raccroche. Pardon, monsieur.' },
          { who: 'narrateur', text: 'Ils raccrochent ensemble. Sur la console, la ligne 0 reste décrochée pendant onze secondes, puis se referme avec un déclic sec.', fx: 'static' },
        ],
        effect: { flags: { canular_raccroche: true }, stress: 2 },
        end: true,
      },
      {
        id: 'b3',
        lines: [
          { who: 'appelant', text: 'Ben… y a marqué 0 sur le cadran. On a tourné le truc. Et on a eu le 911.' },
          { who: 'appelant', text: 'Lucas dit qu’on devrait raccrocher. Kevin dit qu’il y a quelqu’un d’autre sur la ligne.' },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: 'On peut partir ? Kevin a peur. Il dit que la cabine a respiré.' },
          { who: 'narrateur', text: 'La cabine 2 du parking des Tilleuls a été condamnée en 2004. Aucun câble ne la relie au réseau.', fx: 'whisper' },
        ],
        choices: [
          { label: '« Restez près de la cabine, ne faites rien d’autre. »', next: 'd', tag: 'calme', effect: { flags: { canular_attente: true } } },
          { label: '« Rentrez chez vous et ne touchez plus à cette cabine. »', next: 'd2', tag: 'doux', effect: { flags: { canular_renvoye: true } } },
          {
            label: '« Décrochez la cabine et laissez le combiné pendre. »',
            next: 'd3',
            tag: 'ferme',
            effect: { stress: 2, flags: { canular_pendu: true } },
          },
        ],
      },
      {
        id: 'd',
        lines: [
          { who: 'appelant', text: 'D’accord. On reste. Elle sonne plus. Mais le petit, il a recommencé à compter.' },
          { who: 'appelant', text: 'Un… deux… trois… Il va jusqu’à combien ?' },
          { who: 'vous', text: 'Quatorze. Appelez-moi quand il s’arrête.' },
          { who: 'narrateur', text: 'À l’autre bout, une voix d’enfant arrive avant celle de Lucas : « … treize… quatorze. » Puis le déclic. Puis plus rien.', fx: 'whisper' },
        ],
        effect: { flags: { canular_done: true }, stress: 5, note: 'Cabine 2 du parking des Tilleuls : des adolescents ont joint la ligne 0. Un enfant comptait dans le combiné.' },
        end: true,
      },
      {
        id: 'd2',
        lines: [
          { who: 'appelant', text: 'Promis. On rentre. Pardon pour le pari.' },
          { who: 'narrateur', text: 'La communication coupe. Sur la console, la ligne 0 affiche : « demandeur : cabine 2 ». La durée continue de défiler.', fx: 'static' },
        ],
        effect: { flags: { canular_done: true }, stress: 4 },
        end: true,
      },
      {
        id: 'd3',
        lines: [
          { who: 'appelant', text: '… D’accord. (bruit de combiné qu’on décroche) C’est fait. Y a plus personne.' },
          { who: 'vous', text: 'Rentrez chez vous.' },
          { who: 'narrateur', text: 'Sur votre console, la ligne 0 reste ouverte. Une voix d’enfant, très calme, dit : « Merci. » Puis elle raccroche.', fx: 'whisper' },
        ],
        effect: { flags: { canular_done: true }, stress: 3 },
        end: true,
      },
    ],
  },

  // ── Nuit 6 — la voisine de 2011 rappelle ──────────────────────────────────
  {
    id: 'n6_c10',
    night: 6,
    from: 'Hélène Ferrand',
    number: '01 44 08 22 04',
    label: 'Appel 911 — la voisine de 2011',
    tone: 'odd',
    start: 'a',
    requiresReport: true,
    reportHint: 'Hélène Ferrand, 74 ans, ancienne voisine de la résidence des Tilleuls, dit avoir gardé Léo Vasseur le soir du 14 mars 2011.',
    briefing: 'Appelante âgée, ancienne voisine de la résidence des Tilleuls. Elle demande le poste 04.',
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: 'Allô ? Je voudrais le poste quatre, s’il vous plaît.' },
          { who: 'vous', text: 'Poste 04, bonsoir. Je vous écoute.' },
          { who: 'appelant', text: 'C’est Léo ? Léo Vasseur ?' },
          { who: 'narrateur', text: 'Vous n’avez pas dit votre nom.', fx: 'whisper' },
        ],
        choices: [
          { label: '« Oui. Qui est à l’appareil ? »', next: 'b', tag: 'calme' },
          { label: '« Je ne donne pas mon nom au téléphone. »', next: 'b2', tag: 'ferme', effect: { stress: 2 } },
          { label: 'Mentir : « Je ne connais pas de Léo Vasseur. »', next: 'b3', tag: 'mentir', effect: { stress: 3 } },
        ],
        timeout: 22,
        timeoutNext: 'b2',
      },
      {
        id: 'b',
        lines: [
          { who: 'appelant', text: 'Hélène Ferrand. J’habitais au rez-de-chaussée des Tilleuls, bâtiment C. Le 14 mars 2011, votre mère vous a déposé chez moi.' },
          { who: 'appelant', text: 'Vous aviez six ans. Vous avez appelé le 911 avec mon téléphone de cuisine.' },
          { who: 'vous', text: 'Je ne me souviens pas.' },
          { who: 'appelant', text: 'Je sais. C’est pour ça qu’ils vous ont laissé partir.' },
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'appelant', text: 'Pardon. Je suis Hélène Ferrand. J’habitais aux Tilleuls. Je ne vous veux pas de mal.' },
          { who: 'appelant', text: 'J’ai attendu quinze ans pour dire ça à quelqu’un du centre.' },
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          { who: 'appelant', text: '…' },
          { who: 'appelant', text: 'Menteur. Vous avez la même voix que votre mère.' },
          { who: 'narrateur', text: 'Elle respire fort. Derrière elle, une horloge à balancier compte les secondes.', fx: 'static' },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: 'Cette nuit-là, votre mère m’avait demandé de veiller sur vous. Je lui ai promis. À 23 h 41, l’immeuble a tremblé.' },
          { who: 'appelant', text: 'Vous avez composé le 911. Vous avez dit « ma mère est en haut ». Puis vous avez attendu. Vous avez attendu longtemps.' },
        ],
        choices: [
          {
            label: '« Que s’est-il passé le lendemain matin ? »',
            next: 'd',
            tag: 'question',
            effect: { clue: 'ferrand_temoin', flags: { ferrand_temoin_lu: true } },
          },
          {
            label: '« Pourquoi m’appelez-vous maintenant ? »',
            next: 'd2',
            tag: 'doux',
            effect: { flags: { ferrand_pardon: true, lettre_nora: true } },
          },
          {
            label: '« Vous auriez dû refuser de signer. »',
            next: 'd3',
            tag: 'ferme',
            effect: { stress: 3, flags: { ferrand_brusque: true } },
          },
        ],
      },
      {
        id: 'd',
        lines: [
          { who: 'appelant', text: 'Un homme est venu. Une veste SUTURE, un badge rond. Il avait un carton d’archives et une enveloppe.' },
          { who: 'appelant', text: 'Il m’a fait signer une décharge : « préjudice moral, 3 000 euros ». Il a dit que si je parlais, on me prendrait mon logement.' },
          { who: 'appelant', text: 'J’ai signé. J’avais peur. Ils ont emporté mon téléphone de cuisine. Je n’ai gardé que la souche du chèque.' },
        ],
        next: 'e',
      },
      {
        id: 'd2',
        lines: [
          { who: 'appelant', text: 'Parce que je suis malade. Et parce que votre mère m’a écrit une lettre avant de monter. Je ne l’ai jamais ouverte. Elle est à votre nom.' },
          { who: 'appelant', text: 'Je l’ai gardée quinze ans dans le tiroir de la cuisine. Je n’ai pas eu le courage de la lire. Ni de vous la donner.' },
        ],
        next: 'e',
      },
      {
        id: 'd3',
        lines: [
          { who: 'appelant', text: 'J’avais soixante ans. J’avais peur. Vous croyez que j’ai bien dormi depuis ?' },
          { who: 'appelant', text: 'Ils m’ont dit que vous étiez placé, que vous alliez bien, qu’il valait mieux tout oublier. J’ai voulu les croire.' },
        ],
        next: 'e',
      },
      {
        id: 'e',
        lines: [
          { who: 'appelant', text: 'Vous allez raccrocher, maintenant. Ou vous allez me dire que ce n’était pas votre faute.' },
          { who: 'narrateur', text: 'Sur la console, la ligne 0 clignote en silence. Vous n’avez jamais vu autant de patience dans un voyant.', fx: 'whisper' },
        ],
        choices: [
          {
            label: '« Ce n’était pas ma faute. »',
            next: 'f',
            tag: 'doux',
            effect: { flags: { ferrand_apaise: true }, stress: -5 },
          },
          {
            label: '« Je vais fermer cette ligne. Je vous le promets. »',
            next: 'f2',
            tag: 'calme',
            effect: { flags: { promesse_ferrand: true } },
          },
          { label: '« Je ne sais pas encore. »', next: 'f3', tag: 'calme', effect: { stress: 2 } },
        ],
      },
      {
        id: 'f',
        lines: [
          { who: 'appelant', text: 'Non. Ce n’était pas la vôtre. C’était la leur.' },
          { who: 'appelant', text: 'Bonne nuit, petit. Dormez, si vous pouvez.' },
          { who: 'narrateur', text: 'Elle raccroche. Vous entendez encore un balancier, puis le silence. Vous avez les yeux secs et les mains froides.', fx: 'whisper' },
        ],
        effect: { flags: { ferrand_done: true }, stress: 2 },
        end: true,
      },
      {
        id: 'f2',
        lines: [
          { who: 'appelant', text: 'Alors je peux dormir. Je vous crois. Je ne sais pas pourquoi, mais je vous crois.' },
          { who: 'narrateur', text: 'Vous reposez le combiné. La ligne 0 reste allumée. Elle a entendu la promesse.', fx: 'static' },
        ],
        effect: { flags: { ferrand_done: true }, stress: -3 },
        end: true,
      },
      {
        id: 'f3',
        lines: [
          { who: 'appelant', text: 'Vous avez le temps. Moi, moins.' },
          { who: 'narrateur', text: 'Elle raccroche doucement. Sur votre écran, son numéro reste affiché onze secondes de trop.', fx: 'static' },
        ],
        effect: { flags: { ferrand_done: true } },
        end: true,
      },
    ],
  },
];
