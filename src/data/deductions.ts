export interface DeductionDef {
  id: string;
  a: string;
  b: string;
  title: string;
  text: string;
  stress?: number;
}

/**
 * Two clues the player can cross-reference in the journal.
 * A deduction adds a note and a flag. It never invents a new clue.
 */
export const DEDUCTIONS: DeductionDef[] = [
  {
    id: 'fils_nora',
    a: 'enfant_2011',
    b: 'nora_vasseur',
    title: 'Le fils de Nora',
    text: 'L’enfant de la bande de 2011 est le fils de Nora Vasseur. Nora était au poste 04. L’enfant a appelé le central pendant que sa mère mourait. Le centre le savait.',
    stress: 3,
  },
  {
    id: 'photo_dossier',
    a: 'photo_mere',
    b: 'nora_vasseur',
    title: 'Le visage découpé',
    text: 'La femme de la photo est Nora Vasseur. Le dossier dit qu’elle avait un fils de six ans. Sur la photo de groupe, quelqu’un a découpé un visage. Ce n’est pas une coïncidence : c’est un effacement.',
    stress: 2,
  },
  {
    id: 'ligne_2011',
    a: 'ligne_0',
    b: 'enregistrement_2011',
    title: 'La ligne du 14 mars',
    text: 'L’appel de 2011 est arrivé par la ligne 0. La ligne 0 aboutit à l’ancien central. La session n’a jamais été fermée. Le bâtiment attend depuis quinze ans.',
    stress: 3,
  },
  {
    id: 'boucle_voss',
    a: 'lettre_ilya',
    b: 'ilya_voix',
    title: 'La boucle de Voss',
    text: 'Voss a entendu sa propre voix dans un appel qu’il n’avait pas passé. Il a refusé de fermer la boucle. Le système l’a maintenu en attente. Sa lettre n’est pas un adieu : c’est un mode d’emploi.',
    stress: 2,
  },
  {
    id: 'deux_fins',
    a: 'lissage',
    b: 'double_appel',
    title: 'Deux fins pour un appel',
    text: 'Le système a produit deux versions du même appel. Le lissage n’est pas une correction : c’est une réécriture. La machine ne se contente pas d’enregistrer. Elle choisit.',
    stress: 3,
  },
  {
    id: 'procedure_kessler',
    a: 'kessler_sait',
    b: 'techniques',
    title: 'La procédure de Kessler',
    text: 'Kessler connaît les sessions ouvertes. Il savait que la ligne 0 ne pouvait pas être débranchée. Il a laissé faire. Ce n’est pas de l’incompétence : c’est une procédure.',
    stress: 2,
  },
  {
    id: 'central_dessous',
    a: 'souterrain',
    b: 'ligne_0',
    title: 'Le central d’en dessous',
    text: 'La ligne 0 descend vers l’ancien central. Le centre n’est pas un centre d’appels : c’est un standard qui n’a jamais été démonté. Les appels ne viennent pas de la ville. Ils viennent du bâtiment.',
    stress: 3,
  },
  {
    id: 'phrase_manquante',
    a: 'derniere_parole',
    b: 'enregistrement_2011',
    title: 'La phrase manquante',
    text: 'La session de 2011 attend une phrase d’enfant. La bande s’arrête avant. La phrase est « Je suis là. » Ce n’est pas une explication. C’est une présence.',
    stress: 4,
  },
  {
    id: 'ancre_lissage',
    a: 'anchor',
    b: 'lissage',
    title: 'L’ancre et le lissage',
    text: 'La machine se cale sur une perte. Le lissage comble le silence. Les deux forment une voix. Ce n’est pas un fantôme : c’est une pièce raccordée à une absence.',
    stress: 2,
  },
  {
    id: 'voix_leo',
    a: 'voix_leo',
    b: 'double_appel',
    title: 'La voix de Léo',
    text: 'Un appel a été passé avec la voix de Léo. Le double appel prouve que le système peut produire deux versions. La voix de Léo est peut-être une pièce, pas une preuve.',
    stress: 3,
  },
];

export function findDeduction(a: string, b: string): DeductionDef | undefined {
  return DEDUCTIONS.find((d) => (d.a === a && d.b === b) || (d.a === b && d.b === a));
}
