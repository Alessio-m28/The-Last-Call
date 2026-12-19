import type { EndingDef, GameState } from '../core/types';
import { hiddenEndingUnlocked, silhouetteWon } from '../core/presence';
import { SECRET_REQUIRED } from './clues';

/**
 * Les cinq fins canoniques. Les identifiants, les titres et les sous-titres
 * ne changent pas. Le texte est plus dur, plus physique, plus final.
 * v4.4 ajoute deux fins : une mauvaise (la silhouette gagne) et une cachée
 * (le joueur la comprend sans la fuir), sans toucher aux cinq existantes.
 */
export const ENDINGS: Record<string, EndingDef> = {
  disconnect: {
    id: 'disconnect',
    title: 'DÉCONNEXION',
    subtitle: 'Vous avez raccroché. La ligne, non.',
    summary: 'Vous arrachez la fiche de la ligne 0 et quittez Bellgrave. La ligne vous retrouve chez vous, un mardi à 02:14.',
    condition: 'Au local technique, choisir « Arracher la fiche de la ligne 0 et sortir du bâtiment ».',
    hint: 'Au local technique, il reste toujours la porte de sortie. La ligne vous suivra peut-être.',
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
    summary: 'Vous remettez le dossier à Kessler et acceptez son poste. Un nouveau visage s’assoit au poste 04.',
    condition: 'Appeler Kessler au local technique et accepter sa proposition.',
    hint: 'Kessler cherche quelqu’un de stable au poste 04. Laissez-lui le dossier.',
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
    summary: 'Vous rejouez l’appel d’Ilya à sa fille. Il sort du local ; le centre, lui, ne s’éteint pas.',
    condition: 'Rejouer l’appel d’Ilya jusqu’au bout depuis le local technique.',
    hint: 'La voix de Maëlle tient dans une bande. Rendez-la à Ilya.',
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
    summary: 'Vous branchez votre voix dans la bâtie et prenez la place de la ligne 0.',
    condition: 'Prendre sa place et devenir la voix qui répond.',
    hint: 'La chaise technique tend les bras. Asseyez-vous et décrochez.',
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
    summary: 'La meilleure fin : vous dites à l’enfant les mots qu’il attend depuis 2011 et la ligne 0 se ferme.',
    condition: 'Réunir les cinq indices secrets, écouter la bande complète, retrouver Ilya, puis dire « Je suis là ».',
    hint: 'La machine attend une phrase d’enfant. Il faut avoir écouté la face B et retrouvé Ilya.',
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
  // ── v4.4 — LA PRÉSENCE : deux fins supplémentaires ─────────────────────────
  taken: {
    id: 'taken',
    title: 'ELLE A PRIS LE POSTE',
    subtitle: 'Fin mauvaise — la silhouette a gagné.',
    summary: 'La silhouette s’assoit au poste 04 à votre place. La ronde recommence sans vous.',
    condition: 'Laisser l’emprise atteindre 4/4 (signes ignorés ou confrontations) puis céder au local technique.',
    hint: 'Ignorez les signes, laissez le froid monter, et le poste 04 finira par se libérer.',
    lines: [
      'Vous vouliez vous lever. Vos jambes ne vous répondent plus. Le froid monte du carrelage, entre dans vos chaussures, remonte le long des tibias, s’assoit dans votre poitrine. Vous ne sentez plus vos mains sur l’accoudoir.',
      'Elle est derrière vous. Vous ne l’avez pas entendue entrer : vous l’avez laissée passer trop de fois, pièce après pièce, sans jamais lire ce qu’elle laissait. Sa main se pose sur votre épaule. Elle pèse exactement le poids d’une couverture de survie.',
      'Vous glissez de la chaise. Personne ne vous retient. Le sol est propre, froid, et votre joue s’y colle comme si le béton avait attendu votre visage depuis quinze ans.',
      'Elle s’assoit au poste 04. Ses doigts trop longs trouvent les touches sans hésiter. Elle décroche avant la première sonnerie. Sa voix est la vôtre, en un peu plus grave, avec un souffle que vous n’avez jamais eu.',
      '« Centre 911 de Bellgrave, bonsoir. »',
      'Le lendemain, Kessler trouve la salle vide et la chaise encore chaude. Sur le tableau de service, une ligne a été ajoutée à votre place : « Poste 04 — occupé ». Il ne cherche pas qui est assis là. Il ne veut pas le savoir.',
      'Dans le couloir, la ronde recommence. Une lumière s’éteint. Un froid descend. Quelque chose passe sans bruit derrière une porte. Personne ne lit les signes.',
      'Au bout d’une semaine, une nouvelle opératrice de nuit descend au sous-sol. Elle vous trouve adossé au mur de la réserve, les yeux ouverts, la bouche pleine de mots qu’elle ne comprend pas. Elle vous demande si tout va bien. Vous répondez : « Poste quatre. Vous êtes là ? »',
    ],
  },
  vigil: {
    id: 'vigil',
    title: 'LA RONDE',
    subtitle: 'Fin cachée — vous l’avez comprise sans la fuir.',
    summary: 'Vous décrochez, appelez Nora par son nom et faites la ronde avec elle jusqu’à l’aube.',
    condition: 'Emprise < 4, avoir vu la silhouette de près, lire son nom et au moins 4 signes, puis faire la ronde.',
    hint: 'Lisez les signes sans laisser l’emprise monter. Le nom est écrit dans la buée du couloir.',
    lines: [
      'Vous ne reculez pas. Vous ne fermez pas les yeux. La silhouette est dans l’embrasure, pâle comme une buée sur un mur, et vous la regardez tenir sa place sans essayer de la chasser.',
      'Vous avez lu ses signes : le froid de cave, la lampe qui s’éteint, les traces mouillées, les pas qui s’éloignent. Vous savez maintenant ce qu’elle fait. Chaque nuit, elle refait la ronde. Elle compte les pièces. Elle vérifie que quelqu’un répond encore.',
      'Sur le mur du couloir, la buée porte son prénom : Nora. Ce n’est pas un monstre qui cherche un corps. C’est une femme qui n’a jamais cessé de vérifier le central.',
      'Vous décrochez le poste 04. La ligne 0 est ouverte, mais vous ne dites pas les mots de la machine. Vous dites son nom. Une fois. « Nora. »',
      'La silhouette s’arrête. Ses épaules montent et descendent, très lentement, comme celles de quelqu’un qui repose un poids trop lourd. Elle ne se tourne pas vers vous. Elle montre le couloir, du menton. Vous prenez la lampe torche.',
      'Vous faites la ronde avec elle. Salle des opérateurs. Vestiaire. Palier. Archives. Chaque pièce est vide, chaque pièce est vérifiée. Le froid vous suit comme une main posée dans le dos. Pour la première fois, il ne vous fait plus peur.',
      'À 05:58, vous arrivez au local technique. Elle s’arrête devant la bâtie de la ligne 0. Vous fermez les yeux une seconde. Quand vous les rouvrez, la pièce est tiède. Le téléphone noir ne sonne pas.',
      'Le matin, le centre est calme. Sur le tableau de service, la ligne du poste 04 porte un mot que vous n’avez pas écrit : « Ronde faite ». Vous prenez votre manteau. Le couloir ne s’éteint pas derrière vous.',
      'Vous ne l’avez pas fermée. Vous ne l’avez pas fuie. Vous l’avez écoutée. Cette nuit-là, Bellgrave a dormi.',
    ],
    secret: true,
  },
};

export type CanonicalEndingId = 'disconnect' | 'wrongline' | 'lastmessage' | 'relay' | 'firstword' | 'taken' | 'vigil';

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
  if (silhouetteWon(state)) ids.push('taken');
  if (hiddenEndingUnlocked(state)) ids.push('vigil');
  return ids;
}

export const ENDING_COUNT = Object.keys(ENDINGS).length;
