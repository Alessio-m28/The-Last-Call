/**
 * v5.8 — LE FIL ROUGE : dix hypothèses relient deux indices connus.
 * Sept sont justes (ouvrent une piste), trois sont fausses (coûtent 15 secondes).
 * Paires non ordonnées : {a, b} === {b, a}.
 */
export interface RedThreadText {
  fr: string;
  en: string;
}

export interface RedThreadHypothesis {
  id: string;
  a: string;
  b: string;
  kind: 'true' | 'false';
  title: RedThreadText;
  effect: RedThreadText;
}

export const RED_THREAD_HYPOTHESES: RedThreadHypothesis[] = [
  {
    id: 'h01',
    a: 'ligne_0',
    b: 'echo_standard',
    kind: 'true',
    title: { fr: 'La ligne 0 parle avec la voix du standard', en: 'Line 0 speaks with the switchboard’s voice' },
    effect: {
      fr: 'Chaque opérateur qui s’assoit dans la chaise technique laisse sa voix dans le standard : la ligne 0 n’a pas de voix propre, elle emprunte celles du centre.',
      en: 'Every operator who sits in the technical chair leaves their voice in the switchboard: line 0 has no voice of its own, it borrows the voices of the centre.',
    },
  },
  {
    id: 'h02',
    a: 'suture_2011',
    b: 'enregistrement_2011',
    kind: 'true',
    title: { fr: 'SUTURE a laissé l’appel de 2011 se perdre', en: 'SUTURE let the 2011 call go unanswered' },
    effect: {
      fr: 'La cellule de continuité SUTURE a « différé » l’appel du 14 mars 2011 : un enfant a appelé depuis les Tilleuls, et personne n’a décroché.',
      en: 'SUTURE’s continuity cell “deferred” the call of 14 March 2011: a child called from Les Tilleuls, and nobody picked up.',
    },
  },
  {
    id: 'h03',
    a: 'delcourt_2341',
    b: 'mf_delcourt_14',
    kind: 'true',
    title: { fr: 'La quatorzième minute de la bobine 6 a été coupée', en: 'The fourteenth minute of tape 6 was cut' },
    effect: {
      fr: 'Suzanne Delcourt a rappelé pour signaler que quelqu’un a effacé la quatorzième minute de la bobine 6 : la preuve de l’appel de 2011 a été retirée de la bande.',
      en: 'Suzanne Delcourt called back to report that someone erased the fourteenth minute of tape 6: the proof of the 2011 call was removed from the tape.',
    },
  },
  {
    id: 'h04',
    a: 'out_ines_pause',
    b: 'ines_depart',
    kind: 'true',
    title: { fr: 'Inès connaît la règle de la pause et prépare son départ', en: 'Inès knows the pause rule and plans to leave' },
    effect: {
      fr: 'Inès a consigné la règle de la pause et écrit une lettre de démission jamais déposée : elle savait ce que le centre faisait la nuit.',
      en: 'Inès wrote down the pause rule and drafted a resignation letter she never handed in: she knew what the centre did at night.',
    },
  },
  {
    id: 'h05',
    a: 'n7_ligne_sortante',
    b: 'echo_poste_bleu',
    kind: 'true',
    title: { fr: 'La ligne sortante 9 mène au recrutement du poste 04', en: 'Outgoing line 9 leads to desk 04 recruitment' },
    effect: {
      fr: 'La ligne 9 n’appelle que vous-même ou le superviseur : Kessler recrute toujours l’opérateur qui a tenu jusqu’au matin.',
      en: 'Line 9 only calls yourself or the supervisor: Kessler always recruits the operator who held out until morning.',
    },
  },
  {
    id: 'h06',
    a: 'n7_registre_standard',
    b: 'echo_ronde',
    kind: 'true',
    title: { fr: 'Le registre de Mme Arnaud et la ronde de Nora se répondent', en: 'Mme Arnaud’s register and Nora’s rounds answer each other' },
    effect: {
      fr: 'Quatre fiches reviennent chaque nuit dans le registre, comme la silhouette qui poursuit sa ronde : le standard et la ronde gardent la même mémoire.',
      en: 'Four cards return every night in the register, like the silhouette carrying on her rounds: the switchboard and the rounds keep the same memory.',
    },
  },
  {
    id: 'h07',
    a: 'preuve_suture',
    b: 'mot_de_passe',
    kind: 'true',
    title: { fr: 'Le rapport enterré et le mot de passe viennent des archives de Voss', en: 'The buried report and the password come from Voss’s archives' },
    effect: {
      fr: 'Le code TILLEULS laissé par Voss ouvre le terminal d’archives où dort le rapport SUTURE de 2012 qui reconnaît avoir différé l’appel de 2011.',
      en: 'The TILLEULS code left by Voss opens the archives terminal where the 2012 SUTURE report admitting the 2011 call was deferred is buried.',
    },
  },
  {
    id: 'h08',
    a: 'kessler_sait',
    b: 'voss_disparu',
    kind: 'false',
    title: { fr: 'Kessler a fait disparaître Ilya Voss', en: 'Kessler made Ilya Voss disappear' },
    effect: {
      fr: 'Faux. Voss est parti de lui-même après avoir refusé de « fermer la boucle ». Kessler savait tout, mais il ne l’a pas fait disparaître.',
      en: 'False. Voss left on his own after refusing to “close the loop”. Kessler knew everything, but he did not make him disappear.',
    },
  },
  {
    id: 'h09',
    a: 'enfant_2011',
    b: 'voix_leo',
    kind: 'false',
    title: { fr: 'L’enfant de 2011 est Léo', en: 'The child of 2011 is Léo' },
    effect: {
      fr: 'Faux. La voix de l’enfant ressemble à celle de Léo, et un appel a été passé avec sa voix depuis le poste 04 : c’est un écho, pas une preuve d’identité.',
      en: 'False. The child’s voice sounds like Léo’s, and a call was made with his voice from desk 04: it is an echo, not proof of identity.',
    },
  },
  {
    id: 'h10',
    a: 'ferrand_temoin',
    b: 'badge_continuite',
    kind: 'false',
    title: { fr: 'Hélène Ferrand a fabriqué le badge de continuité', en: 'Hélène Ferrand made the continuity badge' },
    effect: {
      fr: 'Faux. Hélène n’a fait que témoigner : l’homme en veste SUTURE croisé dans l’escalier des Tilleuls n’était pas elle.',
      en: 'False. Hélène only testified: the man in the SUTURE jacket seen on the stairwell of Les Tilleuls was not her.',
    },
  },
];

export const RED_THREAD_COUNT = RED_THREAD_HYPOTHESES.length;
export const RED_THREAD_FALSE_COUNT = RED_THREAD_HYPOTHESES.filter((hyp) => hyp.kind === 'false').length;
