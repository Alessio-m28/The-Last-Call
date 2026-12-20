import type { GameState } from '../core/types';
import { tr } from '../core/i18n';

export interface EpilogueLine {
  label: string;
  text: string;
}

const AFTER: Record<string, string> = {
  disconnect: 'Vous n’avez pas fermé la ligne. Vous avez seulement appris à vivre avec le bruit, et à ne plus regarder le combiné avant de répondre.',
  wrongline: 'Le badge bleu est arrivé le lundi. Personne ne vous a demandé si vous vouliez le porter. Le sang, sur la chaussure de Kessler, était déjà sec.',
  lastmessage: 'Ilya a quitté le centre à 06:04. Il a laissé la porte ouverte et des traces rouges sur la rampe. Derrière lui, la ligne 0 n’a pas sonné.',
  relay: 'Quelque part, une opératrice de nuit prend un appel. Elle reconnaît votre voix. Elle ne raccroche pas. Elle ne peut plus.',
  firstword: 'Le silence, ce matin, n’attendait plus rien. La main de Nora était froide. La ligne, non.',
  taken: 'Le poste 04 répond encore. La voix qui dit « bonsoir » n’est plus tout à fait la vôtre. Dans le couloir, les lampes s’éteignent une à une, et personne ne lit les signes.',
  vigil: 'La ronde est passée par toutes les pièces. Ce matin, le froid a quitté le couloir. Sur le tableau de service, deux mots : « Ronde faite ».',
};

/** v4.1 — closing lines that change with the ending and the clues found. */
const SUTURE_VARIANT: Record<string, string> = {
  disconnect:
    'Hélène Ferrand a signé une attestation. Le rapport de 2012 et la souche du chèque de 2011 sont partis chez un journaliste de Lyon. SUTURE a démenti. Vous, vous avez changé de numéro.',
  wrongline:
    'Sur votre nouveau bureau, une chemise attend : « Hélène Ferrand — à classer ». Vous la classez. C’est votre travail, maintenant.',
  lastmessage:
    'Hélène Ferrand a reconnu la voix d’Ilya sur le répondeur. Elle a dit : « Lui, au moins, on ne l’a pas oublié. »',
  relay:
    'La déposition d’Hélène Ferrand repose sur la console. La ligne 04 la lit à voix haute, chaque nuit, à la même heure.',
  firstword:
    'Hélène Ferrand a rouvert sa porte le matin. Sur la table, deux tasses. Le chèque de SUTURE est resté dans son enveloppe, jamais encaissé.',
};

/**
 * One variable memory per ending. It never replaces the canonical text: it
 * shows which calls and clues were heard during the run.
 */
function epilogueVariantRaw(ending: string, state: GameState): EpilogueLine | null {
  const clue = (id: string) => state.clues.includes(id);
  const flag = (id: string) => !!state.flags[id];

  if (clue('ferrand_temoin') && clue('preuve_suture')) {
    return { label: 'SUTURE', text: SUTURE_VARIANT[ending] ?? SUTURE_VARIANT.disconnect };
  }
  if (flag('lettre_nora')) {
    return {
      label: 'LA LETTRE',
      text: 'La lettre de Nora est restée quinze ans dans le tiroir d’Hélène Ferrand. Elle commence par : « Léo, si tu lis ça, tu as déjà raccroché. » Elle finit par : « Va dormir. »',
    };
  }
  if (clue('bande_sonia')) {
    return {
      label: 'LA CAMÉRA 3',
      text: 'La copie de Sonia montre le poste 04 occupé le 14 mars 2011 à 23 h 41. Un homme en veste SUTURE y décroche le combiné. Son badge porte un matricule gratté. On ne voit jamais son visage.',
    };
  }
  if (clue('suture_2011') && clue('badge_continuite')) {
    return {
      label: 'L’HOMME DE 2011',
      text: 'Léo a reconnu le badge rond et le stylo tiède. La feuille de service nomme J. Ruel et R. Kessler. Le dossier n’a jamais été rouvert. Le tampon vert, lui, est toujours lisible.',
    };
  }
  if (clue('ferrand_temoin')) {
    return {
      label: 'HÉLÈNE FERRAND',
      text: 'Hélène Ferrand n’a pas gardé le silence. Elle a raconté l’homme au carton d’archives, la décharge et les 3 000 euros. Sa voix tremble moins quand elle parle de votre mère que de SUTURE.',
    };
  }
  if (clue('milo_comptage')) {
    return {
      label: 'LES TILLEULS',
      text: 'Milo Dufresne compte jusqu’à quatorze avant de s’endormir. Le mur ne compte plus. Sa mère a fait changer le radiateur. Le nouveau ne sait compter que jusqu’à midi.',
    };
  }
  if (clue('canular_cabine')) {
    return {
      label: 'LA CABINE 2',
      text: 'La cabine 2 du parking des Tilleuls a été décrochée par un agent de la voirie. La ligne 0 affiche « hors service ». Lucas n’a plus répondu à aucun pari.',
    };
  }
  if (clue('voiture_suture')) {
    return {
      label: 'LA CAMIONNETTE',
      text: 'La camionnette blanche de SUTURE n’a jamais été retrouvée. Yanis Kaddour a gardé le numéro de plaque qu’il avait lu à l’envers dans son rétroviseur : 2011.',
    };
  }
  if (clue('delcourt_2341')) {
    return {
      label: '23 H 41',
      text: 'À 23 h 41, dans une cuisine des Tilleuls, le téléphone de Mme Delcourt sonne toujours un coup. Elle ne décroche plus. Elle dit que c’est bon, maintenant : quelqu’un a répondu.',
    };
  }
  if (clue('veilleuse_nom') && ending === 'vigil') {
    return {
      label: 'LA VEILLEUSE',
      text: 'Sur le mur du couloir, la buée s’est effacée. Il reste seulement une main fine, posée à plat dans la peinture, comme si quelqu’un avait dit au revoir sans bruit.',
    };
  }
  if (clue('ronde_silhouette')) {
    return {
      label: 'LA RONDE',
      text: 'Chaque nuit, la silhouette refait le même trajet : salle, couloir, vestiaire, palier, archives. Ceux qui lisent les signes savent où elle sera. Ceux qui les ignorent l’apprennent trop tard.',
    };
  }
  return null;
}

/**
 * Personal memories shown after the canonical ending text.
 * They never replace the ending: they show what the player changed.
 */
function epilogueForRaw(ending: string, state: GameState): EpilogueLine[] {
  const personal: EpilogueLine[] = [];
  const rel = state.relations;

  if (state.flags.ines_mere_confiee) {
    personal.push({
      label: 'INÈS',
      text: 'Inès a quitté le centre avec une enveloppe pour sa mère : la copie de la feuille de service et une photo de Nora. Hélène Ferrand a décroché son téléphone de cuisine pour la première fois depuis quinze ans. Elle n’a pas appelé le 911. Elle a appelé sa fille.',
    });
  } else if (state.flags.ines_in_line) {
    personal.push({
      label: 'INÈS',
      text: 'Inès est restée dans la ligne 05. Parfois, à 03:00, le haut-parleur du poste 02 grésille et prononce votre nom. Vous répondez. Elle ne vous répond jamais deux fois de la même voix.',
    });
  } else if (state.flags.ines_waiting) {
    personal.push({
      label: 'INÈS',
      text: 'Sur le bureau d’Inès, deux cafés ont refroidi. Le second n’a jamais été bu. La ligne 05 est restée ouverte jusqu’au matin. Quand vous avez raccroché, le haut-parleur a fait un bruit de gorge.',
    });
  } else if (state.flags.ines_sent_away) {
    personal.push({
      label: 'INÈS',
      text: 'Inès a appelé à six heures. Vous n’avez pas décroché. Elle a laissé onze secondes de silence, puis : « Tu m’avais dit de partir. » Vous avez gardé le message. Vous ne l’avez jamais réécouté.',
    });
  } else if (state.flags.ines_leaving || state.flags.ines_stay) {
    personal.push({
      label: 'INÈS',
      text: 'Inès a quitté le centre le vendredi. Elle a laissé son badge et une tasse. Sur la tasse, elle avait écrit votre nom au feutre. La tasse est restée dans le placard. Personne ne l’a lavée.',
    });
  } else if (state.flags.shared_dream) {
    personal.push({
      label: 'INÈS',
      text: 'Inès vous a écrit trois semaines plus tard. Elle rêve encore du couloir blanc. Le téléphone, cette fois, ne sonne pas. Elle dit que c’est pire.',
    });
  } else if (state.flags.ines_pact) {
    personal.push({
      label: 'INÈS',
      text: 'Inès a tenu sa promesse. Elle est restée jusqu’à trois heures. Elle est partie quand la ligne s’est tue, sans se retourner. Vous avez entendu ses pas s’arrêter au bout du couloir.',
    });
  }

  if (state.flags.ilya_maelle) {
    personal.push({
      label: 'ILYA',
      text: 'Ilya a écrit le prénom de Maëlle sur la fiche 085, puis l’a effacé avec le pouce. Il a demandé qu’on lui dise, à elle, qu’il n’avait pas arrêté de parler. Le reste, c’est la machine qui l’a inventé.',
    });
  } else if (state.flags.ilya_trust || state.flags.ilya_ready) {
    personal.push({
      label: 'ILYA',
      text: 'Ilya a dit le nom de sa fille à voix haute, une fois, sans que la ligne réponde. Il a souri comme un homme qui apprend à respirer. Ses mains n’ont pas guéri. Il ne les regarde plus.',
    });
  } else if (state.flags.ilya_knows) {
    personal.push({
      label: 'ILYA',
      text: 'Ilya a retiré la fiche 085 du bornier. Il l’a glissée dans sa poche. C’était la première chose qui lui appartenait depuis trois ans. Le sang a séché sur le plastique.',
    });
  } else if (state.flags.ilya_found) {
    personal.push({
      label: 'ILYA',
      text: 'Ilya est resté dans le local. Quand vous êtes parti, il a demandé : « Vous reviendrez ? » La porte s’est fermée avant que vous répondiez. Derrière, il a recommencé à brancher des fiches.',
    });
  }

  if (state.flags.sonia_ally || state.flags.sonia_page || rel.sonia >= 2) {
    personal.push({
      label: 'SONIA',
      text: 'Sonia a quitté Bellgrave le vendredi. Elle a laissé une enveloppe sans adresse. Dedans, une page du carnet de Voss et une phrase : « Vous avez entendu ce qu’il fallait. » Il manquait la dernière page.',
    });
  } else if (state.flags.talked_sonia) {
    personal.push({
      label: 'SONIA',
      text: 'Sonia a coupé son badge le samedi. Sur l’écran de surveillance, la ligne 05 clignote encore. Personne ne répond. Le siège est couvert de poussière, sauf l’accoudoir.',
    });
  }

  if (state.flags.kessler_2011) {
    personal.push({
      label: 'KESSLER',
      text: state.flags.kessler_cle
        ? 'La clé plate n’était plus dans le tiroir de Kessler. Sur le buvard, une ligne manuscrite : « Trappe du local technique. Je n’ai pas eu le courage de descendre. »'
        : 'Kessler a porté le dossier de 2011 à la direction. On lui a demandé de le refermer. Il l’a refermé, mais il en a gardé une copie dans sa poche de manteau.',
    });
  } else if (state.flags.kessler_confessed) {
    personal.push({
      label: 'KESSLER',
      text: 'Kessler a envoyé un formulaire de départ. Il l’a signé sans commentaire. En bas de page, une ligne manuscrite : « Je n’aurais pas dû vous laisser seul. » Il n’a pas dit comment réparer.',
    });
  } else if (state.flags.kessler_hostile) {
    personal.push({
      label: 'KESSLER',
      text: 'Kessler n’est pas venu à la relève. Son bureau était vide, le tiroir ouvert. Le stylo SUTURE était encore tiède. Sur le buvard, une tache de sang en forme de point d’interrogation.',
    });
  } else if (state.flags.kessler_trust || rel.kessler >= 2) {
    personal.push({
      label: 'KESSLER',
      text: 'Kessler a demandé une mutation. On lui a donné un poste à Lyon, dans un bureau sans ligne 0. Il n’a jamais répondu à vos appels. Sa ligne sonne encore dans le vide.',
    });
  }

  if (state.flags.photo_seen || state.clues.includes('photo_mere')) {
    personal.push({
      label: 'LA PHOTO',
      text: 'La photo de Nora est restée dans votre poche. Au dos, quelqu’un a ajouté une date : le 14 mars 2011. Ce n’est pas votre écriture. L’encre est brune et elle sent le métal.',
    });
  }

  if (state.clues.includes('preuve_suture')) {
    personal.push({
      label: 'SUTURE',
      text: 'Le rapport de 2012 n’a jamais été publié. Une copie est partie chez un journaliste de Lyon. SUTURE a démenti. La ligne 0, elle, ne dément pas. Elle appelle.',
    });
  }

  const picked = personal.slice(0, 2);
  const variant = epilogueVariantRaw(ending, state);
  return [
    ...picked,
    ...(variant ? [variant] : []),
    { label: 'APRÈS', text: AFTER[ending] ?? 'La ligne est restée ouverte. Elle attend.' },
  ];
}


/** v5.4 — traduit les souvenirs d'épilogue en anglais (les données restent en français). */
export function epilogueVariant(ending: string, state: GameState): EpilogueLine | null {
  const line = epilogueVariantRaw(ending, state);
  return line ? { label: tr(line.label), text: tr(line.text) } : null;
}

export function epilogueFor(ending: string, state: GameState): EpilogueLine[] {
  return epilogueForRaw(ending, state).map((line) => ({ label: tr(line.label), text: tr(line.text) }));
}
