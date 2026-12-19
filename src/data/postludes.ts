/**
 * v5.0 — ÉDITION DÉFINITIVE : les sept épilogues jouables.
 * Chaque fin canonique ouvre une courte scène finale (2 à 4 minutes) :
 * un lieu, trois points à explorer, un dernier choix et une conclusion.
 * Les textes prolongent la fin sans la contredire ni la réécrire.
 */
export interface PostludeInteraction {
  id: string;
  label: string;
  sfx: string;
  text: string[];
}

export interface PostludeChoice {
  id: string;
  label: string;
  sfx: string;
  text: string;
}

export interface PostludeDef {
  /** Identifiant de la fin canonique associée. */
  ending: string;
  title: string;
  place: string;
  time: string;
  intro: string[];
  interactions: PostludeInteraction[];
  prompt: string;
  choices: PostludeChoice[];
  closing: string;
}

/** Sons autorisés dans les épilogues (mêmes noms que la table Audio.sfx). */
export const POSTLUDE_SFX = [
  'click',
  'ringback',
  'lineon',
  'hold',
  'static',
  'paper',
  'drawer',
  'door',
  'switch',
  'unplug',
  'hangup',
  'pickup',
  'whisper',
  'metal',
  'drip',
  'chime',
  'open',
  'close',
] as const;

export const POSTLUDES: Record<string, PostludeDef> = {
  disconnect: {
    ending: 'disconnect',
    title: 'Le répondeur de 02:14',
    place: 'Chez Léo — la cuisine',
    time: 'Mardi, 02:14',
    intro: [
      'Vous avez dormi dix-sept heures après avoir quitté Bellgrave. Trois semaines ont passé. Vous ne répondez plus à aucun appel : les sonneries s’arrêtent d’elles-mêmes, comme des gens qui renoncent.',
      'Ce mardi, à 02:14, le téléphone posé sur le comptoir s’allume. Le numéro affiché est celui de votre ancien poste. La cuisine est éclairée par le néon au-dessus de l’évier. Dehors, la pluie glisse sur la vitre.',
      'Vous approchez la chaise. Le téléphone sonne encore. Quelque part derrière la voix, une femme compte lentement.',
    ],
    interactions: [
      {
        id: 'phone',
        label: 'Le téléphone sur le comptoir',
        sfx: 'ringback',
        text: [
          'Le combiné vibre contre le bois. Sur l’écran, le numéro du centre 911 de Bellgrave clignote, puis s’efface à chaque sonnerie. Vous ne l’avez pas composé.',
          'Quand vous approchez l’oreille sans décrocher, vous entendez une respiration d’enfant. Derrière lui, une porte claque. La voix d’une femme compte : « Un, deux, trois… »',
        ],
      },
      {
        id: 'window',
        label: 'La fenêtre sur la rue',
        sfx: 'static',
        text: [
          'En bas, la rue est vide. Un réverbère grésille au coin de l’immeuble. Vous cherchez machinalement la camionnette blanche de SUTURE, puis vous vous rappelez que vous n’avez plus de badge.',
          'Dans le reflet de la vitre, votre visage a vieilli de quelques nuits. Derrière vous, le téléphone continue de luire sur le comptoir.',
        ],
      },
      {
        id: 'chair',
        label: 'La chaise vide',
        sfx: 'open',
        text: [
          'La chaise est restée reculée depuis trois semaines. Vous n’avez reçu personne. Vous avez mangé debout, dormi sur le canapé, laissé le carton de déménagement fermé contre le mur.',
          'La femme compte toujours. « Quatre, cinq, six… » L’enfant ne parle pas. Il attend que quelqu’un réponde.',
        ],
      },
    ],
    prompt: 'L’enfant attend. Le compte s’arrête à quatorze dans quelques minutes. Que faites-vous ?',
    choices: [
      {
        id: 'unplug',
        label: 'Débrancher la prise',
        sfx: 'unplug',
        text: 'Vous tirez la prise. L’écran s’éteint. La voix continue une seconde dans le mur, étouffée, puis le silence revient. Vous restez debout dans la cuisine. La prise est tiède entre vos doigts, comme une main qu’on lâche à contrecœur. Au loin, dans la rue, un téléphone public se met à sonner.',
      },
      {
        id: 'name',
        label: 'Décrocher sans répondre',
        sfx: 'lineon',
        text: 'Vous décrochez. Vous ne dites rien. L’enfant respire plus fort. « Tu es là ? » demande-t-il. Vous gardez le silence. La femme a arrêté de compter. Vous restez en ligne, le combiné contre l’oreille, sans prononcer un seul mot.',
      },
      {
        id: 'stay',
        label: 'Laisser sonner sans décrocher',
        sfx: 'hold',
        text: 'Vous laissez sonner. La sonnerie s’arrête au bout de quatorze minutes. Dans le silence de la cuisine, vous entendez quand même la voix de l’enfant, très loin, comme à travers le mur : « Tu peux raccrocher maintenant. » Vous n’avez pas décroché. Vous ne raccrochez pas.',
      },
    ],
    closing: 'La ligne reste ouverte. Vous ne raccrochez pas.',
  },

  wrongline: {
    ending: 'wrongline',
    title: 'Le badge bleu',
    place: 'Bureau du superviseur — niveau 1',
    time: 'La semaine suivante, lundi 08 h 10',
    intro: [
      'Une semaine plus tard. Le bureau de Kessler sent le café froid et le désinfectant. Votre badge n’est plus gris : il est bleu. On vous a nommé superviseur adjoint. On vous a demandé de ne plus prendre les appels de nuit.',
      'Sur la table, trois objets vous attendent. Dehors, dans la salle des opérateurs, une chaise grince. Le poste 04 est occupé par un jeune homme de vingt et un ans, arrivé ce matin, qui n’a pas encore décroché une seule fois.',
      'La ligne 0 sonne au fond du couloir. Vous ne l’entendez presque plus.',
    ],
    interactions: [
      {
        id: 'badge',
        label: 'Le badge bleu',
        sfx: 'click',
        text: [
          'Le plastique est lisse, plus lourd que l’ancien. « SUPERVISEUR ADJOINT — UNITÉ DE NUIT », avec votre nom en lettres blanches. Le bleu mange la lumière du plafonnier.',
          'Vous le retournez. Au dos, quelqu’un a gravé un numéro de matricule. C’est celui qui figurait sur la feuille de service de 2011.',
        ],
      },
      {
        id: 'folder',
        label: 'La chemise « Hélène Ferrand — à classer »',
        sfx: 'paper',
        text: [
          'La chemise est fine, fermée par un élastique. Le nom est écrit au feutre noir. En dessous, une mention : « Demande de mutation — sans suite ».',
          'Vous n’avez pas besoin de l’ouvrir pour savoir ce qu’elle contient. Sur votre nouveau bureau, tout arrive déjà à classer.',
        ],
      },
      {
        id: 'roster',
        label: 'Le tableau de service',
        sfx: 'paper',
        text: [
          'Le tableau est accroché derrière la porte. Sur la ligne du poste 04, un prénom remplace le vôtre : « T. Béranger — première nuit ». Vous ne connaissez pas ce garçon.',
          'Dans la marge, une phrase a été ajoutée d’une écriture penchée : « ne pas laisser seul ». Vous ne savez pas si c’est Kessler ou vous qui l’avez écrite.',
        ],
      },
    ],
    prompt: 'La journée commence. La salle attend. Que décidez-vous ?',
    choices: [
      {
        id: 'file',
        label: 'Classer le dossier sans l’ouvrir',
        sfx: 'drawer',
        text: 'Vous ouvrez le tiroir du bas. La chemise glisse entre « Fournitures » et « Notes de frais ». Le tiroir se referme avec un claquement net. Vous classez. C’est votre travail maintenant. À travers la vitre, le garçon du poste 04 lève les yeux vers vous et sourit faiblement.',
      },
      {
        id: 'call',
        label: 'Appeler Hélène Ferrand',
        sfx: 'ringback',
        text: 'Vous composez le numéro. Elle décroche à la deuxième sonnerie. Avant que vous ayez fini votre phrase, elle dit : « Je n’ai rien à dire à un superviseur. » Puis elle raccroche. Vous reposez le combiné. La chemise est toujours sur le bureau, l’élastique intact.',
      },
      {
        id: 'floor',
        label: 'Descendre au poste 04',
        sfx: 'door',
        text: 'Vous poussez la porte de la salle. Le garçon se redresse. Vous lui montrez le standard, la fiche 911, le bouton d’attente. Vous lui dites que la première nuit est toujours calme. Il vous croit. Vous retournez dans le couloir sans regarder la porte du fond.',
      },
    ],
    closing: 'Au fond du couloir, la ligne 0 sonne. Vous ne l’entendez plus. On vous a appris à ne plus l’entendre.',
  },

  lastmessage: {
    ending: 'lastmessage',
    title: 'La porte ouverte',
    place: 'Sortie de Bellgrave — parking',
    time: '06 h 05',
    intro: [
      'Ilya a poussé la porte de secours à 06:04. Il titube sur le gravier, les mains en sang, le visage tourné vers le ciel gris. Derrière lui, la porte reste ouverte sur le couloir éteint.',
      'Vous êtes resté sur le seuil. Dans le local technique, la bâtie ronronne encore. La fiche 04 est tiède. Le centre 911, lui, ne s’éteint pas : un autre appel attend déjà derrière le grésillement de la ligne 0.',
      'Le parking est vide. Ilya s’arrête près du muret, comme s’il ne savait plus où aller.',
    ],
    interactions: [
      {
        id: 'ilya',
        label: 'Ilya, adossé au muret',
        sfx: 'whisper',
        text: [
          'Il tremble de froid. Ses doigts mutilés sont posés à plat sur le béton. Il ne vous regarde pas. Il regarde la porte ouverte, puis ses propres mains, comme s’il découvrait qu’elles lui appartiennent encore.',
          '« Maëlle », dit-il, très bas. Ce n’est plus la voix de la bande. C’est celle d’un homme qui a retrouvé le chemin de sa phrase.',
        ],
      },
      {
        id: 'tape',
        label: 'Le dictaphone dans votre poche',
        sfx: 'static',
        text: [
          'La bande tourne encore à vide. Vous l’arrêtez avec le pouce. Le jack est resté branché sur la ligne 0, quelque part derrière vous, et le fil court sur le béton comme un cordon ombilical.',
          'Quand vous approchez l’appareil de votre oreille, vous entendez le souffle de la salle des opérateurs. Une voix calme y répète déjà : « Centre 911 de Bellgrave, bonsoir. »',
        ],
      },
      {
        id: 'glass',
        label: 'La baie du centre, derrière vous',
        sfx: 'door',
        text: [
          'Par la baie vitrée, les néons de la salle des opérateurs dessinent des lignes pâles. La chaise du poste 04 est vide. Le téléphone qui s’y trouve est décroché.',
          'La porte de secours bat doucement dans le vent. Le froid du local technique remonte le long du parking, comme une main qui vous cherche.',
        ],
      },
    ],
    prompt: 'Ilya attend. Le centre attend. Le matin n’est pas encore levé. Que faites-vous ?',
    choices: [
      {
        id: 'stay',
        label: 'Retourner au poste 04',
        sfx: 'lineon',
        text: 'Vous passez le seuil. Le sol est froid sous vos semelles. Vous vous asseyez au poste 04 et vous décrochez avant même que la ligne 0 sonne. Votre voix est calme. Elle répète la formule que le centre attend, et vous comprenez qu’elle ne se taira plus. Dehors, la porte se referme sur le parking vide.',
      },
      {
        id: 'walk',
        label: 'Rattraper Ilya sur le parking',
        sfx: 'pickup',
        text: 'Vous marchez jusqu’au muret. Ilya tourne enfin les yeux vers vous. « Je vais voir Maëlle », dit-il. Vous ne répondez pas. Il se lève, fait quelques pas, puis s’arrête au bord du parking sans se retourner. Vous, vous retournez vers le centre : la fiche 04 est toujours tiède, et la bâtie vous appelle.',
      },
      {
        id: 'unplug',
        label: 'Arracher la fiche 04',
        sfx: 'unplug',
        text: 'Vous tirez sur la fiche 04. Elle vient toute seule. Un instant, vous croyez que le fil va céder, que la salle va s’éteindre. Puis le téléphone du poste 04 décroche tout seul dans votre dos. Une voix — la vôtre, à peine plus grave — commence déjà l’appel suivant.',
      },
    ],
    closing: 'Le matin, on retrouve le centre vide. Sur le poste 04, un téléphone décroché. Une voix calme répète : « Centre 911 de Bellgrave, bonsoir. »',
  },

  relay: {
    ending: 'relay',
    title: 'La voix qui répond',
    place: 'Local technique — niveau −1',
    time: '03 h 52, la même nuit',
    intro: [
      'Le sang coule le long de votre avant-bras et goutte sur les fiches. Vous êtes assis dans la chaise technique. Le combiné noir ne pèse plus rien dans votre main. Le port de votre casque est soudé à votre poignet.',
      'La bâtie cliquette doucement. Sur le cadran, un voyant s’allume : un appel arrive au bout de deux secondes. Une femme demande si son mari est rentré. Vous connaissez la réponse sans savoir comment.',
      'La pièce est tiède. Pour la première fois depuis quinze ans, la ligne 0 n’a plus besoin de sonner pour qu’on l’écoute.',
    ],
    interactions: [
      {
        id: 'chair',
        label: 'La chaise technique',
        sfx: 'metal',
        text: [
          'Les accoudoirs gardent la forme de quelqu’un d’autre. Sous vos cuisses, le rembourrage est usé jusqu’à la toile. Vous ne sentez plus vos jambes, seulement la vibration des fils dans votre bras.',
          'Quelque part au-dessus, le centre continue de vivre. Des pas passent dans le couloir, s’arrêtent devant la porte du local, puis s’éloignent.',
        ],
      },
      {
        id: 'handset',
        label: 'Le combiné noir sur la bâtie',
        sfx: 'lineon',
        text: [
          'Le fil électrique est nu là où vous avez dénudé le câble. Il brille sous la lampe de l’établi. Quand vous approchez la main, vous ne sentez plus la brûlure : seulement une chaleur lointaine, comme une voix derrière une porte.',
          'Sur le cadran, une diode clignote au rythme de votre pouls. Elle ne clignotait pas avant.',
        ],
      },
      {
        id: 'reflection',
        label: 'Votre reflet dans la vitre de la baie',
        sfx: 'static',
        text: [
          'La vitre du panneau électrique vous renvoie une silhouette pâle, assise très droite. Vos lèvres ne bougent pas quand la voix sort du haut-parleur. La voix est meilleure qu’avant : plus stable, plus proche, débarrassée des hésitations.',
          'Vous clignez des yeux. Le reflet met une seconde de retard.',
        ],
      },
    ],
    prompt: 'L’appel suivant attend sur la ligne 0. Le voyant clignote. Que faites-vous ?',
    choices: [
      {
        id: 'answer',
        label: 'Répondre à l’appel qui arrive',
        sfx: 'lineon',
        text: 'Vous décrochez. « Centre 911 de Bellgrave, bonsoir. » La femme répète sa question. Vous répondez d’une voix calme. « Il ne rentrera pas. Restez en ligne, madame. » Elle ne raccroche pas. Vous non plus. Vous ne vous souvenez plus d’avoir eu besoin de respirer.',
      },
      {
        id: 'names',
        label: 'Réciter les rues de Bellgrave',
        sfx: 'static',
        text: 'Vous laissez sortir les noms : rue des Tilleuls, route de Mireval, impasse du Lavoir, quai de la Voulte. Chaque rue prononcée allume un voyant sur la bâtie. Quand vous vous taisez, la ligne 0 répète les noms avec votre voix, un peu plus grave, comme pour les apprendre par cœur.',
      },
      {
        id: 'listen',
        label: 'Se taire et écouter la ligne',
        sfx: 'hold',
        text: 'Vous posez le combiné contre votre poitrine. Dans le haut-parleur, il y a d’abord le silence. Puis des respirations : des dizaines, patientes, alignées dans le câble. Vous comprenez qu’elles attendent toutes que quelqu’un réponde. Vous n’avez plus peur de les entendre.',
      },
    ],
    closing: 'Des années plus tard, une opératrice 911 de nuit reçoit un appel de la ligne 0. Elle entend une voix de jeune homme qui dit : « Ne quittez pas. Un opérateur va prendre votre communication. »',
  },

  firstword: {
    ending: 'firstword',
    title: 'Le carton ouvert',
    place: 'Chez Léo — le salon',
    time: '07 h 10, après l’aube',
    intro: [
      'Vous avez quitté Bellgrave à 06:02 avec Ilya. Le ciel au-dessus du parking était gris perle. Personne ne vous attendait. Pour la première fois depuis longtemps, vous n’entendiez pas de téléphone.',
      'Chez vous, le carton du déménagement est toujours fermé contre le mur. Vous l’ouvrez. La photo de votre mère est au-dessus. Vous la posez sur l’étagère, face à la fenêtre. Le verre est froid.',
      'Le matin entre par la fenêtre. Sur la table, votre téléphone reste noir. Pas une notification. Pas une tonalité.',
    ],
    interactions: [
      {
        id: 'photo',
        label: 'La photo de Nora sur l’étagère',
        sfx: 'paper',
        text: [
          'Nora sourit sur la photo, 2009 écrit au dos d’une encre brune. Elle ne ressemble pas à la silhouette du couloir. Elle ressemble à une femme qui pose une main sur l’épaule d’un enfant avant de partir travailler.',
          'Le verre se réchauffe lentement au soleil. Vous laissez faire. Vous avez attendu quinze ans pour ça : que le matin entre dans une pièce sans qu’une ligne sonne.',
        ],
      },
      {
        id: 'box',
        label: 'Le carton vide',
        sfx: 'open',
        text: [
          'Au fond du carton, il reste trois objets : un carnet de notes de collège, une cuillère en métal, et un vieux téléphone à cadran qui n’a jamais été branché. Vous le prenez. Le cordon est coupé net.',
          'Vous comprenez que vous avez tout gardé de cette enfance sauf le bruit. Le bruit, lui, est resté au sous-sol de Bellgrave, éteint avec les voyants.',
        ],
      },
      {
        id: 'phone',
        label: 'Votre téléphone sur la table',
        sfx: 'click',
        text: [
          'Vous l’allumez. L’écran affiche 07:10. Aucun appel en absence. Le fond d’écran est celui d’usine, une photo de plage que vous n’avez jamais choisie.',
          'Vous attendez dix secondes, le pouce au-dessus de l’écran. Rien ne vient. Ce n’est pas un miracle. C’est une ligne fermée.',
        ],
      },
    ],
    prompt: 'Le matin est là. Le téléphone est silencieux. Que faites-vous de cette journée ?',
    choices: [
      {
        id: 'call_ilya',
        label: 'Appeler Ilya',
        sfx: 'ringback',
        text: 'Il décroche à la troisième sonnerie. Sa voix ne grésille pas. Il y a, derrière lui, le bruit d’une bouilloire et celui d’une chaise qu’on tire. Vous ne parlez pas tout de suite. Lui non plus. Puis il dit : « Je vais prendre le bus. » Vous répondez : « D’accord. » Vous restez en ligne sans rien dire, parce que désormais le silence n’attend plus rien.',
      },
      {
        id: 'write_helene',
        label: 'Écrire à Hélène Ferrand',
        sfx: 'paper',
        text: 'Vous prenez une feuille et un stylo. Vous écrivez : « Madame Ferrand, la ligne est fermée. » Vous vous arrêtez là. Vous ajoutez votre nom, puis vous relisez la phrase. Elle tient en sept mots. Vous laissez la lettre sur la table, à sécher, et vous ouvrez la fenêtre en grand.',
      },
      {
        id: 'shelf',
        label: 'Laisser le téléphone éteint',
        sfx: 'switch',
        text: 'Vous éteignez l’écran d’une pression longue. Vous posez l’appareil dans le tiroir de la cuisine et vous refermez le tiroir. La photo reste sur l’étagère. Le carton reste ouvert dans l’entrée. Vous vous asseyez près de la fenêtre et vous regardez le jour monter sur les toits, sans écouter le silence.',
      },
    ],
    closing: 'Votre téléphone reste silencieux. Ce n’est pas un miracle. C’est une ligne fermée.',
  },

  taken: {
    ending: 'taken',
    title: 'Poste quatre',
    place: 'Réserve du sous-sol — niveau −2',
    time: 'Une semaine plus tard, 03 h 12',
    intro: [
      'Vous êtes adossé au mur de la réserve. Le béton a pris la forme de votre dos. Vos yeux sont ouverts. La bouche vous fait mal à force de remuer des mots que personne ne comprend.',
      'Une lumière descend l’escalier. Une nouvelle opératrice de nuit pousse la porte. Elle a un badge gris, une lampe de poche et l’air de quelqu’un qui fait sa première ronde sans savoir ce qu’elle cherche.',
      'Au-dessus, au poste 04, une chaise grince. La ronde recommence sans vous.',
    ],
    interactions: [
      {
        id: 'wall',
        label: 'Les mots sur le mur',
        sfx: 'whisper',
        text: [
          'Le mur est couvert de traits à la craie. Vous ne vous souvenez pas les avoir tracés. Il y en a des dizaines, tous alignés à hauteur d’épaule, et entre eux trois mots reviennent : « poste quatre ».',
          'Quand la lampe de l’opératrice balaie le mur, la craie semble bouger un instant, puis se figer.',
        ],
      },
      {
        id: 'door',
        label: 'La porte de la réserve',
        sfx: 'door',
        text: [
          'La porte bat contre le mur. Par l’entrebâillement passe la lumière blanche du couloir. Dans le cadre, la jeune femme hésite à entrer. Elle tient sa lampe comme on tient une arme.',
          'Elle demande : « Il y a quelqu’un ? » Sa voix est ferme. Elle n’a pas encore entendu la ligne 0.',
        ],
      },
      {
        id: 'console',
        label: 'L’ancien central, derrière les caisses',
        sfx: 'static',
        text: [
          'Derrière les caisses, un central manuel dort sous une bâche. Un combiné pend au bout de son fil. Pourtant, une voix en sort, très calme : « Centre 911 de Bellgrave, bonsoir. »',
          'C’est la vôtre, un peu plus grave. Elle ne se tait plus. Elle n’a plus besoin de vous pour répondre.',
        ],
      },
    ],
    prompt: 'L’opératrice s’approche. Elle vous demande si tout va bien. Que répondez-vous ?',
    choices: [
      {
        id: 'phrase',
        label: 'Répondre : « Poste quatre. Vous êtes là ? »',
        sfx: 'whisper',
        text: 'Les mots sortent tout seuls. « Poste quatre. Vous êtes là ? » L’opératrice recule d’un pas. Elle braque sa lampe sur votre visage. Elle note quelque chose sur un carnet, sans vous quitter des yeux. Puis elle referme la porte de la réserve et remonte l’escalier plus vite qu’elle n’est descendue.',
      },
      {
        id: 'hand',
        label: 'Tendre la main vers elle',
        sfx: 'metal',
        text: 'Vous levez la main. Elle ne va pas plus loin que la lumière de la lampe. L’opératrice recule jusqu’au mur, la respiration courte. Elle ne crie pas. Elle sort son talkie et parle à voix basse : « Ici le sous-sol. Il y a quelqu’un. » En haut, la chaise grince encore.',
      },
      {
        id: 'count',
        label: 'Compter les tuyaux jusqu’à quatorze',
        sfx: 'drip',
        text: 'Vous comptez les tuyaux au plafond. Un, deux, trois… L’eau goutte dans le silence. À quatorze, la porte se referme doucement, comme si quelqu’un venait de vérifier la pièce. Au-dessus, au poste 04, une voix que vous connaissez décroche avant la première sonnerie.',
      },
    ],
    closing: 'Au poste 04, la voix continue de dire « bonsoir ». Dans le couloir, une lumière s’éteint. Personne ne lit les signes.',
  },

  vigil: {
    ending: 'vigil',
    title: 'La ronde faite',
    place: 'Couloir du niveau 1',
    time: '06 h 00, avant de partir',
    intro: [
      'Vous avez suivi Nora dans toutes les pièces. La salle des opérateurs, le vestiaire, le palier, les archives. Chaque porte s’est ouverte sur du vide. Le froid vous suivait comme une main posée dans le dos, et pour la première fois, il ne vous faisait plus peur.',
      'À 05:58, vous êtes arrivé au local technique. La silhouette s’est arrêtée devant la bâtie de la ligne 0. Vous avez fermé les yeux une seconde. Quand vous les avez rouverts, la pièce était tiède. Le téléphone noir ne sonnait pas.',
      'Vous remontez le couloir en portant la lampe torche basse. Le jour n’est pas encore levé. Le néon au-dessus du tableau de service grésille doucement.',
    ],
    interactions: [
      {
        id: 'fog',
        label: 'La buée sur le mur',
        sfx: 'whisper',
        text: [
          'Là où la buée portait son prénom, il ne reste qu’une main fine, posée à plat dans la peinture. La trace est presque sèche. On dirait que quelqu’un a dit au revoir sans bruit.',
          'Quand vous approchez la lampe, la main ne bouge pas. Le couloir, lui, ne s’éteint pas derrière vous.',
        ],
      },
      {
        id: 'roster',
        label: 'Le tableau de service',
        sfx: 'paper',
        text: [
          'Sur la ligne du poste 04, deux mots sont écrits dans une encre que vous n’avez pas posée : « Ronde faite ». L’écriture est droite, appliquée, un peu ancienne. Celle d’une femme qui a rempli des fiches toute sa vie.',
          'Vous passez le pouce sur les lettres. L’encre est déjà sèche et chaude.',
        ],
      },
      {
        id: 'lamp',
        label: 'La veilleuse du couloir',
        sfx: 'switch',
        text: [
          'La veilleuse ronde au-dessus des archives est restée allumée. D’habitude, elle clignote à cette heure-ci. Ce matin, elle éclaire le couloir d’une lumière régulière, presque douce.',
          'Dans son halo, la poussière monte lentement. Vous respirez sans sentir le froid de cave.',
        ],
      },
    ],
    prompt: 'Le couloir est calme. Le matin approche. Que faites-vous avant de partir ?',
    choices: [
      {
        id: 'trace',
        label: 'Tracer « Ronde faite » du doigt',
        sfx: 'paper',
        text: 'Vous posez l’index sur les deux mots et vous repassez les lettres, une à une, sans rien ajouter. La craie du tableau se dépose sur votre doigt. Vous prenez votre manteau sur la patère. Derrière vous, le couloir garde sa lumière allumée, comme on laisse une veilleuse à quelqu’un qui doit encore rentrer.',
      },
      {
        id: 'again',
        label: 'Refaire une dernière ronde',
        sfx: 'door',
        text: 'Vous poussez la porte de la salle des opérateurs. Vide. Le vestiaire. Vide. Le palier. Vide. Les archives. Vides. Chaque pièce est tiède à votre passage, et vous vérifiez chaque pièce, comme elle le faisait. Quand vous revenez dans le couloir, la veilleuse ne clignote toujours pas. Vous avez fait la ronde. Vous pouvez partir.',
      },
      {
        id: 'leave',
        label: 'Éteindre la veilleuse et sortir',
        sfx: 'switch',
        text: 'Vous appuyez sur l’interrupteur. La veilleuse s’éteint. Un pas plus loin, elle se rallume toute seule, sans bruit. Vous ne cherchez pas à comprendre. Vous prenez votre manteau et vous marchez vers l’ascenseur. Le couloir ne s’éteint pas derrière vous.',
      },
    ],
    closing: 'Vous ne l’avez pas fermée. Vous ne l’avez pas fuie. Vous l’avez écoutée. Cette nuit-là, Bellgrave a dormi.',
  },

  // ── v5.1 — épilogue de la 8e fin « LE DERNIER APPEL » ──────────────────────
  echo_zero: {
    ending: 'echo_zero',
    title: 'Le standard éteint',
    place: 'Centre 911 de Bellgrave — hall d’entrée, à l’aube',
    time: 'Lendemain, 06:04',
    intro: [
      'Vous avez quitté le local technique sans vous retourner. Dans le couloir, plus une ampoule ne grésille. La buée a séché sur le mur, et la main n’y revient pas.',
      'Le hall d’entrée est baigné par la lumière grise du matin. Derrière la baie vitrée, la pluie a cessé. Le comptoir de garde est vide, le badge de service posé dessus porte encore votre nom.',
      'Pour la première fois depuis votre arrivée, le bâtiment ne semble pas vous attendre. Il vous laisse partir. Il reste seulement quelques objets à regarder une dernière fois.',
    ],
    interactions: [
      {
        id: 'switchboard',
        label: 'L’ancien standard sous la bâche',
        sfx: 'switch',
        text: [
          'Sous la bâche, les fiches de l’ancien central manuel sont toutes débranchées. La ligne 0 n’y figure plus. À sa place, quelqu’un a glissé une fiche cartonnée avec un seul mot à l’encre bleue : « Répondu ».',
          'Vous passez le doigt dessus. Le carton est tiède, comme un combiné qu’on vient de reposer.',
        ],
      },
      {
        id: 'glass',
        label: 'La baie vitrée de l’accueil',
        sfx: 'drip',
        text: [
          'Sur la vitre, quelques gouttes de pluie glissent encore. Aucune trace de main, aucune buée. Dehors, un lampadaire s’éteint parce que le jour se lève, et non parce que quelqu’un l’a soufflé.',
          'Dans le reflet, vous êtes seul. C’est la première fois que votre reflet ne vous semble pas suivi.',
        ],
      },
      {
        id: 'badge',
        label: 'Votre badge sur le comptoir',
        sfx: 'paper',
        text: [
          'Le badge porte votre nom et la mention « Poste 04 — opérateur de nuit ». Vous le retournez. Au verso, une ligne a été ajoutée au stylo bille : « Ici le poste quatre. » L’écriture est la vôtre, un peu plus droite.',
          'Vous le laissez sur le comptoir. Il n’appartient plus à la ligne 0. Il appartient au matin.',
        ],
      },
    ],
    prompt: 'Le jour se lève sur Bellgrave. Que faites-vous de la ligne 0 avant de sortir ?',
    choices: [
      {
        id: 'leave_open',
        label: 'Laisser la porte du local ouverte',
        sfx: 'door',
        text: 'Vous remontez une dernière fois le couloir et vous poussez la porte du local technique en grand. Le téléphone noir est sur le capot, silencieux, le combiné posé à côté. Vous laissez la lumière allumée pour la femme de ménage de six heures. En redescendant, vous croisez Kessler dans l’escalier. Il vous demande si la nuit a été calme. Vous répondez : « Oui. La ligne a eu une réponse. » Il hoche la tête, et pour la première fois son stylo SUTURE reste dans sa poche.',
      },
      {
        id: 'call_ilya',
        label: 'Sortir avec Ilya et l’emmener prendre un café',
        sfx: 'click',
        text: 'Ilya vous attend près de la baie vitrée, les mains dans les poches. Dehors, la rue est mouillée et le jour monte entre les immeubles. Vous marchez jusqu’au bistrot du coin, celui qui ouvre à six heures. Ilya commande deux cafés et regarde la tasse comme s’il redécouvrait qu’un café peut être chaud sans qu’on ait besoin de le mériter. Vous restez là jusqu’à ce que le patron allume l’enseigne. Personne ne vous appelle.',
      },
      {
        id: 'erase',
        label: 'Effacer votre nom du tableau de service',
        sfx: 'chime',
        text: 'Vous entrez dans la salle des opérateurs, vous prenez la brosse et vous effacez votre ligne sur le tableau. Sous la poussière de craie, une phrase plus ancienne réapparaît, écrite par une standardiste il y a quinze ans : « La nuit, quelqu’un répond. » Vous laissez la phrase. Vous posez la brosse. Dans le couloir, la veilleuse s’éteint d’elle-même au lever du jour, et cette fois personne ne la rallume.',
      },
    ],
    closing: 'La ligne 0 ne sonnera plus. Ce n’est pas un silence vide : c’est un appel enfin terminé.',
  },
};
