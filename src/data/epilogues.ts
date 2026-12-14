import type { GameState } from '../core/types';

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
};

/**
 * Personal memories shown after the canonical ending text.
 * They never replace the ending: they show what the player changed.
 */
export function epilogueFor(ending: string, state: GameState): EpilogueLine[] {
  const personal: EpilogueLine[] = [];
  const rel = state.relations;

  if (state.flags.ines_in_line) {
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

  if (state.flags.ilya_trust || state.flags.ilya_ready) {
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

  if (state.flags.kessler_confessed) {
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
  return [...picked, { label: 'APRÈS', text: AFTER[ending] ?? 'La ligne est restée ouverte. Elle attend.' }];
}
