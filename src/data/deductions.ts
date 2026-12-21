import type { ChoiceRequirement, GameState } from '../core/types';

export interface DeductionDef {
  id: string;
  a: string;
  b: string;
  title: string;
  text: string;
  stress?: number;
  /**
   * Optional condition checked in addition to the two clues. Used by the v4.1
   * deductions that only open after a specific call choice.
   */
  requires?: ChoiceRequirement;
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
    text: 'L’enfant de la bande de 2011 est le fils de Nora Vasseur. Nora était au poste 04. L’enfant a appelé le 911 pendant que sa mère mourait. Le centre le savait.',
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
    text: 'La ligne 0 descend vers l’ancien central. Sous le centre 911, il reste un vieux standard manuel que personne n’a démonté. Les appels ne viennent pas de la ville. Ils viennent du bâtiment.',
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
  // ── v4.1 — recoupements conditionnels, ouverts par certains appels ou choix ──
  {
    id: 'meme_minute',
    a: 'delcourt_2341',
    b: 'enregistrement_2011',
    title: 'La même minute',
    text: 'Le 14 mars 2011 à 23 h 41, Suzanne Delcourt a entendu un enfant compter sur sa ligne. Ce n’est pas un souvenir : c’est l’appel de Léo qui a débordé sur toutes les lignes du quartier. L’ancienne standardiste a entendu la session s’ouvrir.',
    stress: 3,
    requires: { flag: 'delcourt_ecoute' },
  },
  {
    id: 'quatorze_murs',
    a: 'milo_comptage',
    b: 'enregistrement_2011',
    title: 'Quatorze dans le mur',
    text: 'L’enfant de 2011 comptait jusqu’à quatorze avant de dire « tu peux raccrocher ». Quatorze ans plus tard, Milo entend le même comptage dans le bâtiment reconstruit. Le RVA-6 n’est pas resté dans les archives : il compte encore dans les murs des Tilleuls.',
    stress: 4,
    requires: { flag: 'milo_ecoute' },
  },
  {
    id: 'camera_2011',
    a: 'bande_sonia',
    b: 'enregistrement_2011',
    title: 'L’image qui contredit le registre',
    text: 'Le registre dit que l’appel de 23 h 41 n’a jamais été traité. La caméra 3 montre pourtant le poste 04 occupé à cette minute, avec le badge de Léo. Quelqu’un a pris l’appel — ou le système a fabriqué l’opérateur.',
    stress: 4,
    requires: { flag: 'sonia_cam_copy' },
  },
  {
    id: 'cabine_morte',
    a: 'canular_cabine',
    b: 'ligne_0',
    title: 'La cabine morte',
    text: 'La cabine 2 du parking n’a plus de câble depuis 2004. Pourtant, elle a joint la ligne 0. Le central historique ne passe pas par le réseau : il rejoint directement les postes téléphoniques abandonnés du quartier. Les adolescents ont appelé un standard qui n’a jamais été éteint.',
    stress: 3,
    requires: { flag: 'canular_attente' },
  },
  {
    id: 'temoin_achete',
    a: 'ferrand_temoin',
    b: 'preuve_suture',
    title: 'Le chèque du 15 mars',
    text: 'Le rapport de 2012 parle d’une indemnisation « à l’amiable » des familles. Hélène Ferrand, elle, a signé une décharge de 3 000 euros le lendemain de l’incendie, contre le silence et l’abandon du téléphone de cuisine. SUTURE a acheté la seule témoin avant même l’enquête.',
    stress: 4,
    requires: { flag: 'ferrand_temoin_lu' },
  },
  // ── v5.4 — recoupements ouverts par les appels manqués ───────────────────
  {
    id: 'mf_ferrand_kessler',
    a: 'mf_ferrand_appel',
    b: 'kessler_sait',
    title: 'Kessler écoutait depuis le début',
    text: 'Hélène Ferrand avait prévenu le centre dès la première nuit, et Kessler connaissait déjà la ligne 0. Il n’a pas découvert la session de 2011 : il attendait que quelqu’un prenne le poste 04 pour la rouvrir.',
    stress: 3,
  },
  {
    id: 'mf_milo_quatorze',
    a: 'mf_milo_coupe',
    b: 'milo_comptage',
    title: 'Ce que Milo n’a pas eu le temps de dire',
    text: 'Milo a bien appelé le 911, et son appel a été coupé avant le décroché. Derrière le radiateur, la voix qui compte est celle d’un homme qui essaie de se souvenir : la bobine 6 n’a jamais cessé de répéter quatorze dans les murs des Tilleuls.',
    stress: 3,
  },
  {
    id: 'mf_delcourt_bobine',
    a: 'mf_delcourt_14',
    b: 'delcourt_2341',
    title: 'Deux témoins pour une minute',
    text: 'Suzanne Delcourt a entendu la même respiration à la quatorzième minute en 2011 et aujourd’hui. La bobine 6 a gardé la voix de l’enfant mais aussi celle de quelqu’un qui écoutait avec lui. Ce n’est pas un enregistrement : c’est une écoute.',
    stress: 3,
  },
  {
    id: 'mf_technicien_bobine',
    a: 'mf_technicien_04',
    b: 'voiture_suture',
    title: 'La camionnette transportait la bobine',
    text: 'La camionnette sans plaque qui a forcé Yanis Kaddour dans le fossé ne cherchait pas à faire taire un témoin. Elle transportait la bobine 6 d’un centre à l’autre, et son passage a rouvert la session 04.',
    stress: 3,
  },
  {
    id: 'mf_ilya_boucle',
    a: 'mf_ilya_attente',
    b: 'corps_ilya',
    title: 'Ilya appelait encore',
    text: 'Ilya Voss est vivant au niveau −1 et il a réussi à appeler le poste 04. S’il n’a pas fermé la boucle, ce n’est pas par lâcheté : chaque fois qu’il essaie de dire les mots de l’enfant, c’est sa propre voix qui sort.',
    stress: 3,
  },
  {
    id: 'mf_nora_poste',
    a: 'mf_nora_0214',
    b: 'mains_nora',
    title: 'Nora n’a jamais raccroché',
    text: 'Nora Vasseur a appelé à 02 h 14 et sa main droite est restée soudée au combiné. Elle n’a pas raccroché pendant l’incendie : elle a tenu la ligne jusqu’au bout, et elle demande aujourd’hui qu’on ne laisse pas Léo seul devant le combiné.',
    stress: 3,
  },  // ── v6.3 — trois recoupements issus des indices cachés de la deuxième écoute ──
  {
    id: 'sl_souffle_hesitation',
    a: 'sl_souffle',
    b: 'sl_hesitation',
    title: 'La voix étouffée avant le nom',
    text: 'Le souffle qui précède Berthe Lemoine et l’hésitation sur « No… ra » sortent de la même ligne. Quelqu’un respirait avant chaque appel et retenait le prénom de Nora : la ligne 0 gardait sa voix en réserve.',
    stress: 2,
  },
  {
    id: 'sl_hesitation_mot',
    a: 'sl_hesitation',
    b: 'sl_mot_inverse',
    title: 'Nora relie les Tilleuls',
    text: 'Le prénom effacé et « TILLEULS » lu à l’envers se répondent : Nora n’a jamais quitté la ligne des Tilleuls. Le mot inversé n’est pas un défaut de bande, c’est un ordre adressé à celui qui écoute : reliez.',
    stress: 2,
  },
  {
    id: 'sl_mot_souffle',
    a: 'sl_mot_inverse',
    b: 'sl_souffle',
    title: 'La ligne respire deux fois',
    text: 'La ligne respire avant de parler et parle à l’envers après avoir raccroché. Les deux couches viennent du même standard : la deuxième écoute n’ajoute pas un bruit, elle révèle une voix qui attendait la seconde écoute.',
    stress: 3,
  },
  // ── v6.4 — recoupements de la nuit 13 « La relève » (dont un appuyé sur un indice faux) ──
  {
    id: 'n13_rumeur_poste15',
    a: 'n13_faux_relais',
    b: 'n13_voix_poste15',
    title: 'Le relais qui parle',
    text: 'La rumeur du relais et la voix du poste 15 semblent désigner le même coupable : Mireval. En réalité, la voix vient d’une ligne en dérivation dans le centre, et le relais est froid depuis quatre mois. Cette déduction appuie une piste fausse : le dialogue change tant qu’elle n’est pas corrigée.',
    stress: 2,
  },
  {
    id: 'n13_souffle_tilleuls',
    a: 'n13_souffle_relais',
    b: 'n13_tilleuls_relais',
    title: 'La relève réécoute les Tilleuls',
    text: 'Le souffle qui précède Berthe et le mot TILLEULS remis à l’endroit sortent de la même ligne : la relève ne remplace pas les voix de la Deuxième écoute, elle les réécoute pour les rendre droites.',
    stress: 2,
  },
];

function requirementMet(req: ChoiceRequirement | undefined, state?: GameState): boolean {
  if (!req || !state) return true;
  if (req.flag !== undefined && !state.flags[req.flag]) return false;
  if (req.notFlag !== undefined && state.flags[req.notFlag]) return false;
  if (req.clue !== undefined && !state.clues.includes(req.clue)) return false;
  return true;
}

export function findDeduction(a: string, b: string, state?: GameState): DeductionDef | undefined {
  return DEDUCTIONS.find(
    (d) => ((d.a === a && d.b === b) || (d.a === b && d.b === a)) && requirementMet(d.requires, state),
  );
}
