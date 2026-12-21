/**
 * v6.4 — MODE « DOUTE » : fiabilité des indices, indices faux, déductions fragiles.
 *
 * Chaque indice possède un niveau lisible à l'écran : faible, moyen ou solide.
 * Certains indices sont faux ; l'écran ne les nomme jamais avant la faute
 * (« faible » ne veut pas dire « faux »), pour ne pas spoiler. Une déduction
 * appuyée sur un indice faux est « fragile » : elle ne donne pas d'étoile tant
 * qu'elle n'est pas corrigée, et déclenche un dialogue narratif visible.
 */
export type Reliability = 'weak' | 'medium' | 'solid';

export const RELIABILITY_ORDER: Reliability[] = ['weak', 'medium', 'solid'];

export const RELIABILITY_LABELS: Record<Reliability, { fr: string; en: string }> = {
  weak: { fr: 'Faible', en: 'Weak' },
  medium: { fr: 'Moyen', en: 'Medium' },
  solid: { fr: 'Solide', en: 'Solid' },
};

/** Indices faux du jeu : jamais utilisés dans les recoupements historiques. */
export const FALSE_CLUES = ['n13_faux_relais', 'n13_voix_poste15'] as const;

/** Niveaux explicites (sinon règle par défaut : nouveaux indices = moyen, cachés = faible, historiques = solide). */
const OVERRIDES: Record<string, Reliability> = {
  n13_relais_ordre: 'solid',
  n13_heure_relève: 'solid',
  n13_souffle_relais: 'weak',
  n13_faux_relais: 'weak',
  n13_voix_poste15: 'weak',
  n13_tilleuls_relais: 'medium',
};

export function isFalseClue(id: string): boolean {
  return (FALSE_CLUES as readonly string[]).includes(id);
}

/** Niveau de fiabilité d'un indice (toujours faible, moyen ou solide). */
export function clueReliability(id: string): Reliability {
  if (OVERRIDES[id]) return OVERRIDES[id];
  if (isFalseClue(id)) return 'weak';
  if (id.startsWith('n13_')) return 'medium';
  if (id.startsWith('sl_')) return 'weak';
  if (id.startsWith('mf_') || id.startsWith('out_') || id.startsWith('opt_')) return 'medium';
  return 'solid';
}

export function reliabilityLabel(level: Reliability): { fr: string; en: string } {
  return RELIABILITY_LABELS[level];
}

/** Fiabilité d'une déduction : la plus faible des deux indices. */
export function deductionReliability(a: string, b: string): Reliability {
  const la = clueReliability(a);
  const lb = clueReliability(b);
  return RELIABILITY_ORDER[Math.min(RELIABILITY_ORDER.indexOf(la), RELIABILITY_ORDER.indexOf(lb))];
}

export function deductionUsesFalseClue(a: string, b: string): boolean {
  return isFalseClue(a) || isFalseClue(b);
}

export function falseCluesIn(a: string, b: string): string[] {
  return [a, b].filter((id) => isFalseClue(id));
}

export interface DoubtNarrative {
  fr: string;
  en: string;
}

/** Conséquence narrative visible d'une déduction appuyée sur un indice faux. */
export function doubtConsequence(a: string, b: string): DoubtNarrative {
  const weak = deductionReliability(a, b);
  if (weak === 'weak') {
    return {
      fr: 'Déduction fragile : la piste se perd dans le brouillard du standard. Le dialogue change, une porte se referme — mais vous pouvez revenir sur votre déduction et corriger le fil.',
      en: 'Fragile deduction: the lead gets lost in the switchboard’s fog. The dialogue changes, a door closes — but you can step back on your deduction and repair the thread.',
    };
  }
  return {
    fr: 'Déduction incertaine : la piste tremble sans se rompre. Le dialogue reste prudent tant que le fil n’est pas vérifié.',
    en: 'Uncertain deduction: the lead shakes without breaking. The dialogue stays cautious until the thread is checked.',
  };
}
