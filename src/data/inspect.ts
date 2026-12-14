import type { Effect, GameState } from '../core/types';

export interface InspectDef {
  title: string;
  text: string;
  effect?: Effect;
}

const BASE: Record<string, InspectDef> = {
  registre: {
    title: 'Registre d’accueil',
    text: 'Un cahier à spirale, posé près du badgeuse. Les dernières lignes sont écrites de la même main : « 12/11 — L. Vasseur — 21:58 ». En dessous, une signature plus ancienne, presque effacée : « 02/09 — I. Voss — 21:44 ». Personne n’a écrit son départ.',
    effect: { clue: 'voss_disparu' },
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
  },
  casiers: {
    title: 'Casiers',
    text: 'Le casier 04 est ouvert. À l’intérieur, un manteau gris, une boîte de médicaments vide, un ticket de cantine. Une étiquette porte un autre nom : « VOSS ». Le manteau est encore tiède.',
    effect: { stress: 4 },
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
