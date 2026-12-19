import type { CinematicDef } from '../core/types';

/**
 * Cinématiques de THE LAST CALL — NIGHTMARE CUT.
 * Chaque scène avance un fait. Le gore est marqué `gore: true` et peut être
 * désactivé dans les options. Les identifiants existants ne changent pas.
 */
export const CINEMATICS: Record<string, CinematicDef> = {
  prologue_2011: {
    id: 'prologue_2011',
    night: 0,
    title: '14 MARS 2011',
    subtitle: 'Résidence des Tilleuls — 23 h 41',
    scenes: [
      {
        art: 'art/v3-fire.jpg',
        text: 'Léo a six ans. Il est chez Mme Ferrand, au rez-de-chaussée. À 22 h 55, sa mère a appelé du centre 911 : « Descends chez la voisine. Ne raccroche pas. » Puis la ligne a coupé.',
      },
      {
        art: 'art/v3-fire.jpg',
        text: 'À 23 h 41, le bâtiment C tremble. La fenêtre de la cuisine devient orange. Léo compose le numéro écrit sur le carnet de sa mère : le 911.',
        fx: 'fire',
        sfx: 'fire',
      },
      {
        speaker: 'SYSTÈME',
        text: 'Votre appel est enregistré. Un opérateur va prendre votre communication.',
        tone: 'mono',
      },
      {
        speaker: 'LÉO',
        text: 'Il y a du feu. Ma mère est en haut. Elle a dit de sortir.',
      },
      {
        speaker: 'SYSTÈME',
        text: 'Veuillez patienter.',
        tone: 'mono',
        sfx: 'static',
      },
      {
        art: 'art/v3-mother.jpg',
        text: 'En haut de l’escalier, une silhouette se découpe dans la fumée. La peau des avant-bras a éclaté. Les cheveux ont fondu sur le front. Elle ne crie pas : elle tient la rampe et elle regarde Léo.',
        gore: true,
        fx: 'blood',
        tone: 'red',
      },
      {
        art: 'art/v3-fire.jpg',
        text: 'Léo attend. Il compte les secondes comme sa mère le lui a appris. Sa main brûle sur le combiné. Le sang sèche entre ses doigts et le plastique.',
        gore: true,
        fx: 'shake',
      },
      {
        text: 'À 23 h 41 min 10 s, il dit : « Tu peux raccrocher maintenant. » La machine répond : « Session ouverte. Le demandeur n’a pas raccroché. »',
        tone: 'mono',
        fx: 'whisper',
        sfx: 'heart',
      },
      {
        art: 'art/v3-fire.jpg',
        text: 'Les secours arrivent à 23 h 57. Nora Vasseur est morte dans la cage d’escalier. On doit retirer le téléphone des mains de l’enfant. Quinze ans plus tard, la ligne est encore ouverte. Et c’est lui qu’elle attend.',
        gore: true,
        tone: 'dark',
        fx: 'whisper',
      },
    ],
    effect: { clue: 'enfant_2011', stress: 6 },
  },

  n1_intro: {
    id: 'n1_intro',
    night: 1,
    title: 'FIRST SHIFT',
    subtitle: '12 novembre 2026 — 21 h 52',
    scenes: [
      {
        art: 'art/v3-menu.jpg',
        text: 'Il pleut sur Bellgrave. Le centre 911 est le seul bâtiment allumé de la rue. Trois étages, des vitres sales, une enseigne SUTURE.',
        fx: 'rain',
      },
      {
        text: 'Léo Vasseur a vingt et un ans. Il a besoin de l’argent. Il n’a pas d’autre raison de prendre ce poste. C’est ce qu’il se répète.',
      },
      {
        art: 'art/menu.jpg',
        text: 'Le hall sent le café froid et le désinfectant. Sur le tableau de service, le poste 04 est coché. Quelqu’un a ajouté au crayon : « ne pas laisser seul ».',
        tone: 'dark',
      },
      {
        text: 'Le badge porte son nom. La photo est déjà là. Elle a été prise il y a trois ans, dans un couloir qu’il ne reconnaît pas.',
        sfx: 'paper',
      },
      {
        speaker: 'R. KESSLER',
        text: 'Poste quatre. Première nuit. Vous répondez, vous notez, vous ne posez pas de questions.',
      },
      {
        text: 'Kessler lui tend un casque. Ses doigts sont glacés. Il évite de regarder la ligne 0 de la console 911.',
        tone: 'mono',
        fx: 'whisper',
      },
    ],
  },
  n1_outro: {
    id: 'n1_outro',
    night: 1,
    title: '05:58',
    subtitle: 'Fin de la première nuit',
    scenes: [
      {
        art: 'art/dawn.jpg',
        text: 'Le jour se lève. Les néons s’éteignent un par un. Dans le casque, le silence a une texture : un souffle très lent, comme quelqu’un qui attend qu’on raccroche.',
        fx: 'static',
      },
      {
        text: 'Léo rentre à pied. Son appartement est froid. Il dort jusqu’à midi et rêve d’un couloir blanc.',
      },
      {
        text: 'Sur son téléphone, un appel manqué à 04:12. Numéro inconnu. Durée : zéro seconde. Le haut-parleur est chaud.',
      },
      {
        text: 'Il efface la notification. Il ne sait pas encore que c’est le premier message.',
        tone: 'mono',
      },
    ],
  },

  n2_intro: {
    id: 'n2_intro',
    night: 2,
    title: 'UNKNOWN CALLER',
    subtitle: '13 novembre 2026 — 22 h 00',
    scenes: [
      {
        art: 'art/v3-menu.jpg',
        text: 'Deuxième nuit. Le badge fonctionne. Le couloir est plus sombre que dans son souvenir. Une ampoule sur trois est morte.',
      },
      {
        text: 'Son poste est réglé à sa hauteur. Une tasse propre l’attend. Le café est encore chaud. Personne n’est dans la salle.',
        sfx: 'drip',
      },
      {
        text: 'Les lignes 1 à 8 sont actives. La ligne 0 ne figure sur aucun plan. Elle est pourtant allumée.',
        tone: 'dark',
      },
      {
        speaker: 'SYSTÈME',
        text: 'RVA-6 — auto-test nocturne. Lignes 1 à 8 : opérationnelles. Ligne 0 : hors plan. Continuité assurée.',
        tone: 'mono',
        fx: 'scan',
      },
      {
        text: 'Quand Léo met le casque, il entend sa propre respiration avec une demi-seconde de retard.',
        fx: 'whisper',
        sfx: 'heart',
      },
    ],
  },
  n2_outro: {
    id: 'n2_outro',
    night: 2,
    title: '02:19',
    subtitle: 'Fin de la deuxième nuit',
    scenes: [
      {
        text: 'Léo ne quitte pas le centre. Il reste assis devant le téléphone silencieux. La bande de l’appel en boucle tourne dans sa tête : deux voix, une seule ligne.',
      },
      {
        art: 'art/v3-handset.jpg',
        text: 'Sur le combiné, une tache sombre qu’il n’avait pas vue. Elle est sèche. Elle a la forme d’une paume d’enfant.',
        gore: true,
        fx: 'blood',
      },
      {
        text: 'L’écran du poste s’allume seul. Un rapport est ouvert. Il porte sa signature. Il ne l’a pas écrit.',
        tone: 'mono',
      },
      {
        speaker: 'SYSTÈME',
        text: 'Rapport AT-44-08 validé. Aucune anomalie constatée.',
      },
      {
        text: 'Dans le couloir, une chaise racle le sol. Quand Léo sort, elle est encore en train de bouger.',
        sfx: 'metal',
        fx: 'shake',
      },
    ],
  },

  n3_intro: {
    id: 'n3_intro',
    night: 3,
    title: 'THE RECORDING',
    subtitle: '14 novembre 2026 — 01 h 10',
    scenes: [
      {
        art: 'art/v3-switchboard.jpg',
        text: 'Le badge ouvre le niveau −1. L’escalier sent la poussière chaude et le métal. Chaque marche craque deux fois : une fois sous le pied, une fois derrière.',
      },
      {
        text: 'Les archives n’ont pas de fenêtre. Des rayonnages jusqu’au plafond. Des bobines, des cartons, des années empilées.',
      },
      {
        text: 'Sur le terminal, un message clignote : « CONSULTATION LIBRE — 02:00 À 04:00 ». Il est 01:10. Personne ne lui a dit que les archives étaient ouvertes.',
        tone: 'mono',
      },
      {
        speaker: 'SYSTÈME',
        text: 'Archive vocale 11-44-08. Dernière consultation : 02/09/2026, 04:07. Opérateur : I. VOSS.',
      },
      {
        art: 'art/v3-handset.jpg',
        text: 'À côté du terminal, un combiné est posé sur une serviette. Le plastique est fendu. À l’intérieur, des cheveux courts et un ongle.',
        gore: true,
        fx: 'blood',
        sfx: 'drip',
      },
    ],
  },
  n3_outro: {
    id: 'n3_outro',
    night: 3,
    title: '04:03',
    subtitle: 'La ligne 0',
    scenes: [
      {
        art: 'art/v3-switchboard.jpg',
        text: 'À 04:03, la ligne 0 sonne. Pas la sonnerie du poste : un timbre mécanique, dans les murs, deux coups brefs et un long.',
        tone: 'red',
        sfx: 'ring',
      },
      {
        text: 'Léo décroche. La voix est basse, essoufflée, recouverte par un souffle.',
      },
      {
        speaker: 'I. VOSS',
        text: '… poste quatre. Vous êtes le nouveau. Ne dites rien. Elle écoute.',
      },
      {
        text: 'La communication coupe. Sur la console 911, la fiche 04 reste allumée. Le système a enregistré l’appel comme un appel interne.',
        tone: 'mono',
        fx: 'static',
      },
      {
        text: 'Léo reste devant la console 911 jusqu’au matin. La fiche 04 clignote encore. Sous le bureau, quelque chose gratte le sol en suivant le rythme.',
        fx: 'whisper',
      },
    ],
  },

  n4_intro: {
    id: 'n4_intro',
    night: 4,
    title: 'THE INCIDENT',
    subtitle: '15 novembre 2026 — 02 h 58',
    scenes: [
      {
        art: 'art/v3-menu.jpg',
        text: 'Quatrième nuit. Les autres opérateurs parlent bas. Sur le bureau de Kessler, une note : « de retour à 04:00 ». L’écriture tremble.',
      },
      {
        text: 'La salle sent le fer. Léo vérifie ses mains. Elles sont propres. L’odeur vient de la moquette.',
        fx: 'blood',
      },
      {
        art: 'art/incident.jpg',
        text: 'À 03:03, la console 911 s’allume de toute part. Toutes les lignes. Tous les postes. Les sonneries se superposent.',
        tone: 'red',
        sfx: 'alarm',
      },
      {
        speaker: 'SYSTÈME',
        text: 'Appels entrants simultanés. 24 lignes. 24 lignes. 24 lignes.',
      },
      {
        text: 'Sous la porte de la salle, une flaque sombre avance de quelques centimètres, puis s’arrête.',
        gore: true,
        fx: 'blood',
        sfx: 'drip',
      },
    ],
  },

  n4_rings: {
    id: 'n4_rings',
    night: 4,
    title: '03:03',
    subtitle: 'Toutes les lignes',
    scenes: [
      {
        art: 'art/incident.jpg',
        text: 'Les sonneries se superposent jusqu’à devenir une seule note continue. Les écrans affichent des numéros qui n’existent pas : 00, 00, 00.',
        tone: 'red',
        sfx: 'alarm',
        fx: ['shake', 'glitch'],
      },
      {
        text: 'Dans le couloir, les portes claquent. Une chaise tombe. Quand Léo se retourne, la salle est vide. Les casques sont encore chauds.',
        tone: 'red',
        fx: 'static',
      },
      {
        text: 'Sur chaque poste, le combiné est décroché. Sur chaque ligne, la même respiration. Elle est lente. Elle attend qu’on lui parle.',
        tone: 'mono',
        fx: 'scan',
        sfx: 'static',
      },
      {
        speaker: 'VOIX',
        text: 'Poste quatre. Vous êtes seul ?',
        tone: 'mono',
        fx: 'whisper',
      },
      {
        text: 'La ligne 0 sonne. Elle n’a pas de sonnerie. Elle fait le bruit d’un téléphone qu’on décroche dans une pièce vide. Puis le bruit d’une main qui se pose sur le micro.',
        tone: 'dark',
        sfx: 'heart',
      },
    ],
    effect: { flags: { after_incident: true }, stress: 12 },
  },

  n4_blood: {
    id: 'n4_blood',
    night: 4,
    title: 'CE QUI RESTE SUR LES MAINS',
    subtitle: '03 h 11 — après l’incident',
    scenes: [
      {
        art: 'art/v3-handset.jpg',
        text: 'Le combiné est glissant. Léo l’essuie sur sa manche. La tache revient. Elle n’est pas à lui : elle est tiède, et elle sent le cuivre.',
        gore: true,
        fx: 'blood',
        sfx: 'heart',
      },
      {
        text: 'Dans le couloir, une main a été traînée sur le mur. Cinq traces parallèles, du sol jusqu’à la porte du local technique. Le vernis est arraché sous les ongles.',
        gore: true,
        fx: 'blood',
      },
      {
        text: 'Léo n’a pas bougé. Pourtant, au bout du fil, sa propre voix répond à un appel qu’il n’a pas lancé.',
        speaker: 'VOIX DE LÉO',
        fx: 'static',
        sfx: 'whisper',
      },
      {
        speaker: 'VOIX DE LÉO',
        text: 'Centre 911 de Bellgrave, bonsoir. Il est encore trop tôt pour raccrocher.',
        fx: 'whisper',
      },
      {
        text: 'Il regarde ses lèvres dans l’écran noir du poste. Elles ont bougé une seconde avant les mots.',
        fx: 'shake',
        tone: 'red',
      },
    ],
    effect: { stress: 10, clue: 'voix_leo' },
  },

  n4_outro: {
    id: 'n4_outro',
    night: 4,
    title: 'NOBODY IS HERE',
    subtitle: 'Après l’incident',
    scenes: [
      {
        text: 'Léo reste au poste jusqu’à six heures. Personne ne revient. Les sonneries s’arrêtent une par une, comme si quelqu’un les débranchait.',
        fx: 'static',
      },
      {
        art: 'art/dawn.jpg',
        text: 'À 06:00, le bâtiment est vide. Les rapports se sont remplis seuls. Celui de Léo porte son nom, son écriture, et des phrases qu’il n’a pas dites.',
      },
      {
        speaker: 'SYSTÈME',
        text: 'Continuité de service maintenue. Prochaine session : ce soir, 22:00.',
      },
      {
        text: 'Au fond du couloir, une porte qu’il n’a jamais vue est entrouverte. Une lumière rouge clignote en dessous. La peinture du mur est chaude.',
        tone: 'mono',
        sfx: 'door',
      },
    ],
  },

  n5_intro: {
    id: 'n5_intro',
    night: 5,
    title: 'NOBODY IS HERE',
    subtitle: '16 novembre 2026 — 22 h 00',
    scenes: [
      {
        art: 'art/v3-menu.jpg',
        text: 'Le centre est vide. Pas désert : vide. Les manteaux ont disparu. Les tasses sont rangées. Tous les écrans affichent la même ligne : 0.',
      },
      {
        text: 'Sur le tableau de service, une seule ligne : « POSTE 04 — CONTINUITÉ ». En dessous, à la craie : « IL EST EN BAS ».',
        tone: 'dark',
      },
      {
        art: 'art/v3-switchboard.jpg',
        text: 'Dans les murs, le central bourdonne. Un bruit ancien, régulier. Léo pose la main sur la cloison. Le souffle s’arrête, puis reprend au même rythme que le sien.',
        sfx: 'heart',
      },
      {
        speaker: 'SYSTÈME',
        text: 'Bienvenue, opérateur 911. Aucun superviseur présent. Vous êtes prié de rester jusqu’à 06:00.',
      },
      {
        text: 'Dans le couloir, une silhouette attend, dos tourné. Elle ne bouge pas quand il avance. Elle est toujours à la même distance.',
        fx: ['whisper', 'specter'],
      },
    ],
  },
  n5_mirror: {
    id: 'n5_mirror',
    night: 5,
    title: 'LE MIROIR',
    subtitle: 'Sanitaires — 02 h 40',
    scenes: [
      {
        art: 'art/mirror.jpg',
        text: 'L’eau chaude fume. Le miroir se couvre de buée. Léo s’essuie le visage avec ses manches. Le robinet continue de couler tout seul.',
      },
      {
        text: 'Son reflet est là, immobile. Il a son visage. Il a sa fatigue. Il n’a pas sa respiration.',
        tone: 'mono',
        fx: 'static',
      },
      {
        art: 'art/v3-entity.jpg',
        text: 'Derrière lui, dans la buée, une forme se dessine : une tête penchée, une bouche trop large. Elle n’a pas de corps. Elle a seulement une voix d’enfant.',
        fx: 'static',
        sfx: 'scare',
        tone: 'red',
      },
      {
        speaker: 'VOIX',
        text: 'Ne raccroche pas.',
        fx: 'whisper',
      },
      {
        text: 'Léo recule. Le miroir reste froid. Sur le rebord du lavabo, cinq empreintes de doigts dans la poussière de savon. Elles pointent vers la porte.',
        gore: true,
      },
    ],
    effect: { stress: 10, clue: 'voix_leo' },
  },
  n5_outro: {
    id: 'n5_outro',
    night: 5,
    title: 'IL EST LÀ',
    subtitle: 'Local technique — 04 h 12',
    scenes: [
      {
        art: 'art/v3-switchboard.jpg',
        text: 'Ilya Voss est assis contre la bâtie. Il est maigre. Ses yeux sont ouverts. Ses mains sont posées à plat sur le sol, les paumes vers le haut.',
      },
      {
        text: 'Trois de ses doigts sont usés jusqu’à l’os. Le bout des autres forme des croûtes noires, à force de brancher et de débrancher les fiches. Il continue de bouger les mains dans le vide.',
        gore: true,
        fx: 'blood',
        sfx: 'bone',
      },
      {
        speaker: 'I. VOSS',
        text: '… ne pas raccrocher… elle attend… vous êtes là…',
      },
      {
        text: 'Derrière lui, la ligne 0 clignote. Une fiche porte une étiquette : 04. La sienne. Le fil qui en sort est chaud et bat comme une veine.',
        tone: 'red',
        sfx: 'heart',
      },
      {
        text: 'Ilya tourne la tête vers Léo. Ses lèvres forment un mot avant que sa voix ne l’atteigne : « Maman. »',
        fx: 'whisper',
      },
    ],
  },

  n6_intro: {
    id: 'n6_intro',
    night: 6,
    title: 'THE LAST CALL',
    subtitle: '17 novembre 2026 — 22 h 00',
    scenes: [
      {
        art: 'art/v3-switchboard.jpg',
        text: 'Dernière nuit. Le centre est chaud comme une machine qui tourne depuis des années. Les néons clignotent au rythme de la console 911.',
      },
      {
        text: 'Sur le poste 04, le téléphone est déjà décroché. La ligne est ouverte. Léo entend un souffle. Sous le souffle, une rue, des pompiers, une femme qui compte.',
        sfx: 'static',
      },
      {
        text: 'Il a tous les morceaux : l’enfant de 2011, la voix de Voss, le poste quatre, la phrase qui n’a jamais été dite.',
        tone: 'mono',
      },
      {
        speaker: 'SYSTÈME',
        text: 'Session 11-44-08 ouverte. Durée : 15 ans, 8 mois, 3 jours. En attente du demandeur initial.',
      },
      {
        text: 'Dans le couloir, la peinture se soulève par plaques. Dessous, le mur est noir de suie. Le bâtiment se souvient d’avoir brûlé.',
        fx: ['blood', 'flicker'],
      },
    ],
  },

  n6_corpse: {
    id: 'n6_corpse',
    night: 6,
    title: 'DERRIÈRE LA BÂTIE',
    subtitle: 'Local technique — 03 h 26',
    scenes: [
      {
        art: 'art/v3-mother.jpg',
        text: 'Derrière l’armoire, il y a un espace de la largeur d’un corps. Nora Vasseur est assise là. Sa peau est noire et fendue. Ses yeux sont ouverts et secs.',
        gore: true,
        fx: 'blood',
        tone: 'red',
        sfx: 'drip',
      },
      {
        text: 'Elle porte encore son badge du poste 04. Le plastique a fondu sur sa poitrine. Une main tient un jack, l’autre est posée sur le combiné noir.',
        gore: true,
      },
      {
        art: 'art/v3-handset.jpg',
        text: 'Le combiné est couvert de sang séché. Sur le cadran, un doigt d’enfant a laissé une trace. Le sang est plus récent que le corps.',
        gore: true,
        fx: 'blood',
      },
      {
        art: 'art/v3-switchboard.jpg',
        text: 'Ilya est assis un mètre plus loin. Ses doigts ont continué de brancher des fiches après sa mort. La bâtie est couverte de ses empreintes, jusqu’à la hauteur du visage.',
        gore: true,
        sfx: 'bone',
      },
      {
        speaker: 'VOIX',
        text: 'Vous êtes là ?',
        fx: 'whisper',
      },
      {
        text: 'Le téléphone noir sonne. La sonnerie sort du corps de Nora, pas du combiné.',
        tone: 'red',
        sfx: 'ring',
        fx: 'shake',
      },
    ],
    effect: { stress: 12, clue: 'nora_vasseur' },
  },

  n6_final: {
    id: 'n6_final',
    night: 6,
    title: 'LE DERNIER APPEL',
    subtitle: 'Local technique — 03 h 41',
    scenes: [
      {
        art: 'art/v3-switchboard.jpg',
        text: 'L’escalier du niveau −1 est éclairé par une seule lampe. En bas, la bâtie ouvre ses centaines de fiches comme une cage thoracique.',
      },
      {
        text: 'Ilya est debout contre le mur. Il tient ses mains contre lui. Ce qui reste de ses doigts laisse des traces sur sa chemise.',
        gore: true,
      },
      {
        text: 'Le téléphone noir est posé sur le capot. Il est décroché. À l’intérieur, une respiration d’enfant, très proche.',
        sfx: 'heart',
      },
      {
        text: 'Léo pose la main sur la fiche de la ligne 0. Le métal est tiède. Le temps se resserre autour de la bâtie. Il n’y aura pas de seconde prise.',
      },
      {
        speaker: 'VOIX',
        text: 'Allô ?',
        fx: 'whisper',
      },
      {
        speaker: 'VOIX',
        text: 'Vous êtes là ?',
        fx: 'whisper',
      },
    ],
  },

  n1_badge: {
    id: 'n1_badge',
    night: 1,
    title: 'LE BADGE',
    subtitle: 'Salle des opérateurs — 03 h 12',
    scenes: [
      {
        art: 'art/leo.jpg',
        text: 'La salle est vide. Léo retourne le badge sur le bureau. Sous le plastique, la photo a jauni comme si elle avait attendu quinze ans.',
        tone: 'dark',
      },
      {
        art: 'art/incident.jpg',
        text: 'La photo a été prise il y a trois ans. Pourtant, la salle des opérateurs est déjà là. Les quatre écrans sont déjà allumés. Le poste 04 est déjà là.',
        tone: 'dark',
        fx: 'scan',
      },
      {
        text: 'Sur l’image, un cinquième siège est occupé. Personne ne s’est assis là ce soir. La chemise est la même que la sienne.',
        fx: 'glitch',
        sfx: 'static',
      },
      {
        text: 'Léo frotte le plastique avec sa manche. Sous la poussière, une montre brille au poignet de l’homme. Elle indique 03 h 12. C’est l’heure exacte.',
        fx: ['glitch', 'scan'],
        sfx: 'heart',
      },
      {
        speaker: 'SYSTÈME',
        text: 'Badge 04 — identification confirmée. Bienvenue, opérateur 911.',
        tone: 'mono',
        fx: 'scan',
        sfx: 'lineon',
      },
      {
        text: 'Quand Léo remet le badge sur sa poitrine, la photo est redevenue celle d’il y a trois ans. Le cinquième siège est vide. La chaise, elle, est encore tournée.',
        tone: 'red',
        fx: 'flicker',
        sfx: 'heart',
      },
    ],
  },

  n2_loop: {
    id: 'n2_loop',
    night: 2,
    title: 'DEUX VOIX, UNE LIGNE',
    subtitle: 'Poste 04 — la bande en boucle',
    scenes: [
      {
        art: 'art/switchboard.jpg',
        text: 'La bande tourne. Deux voix, un seul souffle, et la ligne qui grésille derrière. Léo monte le volume jusqu’à sentir le vieux haut-parleur vibrer sous ses doigts.',
        tone: 'dark',
        sfx: 'static',
      },
      {
        speaker: 'VOIX A',
        text: 'Centre 911 de Bellgrave, bonsoir.',
        tone: 'mono',
        fx: 'scan',
      },
      {
        speaker: 'VOIX B',
        text: 'Centre 911 de Bellgrave, bonsoir.',
        tone: 'mono',
        fx: ['scan', 'glitch'],
        sfx: 'static',
      },
      {
        text: 'Les deux voix disent la même phrase. La seconde a une demi-seconde d’avance. Léo reconnaît la sienne.',
        fx: 'whisper',
        sfx: 'heart',
      },
      {
        speaker: 'VOIX DE LÉO',
        text: 'Ne quittez pas. Un opérateur va prendre votre communication.',
        tone: 'mono',
        fx: 'glitch',
        sfx: 'static',
      },
      {
        text: 'Dans le poste, Léo n’a pas encore ouvert la bouche. Le magnéto, lui, enregistre déjà le silence qui suit sa phrase. Le compteur tourne à l’envers.',
        tone: 'red',
        fx: ['static', 'scan'],
        sfx: 'heartfast',
      },
    ],
  },

  n3_tape: {
    id: 'n3_tape',
    night: 3,
    title: 'QUINZE ANS DE BOUCLE',
    subtitle: 'Archives — bobine 6',
    scenes: [
      {
        art: 'art/v3-fire.jpg',
        text: 'La bobine tourne. Ce n’est pas un enregistrement du centre 911 : c’est une pièce. Une cage d’escalier. Le feu qui mange la peinture.',
        tone: 'red',
        fx: 'fire',
        sfx: 'fire',
      },
      {
        speaker: 'LÉO',
        text: 'Allô ? Madame ? Il y a du feu. Ma mère est en haut.',
        tone: 'mono',
        fx: ['fire', 'scan'],
        sfx: 'static',
      },
      {
        speaker: 'SYSTÈME',
        text: 'Veuillez patienter.',
        tone: 'mono',
        fx: 'scan',
      },
      {
        text: 'L’enfant compte. Sa voix monte et descend avec la fumée. « Un… deux… trois… » À quatorze minutes, il dit : « Tu peux raccrocher maintenant. » La machine répond : « Session ouverte. Le demandeur n’a pas raccroché. »',
        tone: 'red',
        fx: 'fire',
        sfx: 'heart',
      },
      {
        text: 'La bobine continue. Derrière la voix de l’enfant, une autre voix reprend le compte. Elle est plus grave. Elle a vingt et un ans. Léo compte avec elle sans ouvrir la bouche.',
        tone: 'dark',
        fx: ['fire', 'whisper'],
        sfx: 'heart',
      },
      {
        art: 'art/v3-switchboard.jpg',
        text: 'Quand la bobine s’arrête, la salle est silencieuse. Sur le terminal, la durée affichée passe de 14:07 à 00:00, puis à 14:07 de nouveau. La ligne 0 vient de gagner une écoute.',
        tone: 'dark',
        fx: 'scan',
        sfx: 'static',
      },
    ],
  },

  n5_corridor: {
    id: 'n5_corridor',
    night: 5,
    title: 'LA MÊME DISTANCE',
    subtitle: 'Couloir — niveau 1',
    scenes: [
      {
        art: 'art/v3-menu.jpg',
        text: 'En sortant de la salle, les néons meurent un par un devant lui. À chaque pas, un tube claque et s’éteint. La porte du local technique recule au bout du couloir.',
        tone: 'dark',
        fx: 'flicker',
        sfx: 'switch',
      },
      {
        text: 'Il s’arrête. Elle aussi. Elle est là, dos tourné, à l’autre bout du couloir. Les épaules montent et descendent, très lentement. Il ne l’a pas entendue arriver.',
        tone: 'dark',
        fx: ['specter', 'flicker'],
      },
      {
        speaker: 'VOIX',
        text: 'Poste quatre. Vous êtes là ?',
        tone: 'mono',
        fx: ['specter', 'whisper'],
      },
      {
        text: 'Quand il avance, elle avance. Quand il recule, elle recule. La distance ne change pas. Sous ses pieds, le lino grince une demi-seconde après les siens.',
        fx: ['specter', 'static'],
        sfx: 'step',
      },
      {
        speaker: 'SYSTÈME',
        text: 'Continuité maintenue. Opérateur 04, avancez jusqu’au poste.',
        tone: 'mono',
        fx: ['specter', 'scan'],
        sfx: 'lineon',
      },
      {
        art: 'art/v3-entity.jpg',
        text: 'La silhouette tourne la tête. Juste assez pour qu’une bouche trop large se découpe dans le noir. Puis les néons se rallument tous ensemble. Le couloir est vide. Au sol, une trace de pas mouillés s’arrête devant la porte du local technique.',
        tone: 'red',
        fx: 'glitch',
        sfx: 'scare',
      },
    ],
  },

  n6_batie: {
    id: 'n6_batie',
    night: 6,
    title: 'LE CENTRAL S’ÉVEILLE',
    subtitle: 'Console 911 — niveau 1, 03 h 20',
    scenes: [
      {
        art: 'art/v3-switchboard.jpg',
        text: 'Sur la console 911, tous les voyants s’allument en même temps. Pas un appel : une seule lumière qui traverse les centaines de fiches, du niveau 1 jusqu’au sous-sol.',
        tone: 'red',
        fx: ['flicker', 'scan'],
        sfx: 'switch',
      },
      {
        text: 'Dans les murs, quelque chose inspire. Les fils vibrent. Les tiroirs du bureau de Kessler s’ouvrent un par un, comme si l’immeuble cherchait une main à serrer.',
        fx: ['static', 'shake'],
        sfx: 'metal',
      },
      {
        speaker: 'SYSTÈME',
        text: 'Session 11-44-08. Tous les postes sont occupés. Le vôtre reste libre.',
        tone: 'mono',
        fx: ['scan', 'glitch'],
        sfx: 'lineon',
      },
      {
        text: 'Léo pose la main sur la rampe de l’escalier du niveau −1. Le métal est tiède. Sous la peinture, la suie affleure. Le bâtiment se souvient d’avoir brûlé.',
        tone: 'dark',
        fx: 'whisper',
        sfx: 'heart',
      },
      {
        speaker: 'VOIX',
        text: 'Tu peux raccrocher maintenant.',
        tone: 'red',
        fx: ['glitch', 'shake'],
        sfx: 'whisper',
      },
      {
        art: 'art/v3-fire.jpg',
        text: 'Sur le combiné du poste 04, la petite lumière orange de la ligne 0 clignote au rythme d’un cœur. En bas, la bâtie ouvre ses fiches d’un seul coup, comme une cage thoracique.',
        tone: 'red',
        fx: ['fire', 'shake'],
        sfx: 'heart',
      },
    ],
  },

  // ── v4.1 — le passé de Léo et le rôle de SUTURE ──────────────────────────
  n3_suture: {
    id: 'n3_suture',
    night: 3,
    title: 'LA CELLULE DE CONTINUITÉ',
    subtitle: 'Archives — carton 11-44-08',
    scenes: [
      {
        art: 'art/v3-switchboard.jpg',
        text: 'Dans le carton 11-44-08, une chemise cartonnée que le registre ne mentionne pas. En haut, un tampon vert : SUTURE — CELLULE DE CONTINUITÉ. Date : 14 mars 2011.',
        fx: 'scan',
        sfx: 'paper',
      },
      {
        text: 'Une feuille de service, remplie à la main. 22 h 40 : cellule activée sur site. 23 h 41 : appel entrant, file 3. 23 h 41 min 10 s : session ouverte. 23 h 57 : secours engagés. 00 h 20 : intervalle scellé.',
        tone: 'mono',
        fx: 'scan',
      },
      {
        speaker: 'SYSTÈME',
        text: 'Opérateur de permanence : J. Ruel. Superviseur de site : R. Kessler, agent de continuité.',
        tone: 'mono',
        fx: ['scan', 'glitch'],
        sfx: 'static',
      },
      {
        art: 'art/incident.jpg',
        text: 'En marge, une note manuscrite de Kessler : « L’appel n’a pas été pris. Ne pas corriger la durée. Classer en incident technique. » La signature est ferme. Il avait trente-sept ans.',
        tone: 'dark',
        fx: 'static',
      },
      {
        text: 'Plus bas, une ligne dactylographiée : « Le demandeur est un mineur de six ans. Prévoir accompagnement psychologique. Éviter tout contact avec la famille. »',
        tone: 'dark',
        fx: 'whisper',
      },
      {
        speaker: 'J. RUEL',
        text: 'On ne répare pas un appel. On le range.',
        tone: 'mono',
        fx: ['glitch', 'whisper'],
        sfx: 'whisper',
      },
      {
        text: 'Léo referme la chemise. Sur la couverture, quelqu’un a ajouté au crayon, plus tard : « dossier rouvert 2026 — poste 04 ». Son nom n’y est pas. Son poste, si.',
        tone: 'red',
        fx: ['flicker', 'shake'],
        sfx: 'heart',
      },
    ],
    effect: { clue: 'suture_2011', stress: 5 },
  },

  n5_leo: {
    id: 'n5_leo',
    night: 5,
    title: 'L’ENFANT AU PALIER',
    subtitle: 'Local technique — 03 h 58',
    scenes: [
      {
        art: 'art/v3-fire.jpg',
        text: 'Léo est assis contre la bâtie. La main d’Ilya est à quelques centimètres de la sienne. Le souffle du central ralentit, puis prend le rythme d’un enfant qui compte.',
        fx: 'fire',
        sfx: 'heart',
      },
      {
        text: 'Il se souvient. Pas de l’incendie : du palier. Le carrelage froid sous ses pieds nus. Le téléphone de Mme Ferrand dans sa main, trop grand pour lui.',
        tone: 'mono',
        fx: ['static', 'scan'],
        sfx: 'static',
      },
      {
        text: 'En haut de l’escalier, sa mère tient la rampe. Elle ne crie pas. Elle dit : « Descends. Ne raccroche pas. »',
        tone: 'red',
        fx: ['fire', 'shake'],
        sfx: 'fire',
      },
      {
        art: 'art/v3-mother.jpg',
        text: 'Un homme en veste SUTURE est déjà en bas des marches. Un badge rond, un stylo tiède, un carton d’archives sous le bras. Il regarde sa montre. Il ne regarde pas le feu.',
        tone: 'dark',
        fx: 'scan',
      },
      {
        speaker: 'HOMME SUTURE',
        text: 'L’appel est en file. On gère.',
        tone: 'mono',
        fx: ['glitch', 'static'],
        sfx: 'static',
      },
      {
        text: 'Il prend le combiné des mains de l’enfant. Ses doigts sentent le café et le métal. L’enfant se souvient du badge : un rond vert, un matricule gratté, et trois lettres brodées : SUTURE.',
        tone: 'dark',
        fx: ['scan', 'whisper'],
        sfx: 'whisper',
      },
      {
        text: 'Quinze ans plus tard, dans le local technique, Léo ouvre les yeux. Ilya le regarde. Le téléphone noir n’a pas sonné. Sur la bâtie, une fiche porte une étiquette neuve : « 04 — CONTINUITÉ ».',
        tone: 'red',
        fx: ['flicker', 'glitch'],
        sfx: 'heart',
      },
    ],
    effect: { clue: 'badge_continuite', stress: 6 },
  },
};
