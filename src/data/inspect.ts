import type { Effect, GameState } from '../core/types';

export interface InspectView {
  /** Short label of the rotated face. */
  label: string;
  text: string;
  effect?: Effect;
}

export interface InspectTake {
  label: string;
  effect?: Effect;
}

export interface InspectDef {
  title: string;
  text: string;
  effect?: Effect;
  /** v4.3 — faces revealed by rotating the object in the inspection modal. */
  rotation?: InspectView[];
  /** v4.3 — the object can be taken; the hotspot is hidden once taken. */
  take?: InspectTake;
}

export const BASE: Record<string, InspectDef> = {
  registre: {
    title: 'Registre d’accueil',
    text: 'Un cahier à spirale, posé près de la badgeuse. Les dernières lignes sont écrites de la même main : « 12/11 — L. Vasseur — 21:58 ». En dessous, une signature plus ancienne, presque effacée : « 02/09 — I. Voss — 21:44 ». Personne n’a écrit son départ.',
    effect: { clue: 'voss_disparu' },
    rotation: [
      {
        label: 'Pages précédentes',
        text: 'Vous tournez les pages. Les arrivées se suivent, régulières, jusqu’au 2 septembre. Ce soir-là, la ligne de Voss est la dernière d’une page. La suivante commence directement au 4 septembre : personne n’a signé entre les deux.',
        effect: { stress: 2, note: 'Registre d’accueil : aucune ligne de sortie pour Ilya Voss. Le 3 septembre a été sauté.' },
      },
    ],
  },
  distrib: {
    title: 'Distributeur',
    text: 'Un distributeur de barres chocolatées. La vitre est sale. Le prix affiché date de 2019. Il y a une barre coincée dans la spirale, juste hors de portée. Vous ne la prendrez pas. Vous y penserez toute la nuit.',
  },
  sortie: {
    title: 'Sortie — rue Bellgrave',
    text: 'La porte vitrée donne sur la rue. Elle se verrouille automatiquement à 23:00 et ne se rouvre qu’à 06:00. Au-delà, les lampadaires, un arrêt de bus, une caméra qui clignote. Vous n’avez jamais eu aussi envie de sortir.',
  },
  poste_ines: {
    title: 'Poste 02 — Inès',
    text: 'Un poste rangé avec soin. Une tasse, un carnet couvert d’animaux dessinés, une liste de courses. Sur le bord de l’écran, un post-it : « Ne pas oublier de démissionner ». Il est écrit depuis longtemps : l’encre a pâli.',
    effect: { clue: 'ines_depart' },
  },
  poste_sonia: {
    title: 'Poste 03 — Sonia',
    text: 'Le poste est presque vide. Un badge retourné, un stylo, une feuille pliée en quatre. La feuille porte des mots recopiés au crayon : « le nouvel opérateur est l’appel ». Le reste a été arraché.',
    effect: { clue: 'sonia_carnet' },
    rotation: [
      {
        label: 'Tiroir du poste 03',
        text: 'Le tiroir ne contient qu’un rouleau de ruban adhésif et une photo d’identité au dos de laquelle Sonia a écrit : « Ne pas laisser la ligne 0 sans réponse. »',
        effect: { stress: 2, note: 'Tiroir du poste 03 : une photo d’identité annotée par Sonia sur la ligne 0.' },
      },
    ],
  },
  cafe: {
    title: 'Machine à café',
    text: 'La machine ronronne. Le réservoir est plein. Elle produit un café tiède, amer, qui a le goût de l’eau chaude. Vous en buvez une gorgée. C’est exactement ce que vous attendiez.',
  },
  cafe_repos: {
    title: 'Faire une pause',
    text: 'Vous vous servez un café. La salle de repos est silencieuse. Sur la table, un magazine de 2023. Sur le mur, une photo de groupe : sept personnes devant le centre. Il y a un visage caché par un rectangle blanc, découpé proprement.',
    effect: { stress: -8, flags: { took_break: true }, note: 'J’ai pris une pause. Le bâtiment a semblé m’attendre.' },
  },
  photo_repos: {
    title: 'Photographie au mur',
    text: 'Une femme d’une trentaine d’années, en uniforme d’opératrice, sourit devant l’ancien standard. Au dos : « Nora, 2009 ». Vous connaissez ce visage. Vous ne savez pas d’où. Vous avez la même photo dans un carton, chez vous, au-dessus de la notice du gaz.',
    effect: { clue: 'photo_mere', flags: { photo_seen: true } },
    rotation: [
      {
        label: 'Retourner la photographie',
        text: 'Au dos, sous la date, une autre main a ajouté au crayon : « Retirée du cadre le 15/03/2011. Remplacer par une photo de groupe. » Le rectangle blanc sur la photo de groupe a la taille exacte de ce cliché.',
        effect: { stress: 2, clue: 'photo_mere', note: 'La photo de Nora a été retirée du cadre au lendemain de l’incendie.' },
      },
    ],
  },
  casiers: {
    title: 'Casiers',
    text: 'Le casier 04 est ouvert. À l’intérieur, un manteau gris, une boîte de médicaments vide, un ticket de cantine. Une étiquette porte un autre nom : « VOSS ». Le manteau est encore tiède.',
    effect: { stress: 4 },
    rotation: [
      {
        label: 'Poche du manteau',
        text: 'Dans la poche intérieure, un ticket de métro daté du 3 septembre, jamais validé, et un carré de papier plié en huit. Une phrase au stylo : « Maëlle — chambre 12 — appeler à 21 h. »',
        effect: { stress: 3, note: 'Poche du manteau de Voss : un ticket de métro du 3 septembre jamais validé et le numéro d’une chambre d’hôpital.' },
      },
    ],
  },
  miroir: {
    title: 'Miroir des sanitaires',
    text: 'Le miroir est piqué par l’humidité. Votre reflet a l’air plus fatigué que vous. Vous passez la main sur le verre. Il est froid. Derrière vous, une cabine est entrouverte. Vous ne l’avez pas entendue s’ouvrir.',
  },
  robinet: {
    title: 'Robinet',
    text: 'L’eau chaude met longtemps à venir. Quand elle arrive, elle sent le métal. Dans le fond du lavabo, une fine pellicule grise, comme de la poussière de charbon.',
  },
  cabine: {
    title: 'Cabine',
    text: 'La porte n’est pas fermée. La cabine est vide. Sur le mur, quelqu’un a écrit au stylo : « ELLE A DIT DE NE PAS RACCROCHER ». L’écriture est celle d’un adulte, appliquée, avec de la hâte.',
    effect: { stress: 3 },
  },
  badge: {
    title: 'Badge posé sur le bureau',
    text: 'Un badge SUTURE avec la photo d’un homme d’environ quarante ans. Le nom est effacé, mais le matricule est encore lisible : 04085. Vous le retournez. Au dos, au feutre : « SI TU LIS CA, NE PRENDS PAS LE POSTE. »',
    effect: { stress: 5, clue: 'voss_disparu' },
    rotation: [
      {
        label: 'Puce magnétique',
        text: 'La puce est fendue sur toute sa largeur. Une étiquette de service dit : « Accès local technique — suspendu le 03/09/2026 à 04:12 ». L’heure est la même que celle du dernier appel de Voss.',
        effect: { stress: 3, clue: 'voss_disparu', note: 'Badge de Voss : accès local technique suspendu à 04:12 le 3 septembre.' },
      },
    ],
    take: {
      label: 'Emporter le badge',
      effect: { clue: 'voss_disparu', note: 'J’ai emporté le badge de Voss, matricule 04085.' },
    },
  },
  banc: {
    title: 'Banc',
    text: 'Un banc de vestiaire, deux agrafes, une vieille revue. Sous le banc, une tache sombre qui ressemble à du café. Le néon au-dessus de vous grésille avec une régularité presque humaine.',
  },
  urgence: {
    title: 'Sortie de secours',
    text: 'Une porte lourde, peinte en vert. Elle donne sur une cage d’escalier qui descend vers la rue. Le voyant est rouge. En dessous, une étiquette : « NE PAS OUVRIR — PRESSION DU BÂTIMENT ».',
    effect: { stress: 2 },
  },
  lampe_archives: {
    title: 'Lampe de bureau',
    text: 'Une lampe d’archiviste, orientée vers le terminal. Elle éclaire un cercle de poussière. Dans le halo, des grains de poussière tombent sans fin, alors que la pièce est fermée. Vous soufflez dessus. Ils continuent de tomber.',
  },
  nid: {
    title: 'Chaise et couverture',
    text: 'Une chaise pliante, une couverture de survie, trois bouteilles d’eau, un bol. Quelqu’un a vécu ici. Sur le sol, des mots griffonnés à même le béton : « IL PARLE AVEC MA VOIX ».',
    effect: { stress: 6, flags: { saw_nest: true } },
  },
  breaker: {
    title: 'Tableau électrique',
    text: 'Les disjoncteurs sont étiquetés au feutre. Le circuit « LIGNE 0 » porte un collant rouge. Le levier est en position haute, mais le câble qui en sort est froid. À côté, un compteur mécanique tourne encore. Il n’est relié à rien.',
    effect: { stress: 3 },
  },
  trunk: {
    title: 'Bâtie de raccordement',
    text: 'Une armoire de bois et de métal, plus ancienne que le bâtiment. Des centaines de fiches et de jacks. Une étiquette manuscrite : « 0 — CENTRAL — NE PAS DÉBRANCHER ». Le téléphone noir est posé sur le capot, décroché. Une voix en sort, très faible : « vous êtes là ? »',
    effect: { stress: 8, clue: 'ligne_0' },
  },
  poste_surv: {
    title: 'Poste secondaire',
    text: 'Un poste d’écoute avec un casque. Le câble est coupé proprement. Sur l’écran, une liste de lignes défile en boucle : 01, 02, 03, 04, 0. La dernière ligne clignote. Le clavier est couvert de poussière, sauf une touche : 0.',
  },
  empty_chair: {
    title: 'Chaise vide',
    text: 'La chaise d’Inès est renversée. Son casque est encore sur le bureau, le fil tendu vers le couloir. Sur l’écran, un appel est en cours : durée 00:00. La ligne est ouverte, mais il n’y a personne.',
    effect: { stress: 6 },
  },
  verrou: {
    title: 'Porte scellée',
    text: 'Un joint de mousse a été appliqué autour de la porte, par l’extérieur. Une étiquette SUTURE : « ZONE EN MAINTENANCE — NE PAS OUVRIR ». Vous entendez un ventilateur derrière. Et, plus loin, une sonnerie.',
    effect: { stress: 2 },
  },
  sang_couloir: {
    title: 'Traînée dans le couloir',
    text: 'Une traînée sombre part de la salle des opérateurs et descend vers le niveau −1. Elle passe sous la porte du local technique. Le bord est sec et craquelé. Le centre est encore humide. L’odeur est celle du cuivre chaud.',
    effect: { stress: 7, clue: 'sang_ligne', flags: { saw_sang: true } },
  },
  main_poignee: {
    title: 'Poignée de porte',
    text: 'Une main a serré la poignée. Le sang a séché entre les doigts et sur le métal. La main est trop petite pour être celle d’un adulte. Sous la poignée, à hauteur d’enfant, quelqu’un a écrit avec le pouce : « NE RACCROCHE PAS ».',
    effect: { stress: 8, clue: 'mains_nora', flags: { saw_main: true } },
  },
  corps_ilya: {
    title: 'Ce qui reste d’Ilya',
    text: 'Ilya est assis contre la bâtie, les yeux ouverts. Ses doigts sont usés jusqu’à l’os à force de composer un numéro sur le béton. Le sang a séché en arabesques sous ses mains. Sa poitrine se soulève encore. Sa bouche forme un mot sans son : « allô ».',
    effect: { stress: 12, clue: 'corps_ilya', flags: { ilya_body_seen: true } },
  },
  corps_nora: {
    title: 'La femme de l’escalier',
    text: 'Le corps est assis au palier, le dos contre le mur. La peau du visage est noire et fendue. La main droite tient encore le combiné du téléphone de palier. Les doigts ont fondu dans le plastique. Quand vous reculez, le combiné grésille.',
    effect: { stress: 10, clue: 'mains_nora', flags: { nora_body_seen: true } },
  },
  entite: {
    title: 'La silhouette',
    text: 'Une forme pâle se tient au bout du couloir, sous le néon mort. Elle est trop grande. Son visage est large comme un écran, et ses yeux sont deux trous noirs. Elle ne bouge pas tant que vous la regardez. Elle est plus près quand vous clignez des yeux.',
    effect: { stress: 14, clue: 'visage_static', flags: { entity_seen: true } },
  },
  // ── v4.3 — LE MONDE VIVANT : objets des nouvelles pièces ──────────────────
  tiroir_bureau: {
    title: 'Tiroir du bureau',
    text: 'Le tiroir principal du bureau s’ouvre avec un claquement sec. Des chemises cartonnées, une agrafeuse, un tube de colle vide. Sur la première chemise, une étiquette : « Continuité — à ne pas archiver ».',
    effect: { stress: 1, note: 'Tiroir du bureau : des chemises « Continuité » que Kessler ne veut pas archiver.' },
    rotation: [
      {
        label: 'Sous les chemises',
        text: 'Trois reçus d’hôtel glissés sous les chemises. Même établissement, même nuit : hôtel des Tilleuls, 14 mars 2011. Le nom porté sur la note est celui de R. Kessler.',
        effect: { stress: 3, note: 'Sous les chemises du bureau : trois reçus de l’hôtel des Tilleuls, nuit du 14 mars 2011, au nom de R. Kessler.' },
      },
      {
        label: 'Fond du tiroir',
        text: 'Au fond, un ticket de caisse agrafé à une note de frais. « Essence — trajet Bellgrave / Tilleuls — 15/03/2011 — 04:30 ». Le stylo a appuyé si fort que le papier s’est déchiré.',
        effect: { stress: 2, flags: { tiroir_fond: true }, note: 'Fond du tiroir du bureau : une note d’essence du 15 mars 2011, 04:30, trajet Bellgrave–Tilleuls.' },
      },
    ],
  },
  casier_voss: {
    title: 'Casier 04 — I. Voss',
    text: 'Un casier en métal peint, porte entrebâillée. L’étiquette « VOSS » a été grattée au couteau. À l’intérieur, aucun manteau : un cintre vide, une odeur de cuir mouillé, et un carré plus clair sur la tôle, là où quelque chose était collé.',
    effect: { stress: 2, flags: { casier_voss_seen: true }, note: 'Le casier de Voss a été vidé à la hâte : il reste un cintre vide et une étiquette grattée.' },
    rotation: [
      {
        label: 'Derrière la porte',
        text: 'Une enveloppe est collée à l’intérieur de la porte, avec du ruban de masquage. Elle porte le cachet RH et la mention « Démission — à signer ». La lettre n’est pas signée. Un post-it RH est agrafé : « Ne pas clôturer tant que le poste 04 n’est pas pourvu. »',
        effect: { clue: 'vestiaire_voss', doc: 'lettre_demission_voss', stress: 4, note: 'Derrière la porte du casier 04 : une lettre de démission non signée et un ordre de ne pas clôturer le dossier.' },
      },
      {
        label: 'Grille d’aération',
        text: 'La grille du casier est tordue de l’intérieur. Derrière, le mur sonne creux. Quelque chose a été poussé dans la gaine : une boucle de ceinture, un bouton de manchette, trois pièces de monnaie. Pas de sang.',
        effect: { stress: 3, note: 'Gaine derrière le casier 04 : une boucle de ceinture, un bouton de manchette et trois pièces.' },
      },
    ],
  },
  boite_lettres: {
    title: 'Boîte aux lettres interne',
    text: 'Un panneau de bois verni avec douze cases vitrées, chacune portant un numéro de poste. La plupart sont vides. La case 04 contient une enveloppe kraft, pliée en deux, avec une écriture que vous connaissez déjà pour l’avoir vue sur un badge.',
    effect: { stress: 2, note: 'Boîte aux lettres interne : une enveloppe attend dans la case du poste 04.' },
    rotation: [
      {
        label: 'Ouvrir la case 04',
        text: 'La serrure de la case 04 n’est plus qu’un trou. L’enveloppe porte : « Poste 04 — occupant actuel — personnel ». Elle n’a pas de timbre. Elle a été déposée à la main, récemment : le papier n’a pas pris l’humidité de la pièce.',
        effect: { stress: 2, flags: { lettre_case_ouverte: true }, note: 'La lettre interne du poste 04 a été déposée à la main, sans timbre.' },
      },
      {
        label: 'Cases voisines',
        text: 'La case du poste 02 contient un prospectus de mutuelle. Celle du poste 03, un rappel de rendez-vous chez le dentiste. Toutes les autres portent la même étiquette jaunie : « Occupant — ne pas distribuer ».',
        effect: { stress: 1 },
      },
    ],
    take: {
      label: 'Prendre la lettre interne',
      effect: { doc: 'lettre_interne', note: 'J’ai pris la lettre interne adressée à l’occupant du poste 04.' },
    },
  },
  baie_palier: {
    title: 'Baie vitrée du palier',
    text: 'Une grande vitre intérieure donne sur la cage d’ascenseur. Derrière, les câbles montent et descendent dans le noir. Une ampoule nue éclaire le fond de la gaine, tout en bas, à un niveau qui ne figure sur aucun plan.',
    effect: { stress: 1, flags: { baie_palier_seen: true }, note: 'La cage d’ascenseur descend plus bas que le niveau −2.' },
    rotation: [
      {
        label: 'Reflet dans la vitre',
        text: 'Vous vous penchez pour regarder en bas. Dans le reflet, la cabine de l’ascenseur est ouverte derrière vous. Elle est vide, éclairée, et la grille tremble doucement. Quand vous vous retournez, les portes sont closes.',
        effect: { stress: 4, note: 'Dans le reflet de la baie du palier, la cabine d’ascenseur était ouverte derrière moi.' },
      },
    ],
  },
  ascenseur: {
    title: 'Ascenseur — palier du 1er',
    text: 'Deux portes en acier brossé, sans hublot. L’afficheur au-dessus indique « −2 » en chiffres rouges. Un ruban adhésif SUTURE barre le bouton du sous-sol : « NIVEAU CONDAMNÉ — 2011 ». La cabine vibre pourtant, comme si quelqu’un appelait depuis le bas.',
    effect: { stress: 2, flags: { ascenseur_seen: true }, note: 'L’ascenseur du palier affiche le niveau −2, condamné depuis 2011.' },
    rotation: [
      {
        label: 'Bouton d’appel',
        text: 'Le bouton d’appel s’allume sous votre doigt, puis s’éteint. Vous n’avez pas appuyé. L’afficheur passe de « −2 » à « 14 » et revient à « −2 ». Un carillon étouffé résonne dans la gaine, très loin en dessous.',
        effect: { clue: 'ascenseur_boucle', stress: 3, note: 'Le bouton d’appel de l’ascenseur s’allume seul ; l’afficheur indique −2 puis 14.' },
      },
      {
        label: 'Grille du monte-charge',
        text: 'Sur le côté, une grille de service donne sur le monte-charge. Un plateau est bloqué à mi-hauteur, chargé de cartons poussiéreux. Sur le plus proche, une étiquette : « RVA-6 — 14/03/2011 — NE PAS OUVRIR ».',
        effect: { stress: 2, note: 'Monte-charge du palier : des cartons RVA-6 datés du 14 mars 2011 sont bloqués dans la gaine.' },
      },
    ],
  },
  magneto: {
    title: 'Magnétoscope',
    text: 'Un magnétoscope professionnel posé sur un chariot, dans un angle de la réserve. Sa diode rouge est allumée. Le câble d’alimentation pend, débranché, et pourtant les bobines tournent au ralenti. Une cassette est engagée dans la fente.',
    effect: { stress: 3, flags: { magneto_open: true }, note: 'Le magnétoscope de la réserve tourne sans être branché.' },
    rotation: [
      {
        label: 'Compteur',
        text: 'Le compteur numérique est bloqué sur « 14:03 ». Il ne clignote pas. Vous approchez l’oreille : la bande tourne, et une voix d’enfant répète très loin « allô… allô… ». Le son ne sort pas des haut-parleurs.',
        effect: { clue: 'magneto_2011', stress: 4, note: 'Compteur du magnétoscope bloqué sur 14:03 ; la bande contient l’appel de 2011.' },
      },
      {
        label: 'Arrière de l’appareil',
        text: 'À l’arrière, un câble coaxial blindé remonte le long du mur et disparaît dans une gaine marquée « LIGNE 0 ». Une étiquette d’entretien : « RVA-6 — lecture seule — ne pas rembobiner ».',
        effect: { stress: 2, note: 'Le magnétoscope de la réserve est relié à la ligne 0 par un coaxial blindé.' },
      },
    ],
  },
  cassette_2011: {
    title: 'Cassette 11-44-08',
    text: 'Une cassette VHS sombre, coincée à moitié dans la fente du magnétoscope. L’étiquette manuscrite indique « 11-44-08 — 14/03/2011 — RVA-6 ». La bande est encore chaude. Elle sent le plastique brûlé.',
    effect: { stress: 2, note: 'Cassette 11-44-08 dans le magnétoscope : la bande est encore chaude.' },
    rotation: [
      {
        label: 'Étiquette',
        text: 'Sous l’étiquette principale, une seconde étiquette plus ancienne : « Bobine 6 — face B — 14 min 03 ». Le compte correspond exactement aux quatorze minutes manquantes du registre de 2011.',
        effect: { clue: 'magneto_2011', stress: 2, flags: { cassette_lue: true }, note: 'Cassette 11-44-08 : bobine 6 face B, 14 min 03, les quatorze minutes manquantes du registre.' },
      },
    ],
    take: {
      label: 'Emporter la cassette',
      effect: { recording: 'rec_magneto_2011', clue: 'magneto_2011', note: 'J’ai emporté la cassette 11-44-08 : elle est dans mes bandes.' },
    },
  },
  classeurs_sous_sol: {
    title: 'Classeurs de la réserve',
    text: 'Trois classeurs à levier, debout sur une étagère, la tranche couverte de poussière. Ils portent le même titre doré : « Central manuel de Bellgrave — registres de sessions ». Le classeur de 2011 est ouvert sur une page cornée.',
    effect: { stress: 1, note: 'Classeurs de la réserve : les registres des sessions de l’ancien central.' },
    rotation: [
      {
        label: 'Chemise 1974–1998',
        text: 'Chaque page porte la même mention recopiée à la main : « session ouverte ». Certaines lignes sont barrées, d’autres prolongées jusqu’en 2026. En marge, une écriture que vous connaissez : « Ce n’est pas un central. C’est une mémoire. »',
        effect: { stress: 3, note: 'Registres de la réserve : des sessions ouvertes de 1974 à 2026, annotées par Voss.' },
      },
    ],
  },
  postit_poste: {
    title: 'Post-it apparu sur le poste 04',
    text: 'Un post-it jaune est collé sur le bord du moniteur du poste 04. Vous ne l’avez pas mis là. L’écriture est penchée, rapide : « Ne pas laisser la ligne 0 sans réponse. — I. » Le papier est encore tiède.',
    effect: { clue: 'postit_manquant', stress: 3, flags: { postit_read: true }, note: 'Un post-it est apparu sur le poste 04 : « Ne pas laisser la ligne 0 sans réponse. — I. »' },
    rotation: [
      {
        label: 'Retourner le post-it',
        text: 'Au verso, la même encre a écrit : « Elle était là avant vous. Elle attend qu’on lui réponde. » Sous la phrase, un numéro gratté : 0.',
        effect: { stress: 2, note: 'Au verso du post-it : « Elle était là avant vous. Elle attend qu’on lui réponde. »' },
      },
    ],
    take: {
      label: 'Emporter le post-it',
      effect: { flags: { postit_taken: true }, note: 'J’ai décollé le post-it du poste 04 et je l’ai collé dans mon carnet.' },
    },
  },
  // ── v4.4 — LA PRÉSENCE : accès renforcé après avoir lu les signes ──────────
  trace_veilleuse: {
    title: 'Trace froide — la veilleuse',
    text: 'Sur le mur du couloir, à hauteur d’épaule, une buée nette dessine une main fine posée à plat. L’air autour est glacé alors que le néon grésille. Dans la buée, un doigt a écrit lentement, de gauche à droite : « NORA ».',
    effect: {
      clue: 'veilleuse_nom',
      flags: { presence_observed: true, presence_trace_read: true },
      stress: -2,
      note: 'La trace froide du couloir porte un prénom : Nora. La silhouette veille sur le centre ; elle n’est pas là pour prendre ma place.',
    },
  },
};

const LATE: Record<string, InspectDef> = {
  miroir: {
    title: 'Miroir',
    text: 'Vous vous regardez. Votre reflet est fatigué. Il cligne des yeux une demi-seconde après vous. Vous reculez. Il reste immobile. Vous vous penchez. Il parle, mais vous n’entendez rien. Vous lisez sur ses lèvres : « Ne raccroche pas. »',
    effect: { stress: 9, flags: { mirror_seen: true }, clue: 'voix_leo' },
  },
  poste_surv_late: {
    title: 'Poste secondaire',
    text: 'L’écran affiche une liste d’opérateurs. Quatre noms, barrés un par un. Le dernier est le vôtre, avec la mention : « RÉSONANCE 100 % — SESSION PRÊTE ». Le clavier clignote. Une touche pulse : ENTRÉE.',
    effect: { stress: 8, flags: { resonance_seen: true } },
  },
  trunk_late: {
    title: 'Ligne 0',
    text: 'Le téléphone noir sonne. Ce n’est pas une sonnerie électrique : c’est le timbre mécanique d’un central des années soixante-dix, deux coups brefs, un long. Vous savez, sans savoir comment, que le troisième coup est pour vous.',
    effect: { stress: 6, flags: { finale_ready: true } },
  },
};

export function getInspect(id: string, state: GameState): InspectDef {
  // v5.2 — objets examinables de la nuit 7 (cage d'escalier et toit).
  if (id === 'n7_cage_marches') {
    return {
      title: 'Marches de la cage d’escalier',
      text: 'Vous posez le pied sur la première marche. Elle est tiède. Vous comptez : une, deux, trois… À la douzième, la cage continue pourtant vers le haut. Une treizième marche est apparue, recouverte d’une fine couche de neige qui ne fond pas. Au-dessus, le palier du standard ; plus haut encore, la porte du toit.',
      effect: {
        flags: { n7_cage_marches_seen: true },
        standard: 1,
        note: 'La cage d’escalier compte treize marches depuis la nuit blanche. La treizième mène au toit et au standard.',
      },
    };
  }
  if (id === 'n7_toit_antenne') {
    return {
      title: 'La fiche du standard sous la neige',
      text: 'Au pied de l’antenne, la neige a reculé autour d’une fiche de bakélite noire, gravée « STANDARD 13 — LIGNE 00 ». Six logements attendent une clé. Le câble qui la relie descend le long de la cage d’escalier jusqu’au local technique. Vous posez la main dessus : elle est chaude, et quelque part en dessous, toutes les lignes du centre frémissent.',
      effect: {
        flags: { n7_toit_antenne: true },
        standard: 1,
        note: 'La fiche du standard 13 est intacte sur le toit. Six logements attendent la clé pour rallumer les lignes.',
      },
    };
  }
  if (state.night >= 5) {
    if (id === 'miroir') return LATE.miroir;
    if (id === 'poste_surv') return LATE.poste_surv_late;
    if (id === 'trunk') return LATE.trunk_late;
  }
  if (id === 'registre' && state.night >= 4) {
    return {
      title: 'Registre d’accueil',
      text: 'Le cahier est ouvert à la page de votre arrivée. Sous votre signature, une nouvelle ligne a été ajoutée : « 04:12 — L. Vasseur — sortie ». Ce n’est pas votre écriture. Vous n’êtes pas sorti.',
      effect: { stress: 7, clue: 'voix_leo' },
    };
  }
  if (id === 'poste_ines' && state.flags.ines_in_line) {
    return {
      title: 'Poste 02 — Inès',
      text: 'Le poste est éteint. Le casque est encore branché. Dans le haut-parleur, une voix très faible répète votre nom. Vous coupez le son. La voix continue dans votre tête.',
      effect: { stress: 6 },
    };
  }
  if (id === 'poste_ines' && state.flags.ines_waiting) {
    return {
      title: 'Poste 02 — Inès',
      text: 'Le poste est vide. La tasse d’Inès est renversée, le café a séché sur le clavier. Sur le post-it, elle a écrit : « Je reviens. » La ligne 05 est ouverte.',
      effect: { stress: 4 },
    };
  }
  if (id === 'poste_ines' && state.flags.ines_sent_away) {
    return {
      title: 'Poste 02 — Inès',
      text: 'Le poste est rangé. La tasse est lavée. Sur le post-it, une nouvelle ligne : « Appelle-moi. » Vous ne savez pas quand elle l’a écrite.',
      effect: { stress: 2 },
    };
  }
  if (id === 'poste_sonia' && (state.flags.sonia_ally || state.flags.sonia_page)) {
    return {
      title: 'Poste 03 — Sonia',
      text: 'Le poste est vide. La feuille pliée a disparu. À sa place, un carnet à couverture de toile, ouvert à une page où votre nom est entouré. En dessous : « La place attend une voix. »',
      effect: { stress: 4 },
    };
  }
  if (id === 'photo_repos' && state.flags.photo_seen) {
    return {
      title: 'Photographie au mur',
      text: 'L’emplacement de la photo est vide. Un rectangle plus clair sur le mur. Vous l’avez prise. Le mur a l’air d’attendre qu’on le remplisse.',
      effect: { stress: 2, clue: 'photo_mere' },
    };
  }
  if (id === 'cafe_repos' && state.flags.took_break) {
    return {
      title: 'Faire une pause',
      text: 'Votre tasse est encore là. Le café a refroidi. La photo de groupe est tombée derrière la machine. Vous ne la ramassez pas.',
      effect: { stress: 1 },
    };
  }
  if (id === 'nid' && state.flags.ilya_trust) {
    return {
      title: 'Chaise et couverture',
      text: 'La couverture de survie est pliée. Le bol est vide. Sur le béton, une main a écrit : « MERCI ». L’écriture tremble, mais elle est droite.',
      effect: { stress: -3 },
    };
  }
  return BASE[id] ?? { title: 'Observation', text: 'Il n’y a rien de particulier à en tirer. Le bâtiment garde ses détails pour lui.' };
}

export const INSPECT_IDS = Object.keys(BASE);
