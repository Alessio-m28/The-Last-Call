import type { CinematicDef } from '../core/types';

/**
 * v5.2 — LA NUIT BLANCHE : huit scènes inédites dans les huit pièces
 * existantes du centre (salle, couloir, bureau, surveillance, archives,
 * sanitaires, repos, technique). Les deux nouvelles pièces (cage, toit)
 * se découvrent en exploration et par leurs objets examinables.
 */
export const NIGHT7_CINEMATICS: Record<string, CinematicDef> = {
  n7_scene_reveil: {
    id: 'n7_scene_reveil',
    night: 7,
    title: '02:14 — LA NEIGE INTÉRIEURE',
    subtitle: 'Salle des opérateurs — poste 04',
    scenes: [
      {
        art: 'art/v3-switchboard.jpg',
        text: 'Vous ouvrez les yeux au poste 04. Le plafonnier est éteint. La salle est pourtant blanche : une neige fine tombe en diagonale, sans vent, comme si le plafond s’était changé en ciel.',
        fx: 'flicker',
        sfx: 'static',
      },
      {
        art: 'art/v3-switchboard.jpg',
        text: 'Sur les bureaux, les écrans affichent tous 02:14. Les chaises sont vides. La chaise d’Inès est poussée contre le mur ; la vôtre est encore chaude.',
        fx: 'scan',
      },
      {
        text: 'Sur le tableau blanc, à la place des consignes, une main a écrit à la craie : « LA NUIT BLANCHE N’EST PAS UNE NUIT. C’EST UNE LIGNE QUI ATTEND. »',
        sfx: 'step_concrete',
      },
      {
        text: 'Le téléphone du poste 04 vibre une fois. Pas la sonnerie d’appel : le petit tremblement du cadran quand une fiche se branche quelque part dans le bâtiment.',
        fx: 'glitch',
        sfx: 'switch',
      },
      {
        text: 'Vous décrochez. Une voix très ancienne, polie, dit : « Ici le standard. » Ce n’est pas un appel comme les autres. C’en est six.',
        tone: 'mono',
        sfx: 'dial',
      },
    ],
  },

  n7_scene_couloir: {
    id: 'n7_scene_couloir',
    night: 7,
    title: 'LE COULOIR BLANC',
    subtitle: 'Niveau 1 — circulation',
    scenes: [
      {
        art: 'art/menu.jpg',
        text: 'Le couloir est méconnaissable. La neige s’accumule contre les portes, en petites congères propres, sans salir le sol. Les néons grésillent au-dessus de vous comme des bougies.',
        fx: 'flicker',
        sfx: 'step_concrete',
      },
      {
        text: 'Le panneau des lignes n’affiche plus les numéros habituels. Il affiche quatre mots : « 04 — VOUS », « 11 — L’ENFANT », « 13 — LE TOIT », « 00 — LE STANDARD ».',
      },
      {
        text: 'Au fond du couloir, une porte que vous n’aviez jamais vue est entrouverte. Sur le battant, une plaque de tôle : « CAGE D’ESCALIER ». Derrière, on entend quelqu’un compter.',
        fx: 'whisper',
        sfx: 'whisper',
      },
      {
        text: 'Vous posez la main sur la poignée. Le métal est chaud, comme si on venait de s’y tenir. Les marches au-delà montent dans une lumière blanche.',
      },
    ],
  },

  n7_scene_bureau: {
    id: 'n7_scene_bureau',
    night: 7,
    title: 'LE BUREAU SANS SUPERVISEUR',
    subtitle: 'Bureau du superviseur — niveau 1',
    scenes: [
      {
        art: 'art/kessler.jpg',
        text: 'La porte du bureau s’ouvre sans résistance. Kessler n’est pas là. Son fauteuil est reculé, sa tasse est froide, et sur son bureau un cadre photo a été retourné.',
        fx: 'flicker',
      },
      {
        text: 'Vous remettez le cadre à l’endroit. La photo montre le centre 911 en 1974 : pas de poste 04, pas d’écrans. Seulement un standard de bois avec une vingtaine de fiches.',
      },
      {
        text: 'Dans le tiroir du haut, un manuel relié de toile grise : « STANDARD TÉLÉPHONIQUE — PROCÉDURE DE NUIT BLANCHE ». La couverture porte une tache de cire chaude.',
      },
      {
        text: 'Sur la dernière page, une phrase soulignée deux fois : « Le standard ne se rallume pas pour les morts. Il se rallume pour que les vivants arrêtent de faire semblant de ne pas entendre. »',
        tone: 'mono',
      },
      {
        text: 'Vous glissez le manuel dans votre poche. Derrière vous, quelqu’un referme doucement le tiroir que vous venez d’ouvrir.',
        fx: 'shake',
        sfx: 'close',
      },
    ],
  },

  n7_scene_surveillance: {
    id: 'n7_scene_surveillance',
    night: 7,
    title: 'CAMÉRA 03',
    subtitle: 'Salle de surveillance — niveau 1',
    scenes: [
      {
        art: 'art/v3-entity.jpg',
        text: 'Les moniteurs de surveillance sont tous gris, sauf un. La caméra 03 fixe la cage d’escalier. L’horodatage en bas de l’image indique « 14/03/2011 — 22:55 ».',
        fx: 'static',
        sfx: 'static',
      },
      {
        text: 'Sur l’écran, une femme en manteau descend les marches en tenant la main d’un enfant. Elle s’arrête au palier. Elle regarde droit dans la caméra, comme si elle voyait la pièce où vous êtes.',
      },
      {
        text: 'L’enfant lève la tête. Ce n’est pas vous. C’est un autre garçon, plus petit, avec un cartable trop grand. La femme dit : « Treize marches. Ne t’arrête pas à la douzième. »',
        fx: 'whisper',
      },
      {
        text: 'L’image saute. La caméra montre maintenant le toit : une antenne, un câble qui descend le long du mur, et dans la neige, une fiche de bakélite noire.',
        tone: 'mono',
      },
      {
        text: 'Vous reculez. Sur le moniteur principal, votre siège au poste 04 apparaît vide. La chaise est pourtant encore chaude sous vous.',
        fx: 'glitch',
      },
    ],
  },

  n7_scene_archives: {
    id: 'n7_scene_archives',
    night: 7,
    title: 'LE REGISTRE DE 1974',
    subtitle: 'Archives — niveau 1',
    scenes: [
      {
        art: 'art/switchboard.jpg',
        text: 'Les rayonnages des archives sont couverts de givre à l’intérieur des boîtes. Sur la table de consultation, un grand livre ouvert attend, relié de cuir noir.',
        fx: 'flicker',
        sfx: 'step_concrete',
      },
      {
        text: '« REGISTRE DU STANDARD — CENTRE 911 DE BELLGRAVE ». Les premières lignes datent du 3 janvier 1974. Chaque page est remplie d’une écriture fine, penchée, toujours la même : Mme Arnaud.',
      },
      {
        text: 'À la date du 14 mars 2011, une seule ligne : « 22:55 — Appel entrant, ligne 04 — Mme Vasseur. Renvoi demandé. Aucune ligne libre. Appel laissé en attente. »',
        tone: 'dark',
      },
      {
        text: 'En marge, plus tard, d’une autre main : « Facture réglée par SUTURE le 15/03/2011. Standard débranché. Client satisfait. »',
        fx: 'glitch',
      },
      {
        text: 'Vous tournez la page. Elle est presque vide. Seulement une ligne à l’encre fraîche : « 18/11/2026 — 02:14 — Appel entrant, ligne 00 — Poste 04 : Léo Vasseur. En attente de réponse. »',
      },
    ],
  },

  n7_scene_sanitaires: {
    id: 'n7_scene_sanitaires',
    night: 7,
    title: 'LE MIROIR SANS REFLET',
    subtitle: 'Sanitaires — aile ouest',
    scenes: [
      {
        art: 'art/mirror.jpg',
        text: 'L’eau des lavabos coule toute seule, tiède. Le miroir est embué sur toute sa surface, sauf au centre, où une main a essuyé un rectangle.',
        fx: 'flicker',
        sfx: 'drip',
      },
      {
        text: 'Vous vous penchez. Dans le miroir, il n’y a pas votre reflet. Il y a une pièce que vous ne connaissez pas : un standard de bois, vingt fiches, une chaise vide.',
      },
      {
        text: 'Derrière le standard, une horloge ronde indique 02:14. La neige tombe à l’intérieur de la pièce reflétée. Quelqu’un a posé une clé sur le comptoir.',
        fx: 'flicker',
      },
      {
        text: 'Vous passez la main sur la buée. Le reflet se trouble. Quand il redevient net, vous êtes dans le miroir, assis devant le standard. La chaise vide, elle, est restée de votre côté.',
        fx: 'glitch',
        sfx: 'whisper',
      },
    ],
  },

  n7_scene_repos: {
    id: 'n7_scene_repos',
    night: 7,
    title: 'LA PAUSE BLANCHE',
    subtitle: 'Salle de repos — niveau 1',
    scenes: [
      {
        art: 'art/ines.jpg',
        text: 'La salle de repos sent le café froid et la neige. La machine à café clignote sans afficher d’heure. Le canapé est recouvert d’une pellicule blanche, comme d’une nappe.',
        sfx: 'drip',
      },
      {
        text: 'Sur la table, deux tasses. L’une porte le nom d’Inès. L’autre est brûlante. Personne ne l’a remplie.',
      },
      {
        text: 'La photo de groupe au mur est revenue à sa place. Sur les visages, la neige a dessiné des masques blancs. Seul le vôtre est intact.',
        fx: 'whisper',
      },
      {
        text: 'Vous prenez la tasse chaude. Sous le fond, une capsule de plastique : « LIGNE 04 — NE PAS RACCROCHER — STANDARD 1974 ». La vapeur monte droit, sans trembler.',
        tone: 'mono',
        sfx: 'chime',
      },
      {
        text: 'Quand vous reposez la tasse, les deux tasses sont froides. Sur le canapé, la neige a pris la forme de quelqu’un qui vient de se lever.',
        fx: 'flicker',
      },
    ],
  },

  n7_scene_technique: {
    id: 'n7_scene_technique',
    night: 7,
    title: 'LE CÂBLE VERS LE CIEL',
    subtitle: 'Local technique — niveau −1',
    scenes: [
      {
        art: 'art/incident.jpg',
        text: 'Le local technique est glacial. La bâtie de raccordement est ouverte. Le câble de la ligne 0 n’y est plus : il a été désolidarisé proprement, et remonté dans une goulotte neuve.',
        fx: 'flicker',
        sfx: 'static',
      },
      {
        text: 'Vous suivez le câble du regard. Il passe dans le plafond, ressort dans le couloir, grimpe le long de la cage d’escalier. Quelqu’un l’a tiré vers le haut.',
      },
      {
        text: 'Sur l’établi, un plan du bâtiment annoté à la main. Un trait relie le local technique à la cage, puis à une pièce qui ne figure sur aucun plan officiel : « TOIT — STANDARD 13 ».',
        tone: 'mono',
      },
      {
        text: 'Une note épinglée : « Si la neige tombe à l’intérieur, le câble est encore bon. Rallumer au toit. Ne pas couper la ligne 00. » La signature est celle de Nora Vasseur.',
      },
      {
        text: 'Le câble vibre doucement. On dirait qu’on frappe à l’autre bout, très loin au-dessus de vous.',
        fx: 'shake',
        sfx: 'step_concrete',
      },
    ],
  },
};
