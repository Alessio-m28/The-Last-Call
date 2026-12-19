/**
 * v4.2 — in-universe operator help and first-use contextual tips.
 * Kept free of DOM so the rules can be tested in Node.
 */
export interface HelpEntry {
  id: string;
  title: string;
  text: string;
}

export const OPERATOR_GUIDE = {
  title: 'Guide du poste 04',
  subtitle: 'Opérateur de nuit — centre 911 de Bellgrave',
  intro:
    'Vous prenez le standard de nuit. Votre métier n’est pas de résoudre l’enquête : c’est de tenir la ligne, d’écouter ce que l’appelant ne dit pas, et de transmettre des faits utiles aux secours.',
  steps: [
    {
      k: '01 — DÉCROCHER',
      t: 'Un appel entre sur la ligne 1 : décrochez, présentez le central et laissez la personne parler. Le silence fait partie de l’appel.',
    },
    {
      k: '02 — QUALIFIER',
      t: 'Demandez le lieu exact, la nature du danger, le nombre de personnes et ce qui a déjà été tenté. Une information vérifiée vaut mieux qu’une hypothèse.',
    },
    {
      k: '03 — GARDER LA LIGNE',
      t: 'Ne raccrochez pas sur une personne en danger. Mettez en attente seulement si nécessaire, et revenez avant la fin du délai.',
    },
    {
      k: '04 — TRANSMETTRE',
      t: 'La fiche 911 résume les faits pour les secours : adresse, appelant, risque, décision. Transférer un appel vers les pompiers, le SMUR ou la gendarmerie le retire de votre ligne.',
    },
    {
      k: '05 — LE CARNET',
      t: 'Notez les indices et recoupez-les dans le carnet. Deux indices compatibles peuvent ouvrir une déduction ; le carnet garde aussi les rapports, les écoutes et les documents.',
    },
  ],
  tips: [
    'La ligne 0 n’est pas une ligne de secours réelle : ce jeu raconte une fiction.',
    'Vous pouvez couper le son, réduire l’audio sur mobile ou désactiver le mode nouveau joueur dans les paramètres.',
    'Le carnet et les fiches restent lisibles sur grand et petit écran ; utilisez la taille du texte si besoin.',
  ],
};

export const CONTEXT_HELP: Record<string, HelpEntry> = {
  operator: {
    id: 'operator',
    title: 'Votre métier',
    text: 'Vous êtes opérateur de nuit du 911. Écoutez, qualifiez le lieu et le danger, gardez la ligne, puis remplissez la fiche 911 pour transmettre les faits aux secours. Le carnet garde vos indices et vos déductions.',
  },
  desk: {
    id: 'desk',
    title: 'Le poste 04',
    text: 'Le poste regroupe la ligne 911, le cadran des services, les archives, l’ordinateur du central et le carnet d’enquête. Chaque onglet s’ouvre comme un tiroir.',
  },
  ring: {
    id: 'ring',
    title: 'Un appel entre',
    text: 'La sonnerie change selon l’urgence de l’appel. Cliquez sur DÉCROCHER pour répondre : si vous refusez un appel d’histoire, il sonnera de nouveau.',
  },
  call: {
    id: 'call',
    title: 'Pendant l’appel',
    text: 'Laissez la personne parler, puis posez vos questions. En bas de l’écran, la fiche 911 sert à consigner les faits ; le bouton TRANSFÉRER envoie l’appel vers un service.',
  },
  carnet: {
    id: 'carnet',
    title: 'Le carnet',
    text: 'Vos indices s’ajoutent ici. Utilisez « Recouper deux indices » quand deux éléments se répondent, et consultez les fiches pour retrouver un détail.',
  },
  computer: {
    id: 'computer',
    title: 'L’ordinateur du central',
    text: 'Les applications du poste ouvrent les archives, les dossiers, les écoutes et les messages internes. Un document verrouillé demande parfois un autre indice avant de s’ouvrir.',
  },
  convo: {
    id: 'convo',
    title: 'Parler à quelqu’un',
    text: 'Cliquez sur une réplique pour l’avancer, ou sur le fond pour faire défiler le dialogue. Les réponses que vous choisissez laissent des traces.',
  },
  inspect: {
    id: 'inspect',
    title: 'Observer',
    text: 'Un objet observé peut ajouter un indice ou débloquer une action. Fermez cette fiche pour revenir au bâtiment.',
  },
  doc: {
    id: 'doc',
    title: 'Lire un document',
    text: 'Les documents consultés restent dans les archives du poste. Certains ajoutent un indice au carnet à la première lecture.',
  },
  report: {
    id: 'report',
    title: 'La fiche 911',
    text: 'Cochez les faits établis pendant l’appel. Une fiche complète et exacte est transmise aux secours ; les champs incertains peuvent rester vides.',
  },
};

export function helpKey(id: string): string {
  return `help:${id}`;
}

/** First-use tip rule: only in new-player mode, and only once per profile. */
export function shouldShowHelp(flags: Record<string, unknown> | undefined, id: string, newPlayer: boolean): boolean {
  if (!newPlayer) return false;
  if (!CONTEXT_HELP[id]) return false;
  return !flags?.[helpKey(id)];
}
