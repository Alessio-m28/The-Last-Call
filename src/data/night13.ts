/**
 * v6.4 — NUIT 13 « LA RELÈVE » (contenu bilingue FR/EN).
 *
 * Six appels, six indices, deux nouveaux lieux et une piste qui s'appuie sur
 * les trois indices cachés de la Deuxième écoute. Un indice faux (la rumeur du
 * relais) peut entraîner une déduction douteuse : piste perdue, dialogue
 * différent et retour en arrière possible. Deux fins : « La relève » (23e) et
 * « Le fil réparé » (24e, seulement si le doute a été corrigé en cours de nuit).
 */
import type { Night0Clue, Night0Line, Night0Text } from './night0';

export type Night13Text = Night0Text;
export type Night13Line = Night0Line;
export type Night13Clue = Night0Clue;

export interface Night13Choice {
  label: Night13Text;
  tag?: string;
  next: string;
  note?: Night13Text;
  /** Piste appuyée sur l'indice faux : déclenche le dialogue de doute. */
  doubt?: boolean;
  /** Correction du doute : rétablit la piste et débloque la 24e fin. */
  correctDoubt?: boolean;
  /** Poursuite malgré la piste perdue (le doute reste non corrigé). */
  doubtLost?: boolean;
  /** Choix réservé aux joueurs qui ont les 3 indices cachés (2e écoute). */
  requiresHiddenClues?: boolean;
  /** Choix final : « relais » (23e fin) ou « corrige » (24e fin, doute corrigé requis). */
  final?: 'relais' | 'corrige';
}

export interface Night13Node {
  id: string;
  lines: Night13Line[];
  choices?: Night13Choice[];
  next?: string;
}

export interface Night13Call {
  id: string;
  label: Night13Text;
  from: Night13Text;
  number: string;
  clock: string;
  start: string;
  nodes: Night13Node[];
  clues: string[];
  /** Lieu mis en avant par l'appel (les 2 nouveaux lieux de la nuit 13). */
  place?: 'poste_15' | 'quai_relève';
}

export const NIGHT13_META = {
  night: 13,
  title: { fr: 'LA RELÈVE', en: 'THE RELIEF' },
  subtitle: { fr: 'Nuit du 14 au 15 mars 2027 — après la saison 1', en: 'Night of 14–15 March 2027 — after season 1' },
  duration: { fr: '15 à 25 min', en: '15 to 25 min' },
};

export const NIGHT13_BRIEFING: Night13Text[] = [
  {
    fr: '23 h 58. Le centre 911 de Bellgrave a rouvert pour une garde de nuit. Un standard neuf, le poste 15, et six appels qui parlent tous de « relève ».',
    en: '23:58. The Bellgrave 911 centre has reopened for one night shift. A new switchboard, desk 15, and six calls that all speak of a “relief”.',
  },
  {
    fr: 'Les trois indices cachés de la Deuxième écoute (le souffle, l’hésitation sur le prénom, le mot à l’envers) éclairent une piste que les appels ordinaires ne donnent pas. Cherchez-les dans le Dossier avant de prendre le poste.',
    en: 'The three hidden clues of the Second Listen (the breath, the hesitation over the name, the backward word) light a lead that ordinary calls do not give. Find them in the Dossier before taking the desk.',
  },
  {
    fr: 'Certains indices sont fragiles, et l’un d’eux est faux. Le panneau de fiabilité du plateau l’annonce sans révéler lequel : si une déduction s’appuie sur un indice faux, la piste se perd, le dialogue change, et vous pouvez revenir en arrière pour corriger le fil.',
    en: 'Some clues are fragile, and one of them is false. The board’s reliability panel announces this without revealing which one: if a deduction relies on a false clue, the lead is lost, the dialogue changes, and you can step back to repair the thread.',
  },
  {
    fr: 'Sauvegarde séparée `tlc.night13.v1`, par profil. Les sauvegardes tlc.night0.v1 à tlc.night11.v1, le plateau, les profils, les réglages et les clés tlc.*.v1 ne sont pas modifiés.',
    en: 'Separate save `tlc.night13.v1`, per profile. Saves tlc.night0.v1 to tlc.night11.v1, the board, profiles, settings and tlc.*.v1 keys are not modified.',
  },
];

export const NIGHT13_CLUES: Record<string, Night13Clue> = {
  n13_relais_ordre: {
    id: 'n13_relais_ordre',
    title: { fr: 'L’ordre de relève', en: 'The relief order' },
    text: {
      fr: 'Le nouveau standard de Bellgrave a été livré avec une fiche de relève : « Poste 15 — prendre la ligne 0 sans la rallumer, dix minutes par appel, rendre le combiné à la fin de la garde. »',
      en: 'The new Bellgrave switchboard came with a relief sheet: “Desk 15 — take line 0 without lighting it, ten minutes per call, give the handset back at the end of the shift.”',
    },
  },
  n13_souffle_relais: {
    id: 'n13_souffle_relais',
    title: { fr: 'Le souffle de la relève', en: 'The relief breath' },
    text: {
      fr: 'Sous la voix de la première appelante, un souffle régulier précède chaque phrase. C’est le même souffle que celui de Berthe Lemoine, à la deuxième écoute : la ligne 0 a gardé l’habitude d’écouter avant de répondre.',
      en: 'Under the first caller’s voice, a steady breath precedes every sentence. It is the same breath as Berthe Lemoine’s on the second listen: line 0 kept the habit of listening before answering.',
    },
  },
  n13_faux_relais: {
    id: 'n13_faux_relais',
    title: { fr: 'La rumeur du relais', en: 'The repeater rumour' },
    text: {
      fr: 'Un technicien affirme que la relève passe par le relais de Mireval, resté allumé depuis 2011, et qu’il suffit d’y couper le courant pour libérer le poste 15. Aucune fiche technique ne confirme cette version.',
      en: 'A technician claims the relief goes through the Mireval repeater, still running since 2011, and that cutting its power is enough to free desk 15. No technical sheet confirms this version.',
    },
  },
  n13_voix_poste15: {
    id: 'n13_voix_poste15',
    title: { fr: 'La voix du poste 15', en: 'The voice on desk 15' },
    text: {
      fr: 'Toutes les cinq minutes, le poste 15 décroche seul et une voix de femme annonce : « Relève en attente, ne pas quitter le poste. » La voix ne vient pas du standard neuf : elle vient d’une ligne branchée en dérivation.',
      en: 'Every five minutes, desk 15 picks up on its own and a woman’s voice announces: “Relief pending, do not leave the desk.” The voice does not come from the new switchboard: it comes from a line wired in parallel.',
    },
  },
  n13_tilleuls_relais: {
    id: 'n13_tilleuls_relais',
    title: { fr: 'Les Tilleuls répondent', en: 'Les Tilleuls answer' },
    text: {
      fr: 'Un appel depuis les Tilleuls se présente comme « le quai de la relève ». Derrière la voix, on entend le mot TILLEULS à l’endroit : quelqu’un a remis le mot à l’envers de la Deuxième écoute dans le bon sens.',
      en: 'A call from Les Tilleuls introduces itself as “the relief quay”. Behind the voice, the word TILLEULS is heard the right way round: someone turned the backward word from the Second Listen back the right way.',
    },
  },
  n13_heure_relève: {
    id: 'n13_heure_relève',
    title: { fr: '05 h 58, l’heure de la relève', en: '05:58, the hour of the relief' },
    text: {
      fr: 'Toutes les fiches de garde du centre 911 indiquent 05 h 58 : l’heure où le standard de 1974 rendait le combiné. La relève n’est pas un nouveau poste, c’est une place qu’on rend à voix haute.',
      en: 'Every shift sheet of the 911 centre reads 05:58: the hour when the 1974 switchboard handed back the handset. The relief is not a new desk, it is a place given back out loud.',
    },
  },
};

export const NIGHT13_CALLS: Night13Call[] = [
  {
    id: 'n13_c01',
    label: { fr: 'Appel 1 — La fiche de relève', en: 'Call 1 — The relief sheet' },
    from: { fr: 'Mme Arnaud — standard de 1974', en: 'Mrs Arnaud — 1974 switchboard' },
    number: '00 15 00',
    clock: '23 h 58',
    start: 'a',
    clues: ['n13_relais_ordre'],
    place: 'poste_15',
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: 'Poste 15, bonsoir. Avant de prendre la ligne 0, lisez la fiche de relève à voix haute : « prendre sans rallumer, rendre à la fin de la garde ».', en: 'Desk 15, good evening. Before taking line 0, read the relief sheet aloud: “take without lighting, give back at the end of the shift”.' } },
          { who: 'vous', text: { fr: 'Je croyais que le standard de 1974 avait été démonté.', en: 'I thought the 1974 switchboard had been dismantled.' } },
          { who: 'appelant', text: { fr: 'On l’a démonté. On ne l’a pas éteint. Ce soir, c’est vous qui tenez la fiche. Signez-la avec votre voix.', en: 'It was dismantled. It was not switched off. Tonight, you hold the sheet. Sign it with your voice.' } },
        ],
        choices: [
          { label: { fr: 'Lire la fiche à voix haute', en: 'Read the sheet aloud' }, tag: 'lire', next: 'b1', note: { fr: 'La fiche de relève du poste 15 : prendre la ligne 0 sans la rallumer, rendre le combiné à la fin de la garde.', en: 'The desk 15 relief sheet: take line 0 without lighting it, give the handset back at the end of the shift.' } },
          { label: { fr: '« Je connais déjà la procédure. »', en: '“I already know the procedure.”' }, tag: 'ferme', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: 'Bien. Une fiche lue à voix haute ne s’efface plus. Le poste 15 est à vous pour six appels.', en: 'Good. A sheet read aloud cannot be erased. Desk 15 is yours for six calls.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: 'Alors lisez-la quand même. La relève n’aime pas les opérateurs qui croient savoir.', en: 'Then read it anyway. The relief does not like operators who think they know.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: '00 h 04. Le poste 15 décroche seul. Une voix de femme demande le poste 04.', en: '00:04. Desk 15 picks up on its own. A woman’s voice asks for desk 04.' } }] },
    ],
  },
  {
    id: 'n13_c02',
    label: { fr: 'Appel 2 — Le souffle sous la relève', en: 'Call 2 — The breath under the relief' },
    from: { fr: 'Berthe Lemoine — ligne 0', en: 'Berthe Lemoine — line 0' },
    number: '00 00',
    clock: '00 h 04',
    start: 'a',
    clues: ['n13_souffle_relais'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: 'Allô ? Ici Berthe. On m’a dit que vous prenez la relève. Avant de répondre, écoutez : il y a quelqu’un qui respire avant moi.', en: 'Hello? Berthe here. They told me you are taking the relief. Before you answer, listen: someone breathes before me.' } },
          { who: 'vous', text: { fr: 'Je n’entends que la ligne.', en: 'I only hear the line.' } },
          { who: 'appelant', text: { fr: 'La ligne, c’est quelqu’un. À la deuxième écoute, vous l’avez entendu : un souffle court, trop régulier, puis le prénom qu’on n’arrive pas à dire.', en: 'The line is someone. On the second listen, you heard it: a short, too-steady breath, then the name nobody manages to say.' } },
        ],
        choices: [
          {
            label: { fr: 'Écouter le souffle avec les indices cachés', en: 'Listen for the breath with the hidden clues' },
            tag: 'ecoute',
            next: 'b1',
            requiresHiddenClues: true,
            note: { fr: 'Les trois indices cachés de la Deuxième écoute confirment le souffle de la relève : la ligne 0 écoute avant de répondre.', en: 'The three hidden clues of the Second Listen confirm the relief breath: line 0 listens before answering.' },
          },
          { label: { fr: 'Prendre la relève sans écouter', en: 'Take the relief without listening' }, tag: 'presse', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: 'Voilà. Le souffle, l’hésitation sur « No… ra », le mot à l’envers : trois morceaux du même geste. La relève ne remplace personne, elle réécoute.', en: 'There. The breath, the hesitation over “No… ra”, the backward word: three pieces of the same gesture. The relief replaces nobody, it listens again.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: 'Vous répondrez quand même. Le souffle n’attend pas la permission.', en: 'You will answer anyway. The breath does not wait for permission.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: '00 h 22. Un technicien du centre appelle depuis le toit.', en: '00:22. A centre technician calls from the roof.' } }] },
    ],
  },
  {
    id: 'n13_c03',
    label: { fr: 'Appel 3 — La rumeur du relais', en: 'Call 3 — The repeater rumour' },
    from: { fr: 'Yanis Kaddour — technicien de nuit', en: 'Yanis Kaddour — night technician' },
    number: '01 44 08 00 15',
    clock: '00 h 22',
    start: 'a',
    clues: ['n13_faux_relais'],
    place: 'quai_relève',
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: 'Léo ? Yanis. Écoutez, j’ai trouvé pourquoi le poste 15 décroche tout seul : le relais de Mireval est resté allumé depuis 2011. Coupez-le et la relève s’arrête.', en: 'Léo? Yanis. Listen, I found why desk 15 picks up on its own: the Mireval repeater stayed on since 2011. Cut it and the relief stops.' } },
          { who: 'vous', text: { fr: 'Le relais a refroidi il y a quatre mois. Je l’ai vu.', en: 'The repeater went cold four months ago. I saw it.' } },
          { who: 'appelant', text: { fr: 'On croit l’avoir vu. Moi, je vous le dis : la relève passe par Mireval. Faites-moi confiance, c’est écrit nulle part mais c’est vrai.', en: 'You think you saw it. I am telling you: the relief goes through Mireval. Trust me, it is written nowhere but it is true.' } },
        ],
        choices: [
          { label: { fr: '« Je note votre version. »', en: '“I will note your version.”' }, tag: 'noter', next: 'b1', note: { fr: 'Yanis affirme que la relève passe par le relais de Mireval. Aucune fiche technique ne le confirme.', en: 'Yanis claims the relief goes through the Mireval repeater. No technical sheet confirms it.' } },
          { label: { fr: '« Le relais est froid, Yanis. »', en: '“The repeater is cold, Yanis.”' }, tag: 'ferme', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: 'Bien. Notez aussi que le quai de la relève est derrière le centre. C’est là que les fiches changent de main.', en: 'Good. Also note that the relief quay is behind the centre. That is where sheets change hands.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: 'Froid pour vous. Moi, j’entends encore la porteuse dans mon casque. Vous devriez vérifier avant de dire non.', en: 'Cold to you. I still hear the carrier in my headset. You should check before saying no.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: '00 h 41. Le standard demande une décision sur la rumeur du relais.', en: '00:41. The switchboard asks for a decision on the repeater rumour.' } }] },
    ],
  },
  {
    id: 'n13_c04',
    label: { fr: 'Appel 4 — La déduction de trop', en: 'Call 4 — One deduction too many' },
    from: { fr: 'Le standard — contrôle de fiabilité', en: 'The switchboard — reliability check' },
    number: '08 15 00',
    clock: '00 h 41',
    start: 'a',
    clues: ['n13_voix_poste15'],
    place: 'poste_15',
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'standard', text: { fr: 'Contrôle de fiabilité. Deux indices de cette nuit sont fragiles. La rumeur du relais en fait partie. Que faites-vous de la piste de Mireval ?', en: 'Reliability check. Two clues tonight are fragile. The repeater rumour is one of them. What do you do with the Mireval lead?' } },
          { who: 'appelant', text: { fr: 'Toutes les cinq minutes, le poste 15 répète : « Relève en attente, ne pas quitter le poste. » La voix vient d’une ligne en dérivation, pas du standard neuf.', en: 'Every five minutes, desk 15 repeats: “Relief pending, do not leave the desk.” The voice comes from a line wired in parallel, not from the new switchboard.' } },
        ],
        choices: [
          { label: { fr: 'Suivre la piste du relais de Mireval', en: 'Follow the Mireval repeater lead' }, tag: 'suivre', next: 'b_doute', doubt: true, note: { fr: 'Déduction appuyée sur la rumeur du relais : la piste de Mireval est fragile.', en: 'Deduction based on the repeater rumour: the Mireval lead is fragile.' } },
          { label: { fr: 'Vérifier la fiabilité de la rumeur', en: 'Check the reliability of the rumour' }, tag: 'verifier', next: 'b_verif', note: { fr: 'La rumeur du relais est écartée : la piste sûre passe par le poste 15 et la ligne en dérivation.', en: 'The repeater rumour is set aside: the safe lead goes through desk 15 and the parallel line.' } },
        ],
      },
      {
        id: 'b_doute',
        lines: [
          { who: 'systeme', text: { fr: 'PISTE PERDUE. Vous coupez l’alimentation du relais de Mireval : le relais est déjà froid. Pendant ce temps, le poste 15 décroche seul et la voix de femme change de phrase : « Relève refusée. »', en: 'LEAD LOST. You cut power to the Mireval repeater: it is already cold. Meanwhile, desk 15 picks up on its own and the woman’s voice changes its sentence: “Relief refused.”' } },
          { who: 'appelant', text: { fr: 'Vous avez suivi un indice faux. Le dialogue de la garde a changé : la voix ne vous parle plus comme à un opérateur, mais comme à quelqu’un qui a coupé la mauvaise ligne.', en: 'You followed a false clue. The shift’s dialogue has changed: the voice no longer speaks to you as an operator, but as someone who cut the wrong line.' } },
        ],
        choices: [
          { label: { fr: 'Revenir sur la déduction et vérifier la rumeur', en: 'Step back on the deduction and check the rumour' }, tag: 'revenir', next: 'b_verif', correctDoubt: true, note: { fr: 'Doute corrigé en cours de nuit : la piste du relais est abandonnée, le fil est réparé.', en: 'Doubt corrected during the night: the repeater lead is dropped, the thread is repaired.' } },
          { label: { fr: 'Continuer malgré la piste perdue', en: 'Go on despite the lost lead' }, tag: 'continuer', next: 'end_corrompu', doubtLost: true },
        ],
      },
      { id: 'b_verif', lines: [{ who: 'standard', text: { fr: 'Vérification faite : la rumeur ne tient pas. La ligne en dérivation du poste 15 est la seule piste fiable. Le dialogue reste clair.', en: 'Checked: the rumour does not hold. The parallel line on desk 15 is the only reliable lead. The dialogue stays clear.' } }], next: 'end' },
      {
        id: 'end_corrompu',
        lines: [
          { who: 'systeme', text: { fr: 'Le poste 15 reste bloqué sur « Relève refusée ». La garde continue, mais quelque chose s’est déchiré dans le fil.', en: 'Desk 15 stays stuck on “Relief refused”. The shift goes on, but something has torn in the thread.' } },
        ],
        next: 'end',
      },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: '01 h 12. Un appel arrive des Tilleuls, par le quai de la relève.', en: '01:12. A call comes from Les Tilleuls, through the relief quay.' } }] },
    ],
  },
  {
    id: 'n13_c05',
    label: { fr: 'Appel 5 — Les Tilleuls répondent', en: 'Call 5 — Les Tilleuls answer' },
    from: { fr: 'Hélène Ferrand — quai de la relève', en: 'Hélène Ferrand — relief quay' },
    number: '01 44 08 05 58',
    clock: '01 h 12',
    start: 'a',
    clues: ['n13_tilleuls_relais'],
    place: 'quai_relève',
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: 'Léo ? Hélène. Je suis sur le quai derrière le centre. Ils ont remis une pancarte : « Relève ». Et le mot TILLEULS est écrit à l’endroit, pour la première fois.', en: 'Léo? Hélène. I am on the quay behind the centre. They put up a sign: “Relief”. And the word TILLEULS is written the right way round, for the first time.' } },
          { who: 'vous', text: { fr: 'Qui a écrit ça ?', en: 'Who wrote that?' } },
          { who: 'appelant', text: { fr: 'La même main que la fiche de garde. Quelqu’un a entendu la deuxième écoute et a retourné le mot. Le quai attend votre réponse.', en: 'The same hand as the shift sheet. Someone heard the second listen and turned the word around. The quay waits for your answer.' } },
        ],
        choices: [
          { label: { fr: '« Dites-leur que je prends la relève. »', en: '“Tell them I am taking the relief.”' }, tag: 'doux', next: 'b1', note: { fr: 'Hélène confirme que le mot TILLEULS a été remis à l’endroit sur le quai de la relève.', en: 'Hélène confirms the word TILLEULS was turned the right way round on the relief quay.' } },
          { label: { fr: '« Qui vous a demandé de venir ? »', en: '“Who asked you to come?”' }, tag: 'question', next: 'b2' },
        ],
      },
      { id: 'b1', lines: [{ who: 'appelant', text: { fr: 'Je leur dis. Ils répondent tous ensemble : « À 05 h 58. »', en: 'I will tell them. They answer all together: “At 05:58.”' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'appelant', text: { fr: 'Personne. C’est ça, une relève : on vient sans qu’on vous appelle.', en: 'Nobody. That is what a relief is: you come without being called.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: '05 h 57. Le poste 15 sonne une dernière fois.', en: '05:57. Desk 15 rings one last time.' } }] },
    ],
  },
  {
    id: 'n13_c06',
    label: { fr: 'Appel 6 — La relève', en: 'Call 6 — The relief' },
    from: { fr: 'Le poste 15 — dernière ligne', en: 'Desk 15 — last line' },
    number: '00 15',
    clock: '05 h 57',
    start: 'a',
    clues: ['n13_heure_relève'],
    place: 'poste_15',
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'standard', text: { fr: '05 h 57. Il est l’heure. La fiche de garde dit : rendre le combiné à voix haute. Deux gestes s’offrent à vous.', en: '05:57. It is time. The shift sheet says: give the handset back out loud. Two gestures lie before you.' } },
          { who: 'appelant', text: { fr: 'Prendre la relève clôt la garde. Reprendre le fil corrigé n’est possible que si, cette nuit, vous avez reconnu un indice faux et êtes revenu sur votre déduction.', en: 'Taking the relief closes the shift. Retaking the repaired thread is only possible if, tonight, you recognised a false clue and stepped back on your deduction.' } },
        ],
        choices: [
          { label: { fr: 'Prendre la relève — rendre le combiné à 05 h 58', en: 'Take the relief — give the handset back at 05:58' }, tag: 'releve', final: 'relais', next: 'b1', note: { fr: 'Vous prenez la relève à voix haute : le poste 15 rend le combiné.', en: 'You take the relief out loud: desk 15 gives the handset back.' } },
          {
            label: { fr: 'Reprendre le fil corrigé — refermer le doute', en: 'Retake the repaired thread — close the doubt' },
            tag: 'corriger',
            final: 'corrige',
            next: 'b2',
            note: { fr: 'Vous reprenez le fil corrigé : le doute reconnu cette nuit est refermé.', en: 'You retake the repaired thread: the doubt recognised tonight is closed.' },
          },
        ],
      },
      { id: 'b1', lines: [{ who: 'standard', text: { fr: 'Relève prise. Le poste 15 rend le combiné. Derrière vous, le quai s’éclaire : quelqu’un d’autre prendra la prochaine garde.', en: 'Relief taken. Desk 15 gives the handset back. Behind you, the quay lights up: someone else will take the next shift.' } }], next: 'end' },
      { id: 'b2', lines: [{ who: 'standard', text: { fr: 'Fil réparé. Vous avez su reconnaître l’indice faux, revenir en arrière et reprendre la déduction juste. Le poste 15 se tait sans dette.', en: 'Thread repaired. You knew how to recognise the false clue, step back and take up the right deduction. Desk 15 falls silent debt-free.' } }], next: 'end' },
      { id: 'end', lines: [{ who: 'systeme', text: { fr: '05 h 58. La garde est terminée. Le centre 911 de Bellgrave ouvre sur le jour.', en: '05:58. The shift is over. The Bellgrave 911 centre opens onto daylight.' } }] },
    ],
  },
];

export const NIGHT13_CALL_COUNT = NIGHT13_CALLS.length;
export const NIGHT13_CLUE_COUNT = Object.keys(NIGHT13_CLUES).length;
export const NIGHT13_PLACE_IDS = ['poste_15', 'quai_relève'] as const;
export const NIGHT13_FINAL_CALL_ID = 'n13_c06';
export const NIGHT13_DOUBT_CALL_ID = 'n13_c04';
export const NIGHT13_DOUBT_NODE_ID = 'b_doute';

export function night13Call(id: string): Night13Call | undefined {
  return NIGHT13_CALLS.find((c) => c.id === id);
}

export function night13Node(call: Night13Call, nodeId: string | null): Night13Node | undefined {
  return call.nodes.find((n) => n.id === (nodeId ?? call.start)) ?? call.nodes.find((n) => n.id === call.start);
}
