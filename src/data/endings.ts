import type { EndingDef, GameState } from '../core/types';
import { SECRET_REQUIRED } from './clues';

/**
 * Les cinq fins canoniques. Les identifiants, les titres et les sous-titres
 * ne changent pas. Le texte est plus dur, plus physique, plus final.
 */
export const ENDINGS: Record<string, EndingDef> = {
  disconnect: {
    id: 'disconnect',
    title: 'DÉCONNEXION',
    subtitle: 'Vous avez raccroché. La ligne, non.',
    lines: [
      'Vous arrachez la fiche de la ligne 0. Le fil résiste, puis cède avec un bruit de tendon. Le téléphone noir tombe sur le béton. Le combiné rebondit et laisse une empreinte rouge sur le sol.',
      'Ilya ne vous regarde pas. Il murmure une phrase que vous ne comprenez pas, les doigts en sang sur ses genoux. Vous prenez votre manteau. Le couloir est vide. L’ascenseur fonctionne.',
      'Vous rentrez chez vous. Vous dormez dix-sept heures. Pendant trois semaines, vous ne répondez à aucun appel. Vous vérifiez le combiné de votre téléphone avant de le porter à l’oreille.',
      'Puis, un mardi, à 02:14, votre téléphone sonne. Le numéro affiché est celui de votre ancien poste. Vous décrochez.',
      'Une voix d’enfant demande : « Allô ? Madame ? » Derrière lui, une porte claque et une femme compte : « Un, deux, trois… »',
      'Vous ne répondez pas. La ligne reste ouverte. Au bout de quatorze minutes, l’enfant dit : « Tu peux raccrocher maintenant. » Vous ne raccrochez pas.',
    ],
  },
  wrongline: {
    id: 'wrongline',
    title: 'LA MAUVAISE LIGNE',
    subtitle: 'Ils vous ont proposé de rester. Vous avez accepté.',
    lines: [
      'Kessler arrive à 03:50. Il enjambe Ilya sans le regarder. Le sang a séché sur la semelle de sa chaussure. Il regarde la bâtie ouverte, le téléphone au sol, et hoche la tête comme on constate une réparation.',
      '« Vous avez bien travaillé. Ce n’était pas facile. La direction a besoin de quelqu’un de stable au poste quatre. »',
      'Vous signez. Le lendemain, votre contrat change. Votre badge devient bleu. On vous appelle superviseur adjoint. On vous demande de ne plus prendre les appels de nuit.',
      'La semaine suivante, un jeune homme se présente. Il a vingt et un ans, pas de famille dans la région, une voix calme. Vous lui montrez le poste. Vous lui dites que la première nuit est toujours calme.',
      'Il vous croit. Pourquoi ne vous croirait-il pas ? Sur le tableau de service, vous écrivez à côté de son nom : « ne pas laisser seul ».',
      'Au fond du couloir, la ligne 0 sonne. Vous ne l’entendez plus. On vous a appris à ne plus l’entendre. Mais la nuit, dans votre voiture, vous mâchez vos doigts jusqu’au sang.',
    ],
  },
  lastmessage: {
    id: 'lastmessage',
    title: 'LE DERNIER MESSAGE',
    subtitle: 'Vous avez libéré Ilya. Il manquait une voix.',
    lines: [
      'Vous branchez le dictaphone sur la ligne 0. Vos doigts tremblent. Le jack entre dans la fiche avec un claquement humide. Vous lancez l’appel de Voss à sa fille.',
      'Sa voix sort du haut-parleur, maladroite, vivante. Ilya se redresse. Il écoute. Ses mains mutilées se posent à plat sur le sol, comme pour tenir le son.',
      'Pour la première fois depuis des semaines, il prononce une phrase qui lui appartient : « Maëlle. Je suis là. »',
      'La session se ferme. Ilya s’effondre, puis respire. Il sort du local en titubant, sans se retourner. Dans l’ascenseur, il pleure sans bruit et laisse des traces rouges sur la rampe.',
      'Le centre 911, lui, ne s’éteint pas. Une session vient de se fermer. Une autre réclame une voix pour tenir la ligne. La bâtie vous propose la fiche 04. Le fil est tiède.',
      'Vous restez. Le matin, on retrouve le centre vide. Sur le poste 04, un téléphone décroché. Une voix calme répète : « Centre 911 de Bellgrave, bonsoir. » Elle ne se tait plus.',
    ],
  },
  relay: {
    id: 'relay',
    title: 'LE RELAIS',
    subtitle: 'Vous avez pris la place. Le central vous garde.',
    lines: [
      'Vous démontez le combiné. Vous dénudez les fils. Vous les enfoncez dans le port de votre casque, puis dans le creux de votre poignet. Le premier contact brûle. Le second ne fait plus mal.',
      'Vous vous asseyez dans la chaise technique. Le sang coule le long de votre avant-bras et goutte sur les fiches. Vous décrochez.',
      'Le premier appel arrive au bout de deux secondes. Une femme demande si son mari est rentré. Vous connaissez la réponse. Vous ne savez pas comment vous la connaissez.',
      'Vous répondez. Votre voix est calme. Elle est même meilleure qu’avant : plus stable, plus proche, débarrassée des hésitations. Vous ne sentez plus vos lèvres.',
      'Le lendemain, le centre est fermé pour « maintenance indéfinie ». SUTURE transfère ses opérations. Les appels continuent d’arriver quelque part.',
      'Des années plus tard, une opératrice 911 de nuit reçoit un appel de la ligne 0. Elle entend une voix de jeune homme qui dit : « Ne quittez pas. Un opérateur va prendre votre communication. » Elle demande qui est à l’appareil. La voix répond : « Tous. »',
    ],
  },
  firstword: {
    id: 'firstword',
    title: 'LE PREMIER MOT',
    subtitle: 'Fin secrète — l’appel de 2011 est fermé.',
    lines: [
      'Vous décrochez le téléphone noir. La ligne est déjà ouverte. Vous n’entendez pas de tonalité : vous entendez une respiration, et derrière, très loin, des voix de voisins, un escalier, l’eau qui coule sur le trottoir.',
      'Derrière la bâtie, le corps de votre mère est toujours assis. Sa main tient encore le jack. L’autre est posée sur le combiné. Vous ne regardez pas son visage. Vous regardez sa main.',
      'Quinze ans plus tard, la machine attend toujours la même phrase. Ce n’est pas une explication. Ce n’est pas une accusation. C’est une phrase d’enfant.',
      '« Je suis là. »',
      'La respiration s’arrête. La main de votre mère s’ouvre. Le jack tombe sur le béton. Le central cliquette une dernière fois, comme un standard manuel qu’on débranche. Les voyants s’éteignent un par un.',
      'Ilya est debout contre le mur. Il vous regarde. Il dit : « Elle est partie ? » Vous répondez : « Oui. » Il dit : « Bien. » Ses doigts ne saignent plus.',
      'Vous sortez ensemble à 06:02. Le ciel au-dessus de Bellgrave est gris perle. Personne ne vous attend. Vous avez vingt et un ans et, pour la première fois depuis longtemps, vous n’entendez pas de téléphone.',
      'Vous rentrez chez vous. Sur la table, le carton du déménagement est toujours fermé. Vous l’ouvrez. La photo de votre mère est au-dessus. Vous la posez sur l’étagère, face à la fenêtre. Le verre est froid. Vous la laissez se réchauffer.',
      'Votre téléphone reste silencieux. Ce n’est pas un miracle. C’est une ligne fermée.',
    ],
    secret: true,
  },
};

export type CanonicalEndingId = 'disconnect' | 'wrongline' | 'lastmessage' | 'relay' | 'firstword';

/** The secret ending needs the five optional clues, the full tape and Ilya. */
export function secretEndingUnlocked(state: GameState): boolean {
  return (
    SECRET_REQUIRED.every((c) => state.clues.includes(c)) &&
    !!state.flags['heard_rec:rec_2011_appel'] &&
    !!state.flags.ilya_found
  );
}

/** Endings offered to the player at the finale for this state. */
export function availableEndingIds(state: GameState): CanonicalEndingId[] {
  const ids: CanonicalEndingId[] = ['disconnect', 'wrongline', 'lastmessage', 'relay'];
  if (secretEndingUnlocked(state)) ids.push('firstword');
  return ids;
}
