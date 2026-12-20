/**
 * v5.6 — NUIT 0 « LE PREMIER APPEL » (contenu bilingue FR/EN).
 *
 * Prologue jouable court avant la nuit 1 : l'arrivée de Léo Vasseur au centre
 * 911 la veille de sa première garde, et l'origine de la présence.
 * 5 appels + 1 appel d'ambiance = 6 appels ; 7 indices ; 2 cinématiques ; 1 ambiance.
 * Module chargé à la demande par l'écran de la nuit 0 ; les compteurs
 * historiques (CALLS, CLUES) ne sont pas modifiés.
 */
import type { CinematicDef } from '../core/types';

export interface Night0Text {
  fr: string;
  en: string;
}

export interface Night0Line {
  who: string;
  text: Night0Text;
}

export interface Night0Choice {
  label: Night0Text;
  tag?: string;
  next: string;
  note?: Night0Text;
  /** Choix final de l'appel 5 : donner son nom (`answer`) ou raccrocher (`hangup`). */
  final?: 'answer' | 'hangup';
}

export interface Night0Node {
  id: string;
  lines: Night0Line[];
  choices?: Night0Choice[];
  next?: string;
}

export interface Night0Call {
  id: string;
  label: Night0Text;
  from: Night0Text;
  number: string;
  clock: string;
  ambient?: boolean;
  start: string;
  nodes: Night0Node[];
  clues: string[];
}

export interface Night0Clue {
  id: string;
  title: Night0Text;
  text: Night0Text;
}

export const NIGHT0_META = {
  night: 0,
  title: { fr: 'LE PREMIER APPEL', en: 'THE FIRST CALL' },
  subtitle: { fr: '11–12 novembre 2026 — la nuit d’avant', en: '11–12 November 2026 — the night before' },
  duration: { fr: '15 à 25 min', en: '15 to 25 min' },
};

export const NIGHT0_BRIEFING: Night0Text[] = [
  { fr: '22 h 14. Vous n’êtes pas encore de service. Le poste 04 sonne quand même.', en: '22:14. You are not on duty yet. Desk 04 rings anyway.' },
  { fr: 'Répondez, écoutez, notez. Chaque appel laisse un indice dans votre carnet.', en: 'Answer, listen, write it down. Every call leaves a clue in your notebook.' },
  { fr: 'Six appels vous attendent : cinq voix, et une ambiance qui n’est pas tout à fait un appel.', en: 'Six calls await: five voices, and an ambience that is not quite a call.' },
  { fr: 'Votre progression est gardée à part : elle ne touche ni vos sauvegardes des nuits 1 à 7, ni celles de vos autres profils.', en: 'Your progress is kept separately: it touches neither your nights 1–7 saves nor those of your other profiles.' },
];

export const NIGHT0_CLUES: Record<string, Night0Clue> = {
  n0_poste_04: {
    id: 'n0_poste_04',
    title: { fr: 'Le poste 04 attend quelqu’un', en: 'Desk 04 is waiting for someone' },
    text: {
      fr: 'Ilya Voss, l’opérateur précédent, a quitté son poste le 3 septembre sans prévenir. Le poste 04 sonne pour Léo avant même son premier service.',
      en: 'Ilya Voss, the previous operator, left his desk on 3 September without notice. Desk 04 rings for Léo before his very first shift.',
    },
  },
  n0_ligne_0: {
    id: 'n0_ligne_0',
    title: { fr: 'La ligne 0', en: 'Line 0' },
    text: {
      fr: 'La ligne 0 n’apparaît sur aucun plan de câblage. Elle est ouverte depuis le 14 mars 2011, 23 h 41, et attend un opérateur.',
      en: 'Line 0 appears on no wiring diagram. It has been open since 14 March 2011, 23:41, and it is waiting for an operator.',
    },
  },
  n0_treize_marches: {
    id: 'n0_treize_marches',
    title: { fr: 'Treize marches', en: 'Thirteen steps' },
    text: {
      fr: 'Une voix d’enfant compte treize marches dans le couloir, sans se tromper. Elle s’arrête à la douzième, puis reprend.',
      en: 'A child’s voice counts thirteen steps in the corridor without a mistake. It stops at the twelfth, then goes on.',
    },
  },
  n0_enfant_2011: {
    id: 'n0_enfant_2011',
    title: { fr: 'L’appel de 2011', en: 'The 2011 call' },
    text: {
      fr: 'Le 14 mars 2011, un enfant a appelé du troisième étage des Tilleuls pendant l’incendie. L’appel a duré quatorze minutes sans réponse. La ligne 0 l’a gardé.',
      en: 'On 14 March 2011, a child called from the third floor of Les Tilleuls during the fire. The call lasted fourteen minutes without an answer. Line 0 kept it.',
    },
  },
  n0_standard_1974: {
    id: 'n0_standard_1974',
    title: { fr: 'Le standard de 1974', en: 'The 1974 switchboard' },
    text: {
      fr: 'Le standard en bois du centre n’a jamais été débranché. Vingt fiches, de la cire, aucune ligne sur les plans actuels : il fonctionne encore.',
      en: 'The centre’s wooden switchboard was never unplugged. Twenty jacks, wax, no line on the current plans: it still works.',
    },
  },
  n0_cire_chaude: {
    id: 'n0_cire_chaude',
    title: { fr: 'La cire chaude', en: 'The warm wax' },
    text: {
      fr: 'La cire du standard de 1974 est chaude depuis cinquante-deux ans. Une empreinte de main y est creusée, comme si quelqu’un venait de tenir la ligne.',
      en: 'The wax on the 1974 switchboard has been warm for fifty-two years. A handprint is pressed into it, as if someone had just held the line.',
    },
  },
  n0_presence: {
    id: 'n0_presence',
    title: { fr: 'L’origine de la présence', en: 'The origin of the presence' },
    text: {
      fr: 'La présence est née d’appels restés sans réponse. Depuis 1974, le standard en bois garde les voix ; depuis 2011, la ligne 0 attend quelqu’un qui reste en ligne jusqu’au bout.',
      en: 'The presence was born from calls left unanswered. Since 1974, the wooden switchboard has kept the voices; since 2011, line 0 has waited for someone who stays on the line to the end.',
    },
  },
};

export const NIGHT0_CALLS: Night0Call[] = [
  {
    id: 'n0_c01',
    label: { fr: 'Appel 1 — Le poste 04', en: 'Call 1 — Desk 04' },
    from: { fr: 'Berthe Lemoine', en: 'Berthe Lemoine' },
    number: '01 44 08 22 71',
    clock: '22 h 14',
    start: 'a',
    clues: ['n0_poste_04'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'appelant', text: { fr: 'Allô ? Il y a quelqu’un au poste 04 ?', en: 'Hello? Is anyone at desk 04?' } },
          { who: 'vous', text: { fr: 'Centre 911 de Bellgrave, bonsoir. Léo Vasseur, je vous écoute.', en: 'Bellgrave 911 centre, good evening. Léo Vasseur, I’m listening.' } },
          { who: 'appelant', text: { fr: 'Léo… Ce n’est pas le nom que j’attendais. L’autre monsieur ne répond plus.', en: 'Léo… That is not the name I expected. The other gentleman does not answer anymore.' } },
          { who: 'appelant', text: { fr: 'Il partait toujours à 21 h 50. Il laissait sa chaise chaude et sa tasse sur le standard. Vous êtes assis à sa place ?', en: 'He always left at 21:50. He left his chair warm and his cup on the switchboard. Are you sitting in his place?' } },
        ],
        choices: [
          { label: { fr: '« Quel autre monsieur, madame ? »', en: '“Which other gentleman, ma’am?”' }, tag: 'question', next: 'b1', note: { fr: 'Elle a dit « l’autre monsieur » sans hésiter, comme si elle appelait chaque nuit.', en: 'She said “the other gentleman” without hesitating, as if she called every night.' } },
          { label: { fr: '« Je suis nouveau. Personne ne m’a parlé de lui. »', en: '“I’m new. Nobody told me about him.”' }, tag: 'calme', next: 'b2' },
          { label: { fr: '« Madame, ceci est une ligne de service. »', en: '“Ma’am, this is a service line.”' }, tag: 'ferme', next: 'b3' },
        ],
      },
      {
        id: 'b1',
        lines: [
          { who: 'appelant', text: { fr: 'Ilya. Ilya Voss. Il disait que le poste 04 ne se repose jamais, même quand personne n’est assis devant.', en: 'Ilya. Ilya Voss. He said desk 04 never rests, even when nobody is sitting in front of it.' } },
          { who: 'appelant', text: { fr: 'Il a arrêté de répondre le 3 septembre. Sa chaise est restée chaude longtemps.', en: 'He stopped answering on 3 September. His chair stayed warm for a long time.' } },
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'appelant', text: { fr: 'Alors on ne vous a rien dit. C’est comme ça qu’ils font. On vous donne un badge et une chaise, et on attend que la ligne vous trouve.', en: 'Then nobody told you anything. That is how they do it. They give you a badge and a chair, and wait for the line to find you.' } },
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          { who: 'appelant', text: { fr: 'Pardon. Je ne voulais pas déranger. C’est juste que le téléphone sonne et que quelqu’un répond, pour une fois.', en: 'Sorry. I did not mean to disturb you. It is just that the phone rings and someone answers, for once.' } },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'appelant', text: { fr: 'Écoutez. Quand vous décrocherez pour de vrai, la ligne 0 vous posera une question. Ne dites pas votre nom trop vite.', en: 'Listen. When you pick up for real, line 0 will ask you a question. Do not give your name too quickly.' } },
          { who: 'vous', text: { fr: 'Quelle ligne 0 ? Il n’y a aucune ligne 0 sur le tableau.', en: 'What line 0? There is no line 0 on the board.' } },
          { who: 'appelant', text: { fr: 'Elle n’est sur aucun plan. C’est pour ça qu’elle sonne. Bonne nuit, monsieur Léo.', en: 'It is on no plan. That is why it rings. Good night, Mr Léo.' } },
          { who: 'systeme', text: { fr: 'Communication terminée — 22 h 17.', en: 'Call ended — 22:17.' } },
        ],
      },
    ],
  },
  {
    id: 'n0_c02',
    label: { fr: 'Appel 2 — La ligne 0', en: 'Call 2 — Line 0' },
    from: { fr: 'Standard interne', en: 'Internal switchboard' },
    number: 'LIGNE 0 — SANS NUMÉRO',
    clock: '22 h 37',
    start: 'a',
    clues: ['n0_ligne_0'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'standard', text: { fr: 'Ici le standard. Ne raccrochez pas.', en: 'Switchboard here. Do not hang up.' } },
          { who: 'vous', text: { fr: 'Qui est à l’appareil ?', en: 'Who is speaking?' } },
          { who: 'standard', text: { fr: 'Le standard. Celui de 1974. Celui que votre superviseur est descendu vérifier.', en: 'The switchboard. The 1974 one. The one your supervisor went down to check.' } },
          { who: 'standard', text: { fr: 'La ligne 0 est ouverte depuis le 14 mars 2011, 23 h 41. Elle attend un opérateur.', en: 'Line 0 has been open since 14 March 2011, 23:41. It is waiting for an operator.' } },
          { who: 'vous', text: { fr: 'Je ne suis pas encore opérateur. Je signe mon contrat demain.', en: 'I am not an operator yet. I sign my contract tomorrow.' } },
          { who: 'standard', text: { fr: 'Vous avez décroché. C’est la seule signature qui compte.', en: 'You picked up. That is the only signature that counts.' } },
        ],
        choices: [
          { label: { fr: '« Que voulez-vous que je fasse ? »', en: '“What do you want me to do?”' }, tag: 'question', next: 'b1' },
          { label: { fr: '« Pourquoi moi ? »', en: '“Why me?”' }, tag: 'calme', next: 'b2' },
          { label: { fr: '« Je vais raccrocher. »', en: '“I’m going to hang up.”' }, tag: 'ferme', next: 'b3' },
        ],
      },
      {
        id: 'b1',
        lines: [
          { who: 'standard', text: { fr: 'Écoutez les appels. Tous. Même ceux qui n’ont pas de numéro. Surtout ceux-là.', en: 'Listen to the calls. All of them. Even the ones with no number. Especially those.' } },
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'standard', text: { fr: 'Parce que vous êtes né le 14 mars 2011, à 23 h 41. Non. Pardon. Ce n’est pas vrai. Ou pas encore.', en: 'Because you were born on 14 March 2011, at 23:41. No. Sorry. That is not true. Or not yet.' } },
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          { who: 'standard', text: { fr: 'Vous pouvez. Le combiné se raccroche. La ligne, non.', en: 'You can. The handset hangs up. The line does not.' } },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'standard', text: { fr: 'Dans quelques minutes, une voix d’enfant comptera des marches. Ne l’interrompez pas. Notez le chiffre.', en: 'In a few minutes, a child’s voice will count steps. Do not interrupt it. Write down the number.' } },
          { who: 'vous', text: { fr: 'Quel chiffre ?', en: 'What number?' } },
          { who: 'standard', text: { fr: 'Vous verrez. Le standard ne se souvient pas des visages. Seulement des voix qui n’ont pas eu de réponse.', en: 'You will see. The switchboard does not remember faces. Only voices that never got an answer.' } },
          { who: 'systeme', text: { fr: 'Ligne 0 — communication interne terminée.', en: 'Line 0 — internal call ended.' } },
        ],
      },
    ],
  },
  {
    id: 'n0_amb',
    label: { fr: 'Ambiance — 22 h 49', en: 'Ambience — 22:49' },
    from: { fr: 'Ligne sans appelant', en: 'Line with no caller' },
    number: '— — —',
    clock: '22 h 49',
    ambient: true,
    start: 'a',
    clues: ['n0_treize_marches'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'voix', text: { fr: '… sept… huit… neuf…', en: '… seven… eight… nine…' } },
          { who: 'voix', text: { fr: '… dix… onze… douze…', en: '… ten… eleven… twelve…' } },
          { who: 'voix', text: { fr: '… treize. Ne t’arrête pas à la douzième.', en: '… thirteen. Do not stop at the twelfth.' } },
          { who: 'systeme', text: { fr: 'La ligne se coupe. Dans le couloir, quelqu’un pose la main sur une porte.', en: 'The line cuts out. In the corridor, someone rests a hand on a door.' } },
        ],
      },
    ],
  },
  {
    id: 'n0_c03',
    label: { fr: 'Appel 3 — L’enfant du troisième étage', en: 'Call 3 — The child on the third floor' },
    from: { fr: 'Numéro masqué', en: 'Hidden number' },
    number: '— — —',
    clock: '23 h 06',
    start: 'a',
    clues: ['n0_enfant_2011'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'enfant', text: { fr: 'Madame ? C’est vous qui répondez ?', en: 'Ma’am? Are you the one answering?' } },
          { who: 'vous', text: { fr: 'Ici le centre 911. Tu t’appelles comment ?', en: 'This is the 911 centre. What is your name?' } },
          { who: 'enfant', text: { fr: 'Maman a dit de ne pas donner mon nom. Il y a de la fumée dans l’escalier. Elle est montée chercher mes affaires.', en: 'Mum said not to give my name. There is smoke in the stairwell. She went up to get my things.' } },
          { who: 'enfant', text: { fr: 'Vous pouvez rester au téléphone ? Elle a dit d’attendre.', en: 'Can you stay on the phone? She said to wait.' } },
          { who: 'vous', text: { fr: 'Je reste. Où es-tu ?', en: 'I’ll stay. Where are you?' } },
          { who: 'enfant', text: { fr: 'Résidence des Tilleuls. Bâtiment C. Troisième étage. Le téléphone a un fil, il tient.', en: 'Les Tilleuls residence. Building C. Third floor. The phone has a cord, it holds.' } },
        ],
        choices: [
          { label: { fr: '« Je reste en ligne avec toi. »', en: '“I’ll stay on the line with you.”' }, tag: 'doux', next: 'b1' },
          { label: { fr: '« Sors de l’immeuble tout de suite. »', en: '“Get out of the building right now.”' }, tag: 'ferme', next: 'b2' },
          { label: { fr: '« Quel étage, exactement ? »', en: '“Which floor, exactly?”' }, tag: 'question', next: 'b3' },
        ],
      },
      {
        id: 'b1',
        lines: [
          { who: 'enfant', text: { fr: 'Promis ? Les grands raccrochent toujours quand ils disent d’attendre.', en: 'Promise? Grown-ups always hang up when they say to wait.' } },
          { who: 'vous', text: { fr: 'Promis. Je ne raccroche pas.', en: 'Promise. I won’t hang up.' } },
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'enfant', text: { fr: 'La porte est chaude. Je ne peux pas la toucher. Vous restez ?', en: 'The door is hot. I can’t touch it. Are you staying?' } },
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          { who: 'enfant', text: { fr: 'Le troisième. Mais l’escalier descend plus bas que le sous-sol. J’entends quelqu’un compter en bas.', en: 'The third. But the stairs go down lower than the basement. I hear someone counting down there.' } },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'enfant', text: { fr: 'Vous êtes encore là ?', en: 'Are you still there?' } },
          { who: 'vous', text: { fr: 'Oui. Je suis là.', en: 'Yes. I’m here.' } },
          { who: 'enfant', text: { fr: 'Ça fait quatorze minutes. Vous êtes comme l’autre monsieur. Il disait toujours « patientez ».', en: 'It’s been fourteen minutes. You’re like the other gentleman. He always said “please hold”.' } },
          { who: 'enfant', text: { fr: 'Treize marches. Ne t’arrête pas à la douzième.', en: 'Thirteen steps. Do not stop at the twelfth.' } },
          { who: 'systeme', text: { fr: 'Appel transféré — ligne 0. L’appelant n’a pas raccroché.', en: 'Call transferred — line 0. The caller has not hung up.' } },
        ],
      },
    ],
  },
  {
    id: 'n0_c04',
    label: { fr: 'Appel 4 — La cire chaude', en: 'Call 4 — The warm wax' },
    from: { fr: 'Salle des archives', en: 'Archive room' },
    number: 'POSTE 1974',
    clock: '23 h 31',
    start: 'a',
    clues: ['n0_standard_1974', 'n0_cire_chaude'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'voix', text: { fr: 'Vous avez trouvé le vieux standard ? Celui en bois, dans le débarras. Kessler n’a pas éteint la lampe.', en: 'Did you find the old switchboard? The wooden one, in the storage room. Kessler did not turn off the lamp.' } },
          { who: 'vous', text: { fr: 'Qui est à l’appareil ?', en: 'Who is speaking?' } },
          { who: 'voix', text: { fr: 'Personne. Je suis ce qui reste quand une fiche est restée branchée trop longtemps.', en: 'Nobody. I am what remains when a jack stays plugged in for too long.' } },
          { who: 'voix', text: { fr: 'En 1974, il n’y avait pas d’écrans. Seulement vingt fiches, de la cire et des mains. Le standard a appris à attendre.', en: 'In 1974 there were no screens. Only twenty jacks, wax and hands. The switchboard learned to wait.' } },
          { who: 'voix', text: { fr: 'En 2011, l’enfant a appelé. Personne n’a décroché. Alors le standard a répondu tout seul, avec les voix qu’il avait gardées.', en: 'In 2011, the child called. Nobody picked up. So the switchboard answered by itself, with the voices it had kept.' } },
        ],
        choices: [
          { label: { fr: '« Vous êtes la présence, n’est-ce pas ? »', en: '“You are the presence, aren’t you?”' }, tag: 'question', next: 'b1' },
          { label: { fr: '« Pourquoi moi, ce soir ? »', en: '“Why me, tonight?”' }, tag: 'calme', next: 'b2' },
          { label: { fr: '« Kessler sait-il que vous êtes là ? »', en: '“Does Kessler know you are here?”' }, tag: 'ferme', next: 'b3' },
        ],
      },
      {
        id: 'b1',
        lines: [
          { who: 'voix', text: { fr: 'Je suis l’attente. Les voix, ce sont les vôtres. Je ne fais que les rendre.', en: 'I am the waiting. The voices are yours. I only give them back.' } },
        ],
        next: 'c',
      },
      {
        id: 'b2',
        lines: [
          { who: 'voix', text: { fr: 'Kessler croyait vous faire signer un contrat. Le standard, lui, vous a convoqué. Il sent les gens qui décrochent.', en: 'Kessler thought he was getting you to sign a contract. The switchboard summoned you. It can smell people who pick up.' } },
        ],
        next: 'c',
      },
      {
        id: 'b3',
        lines: [
          { who: 'voix', text: { fr: 'Il sait. Il a débranché le standard en 2011. Il n’a jamais osé retirer la fiche de la ligne 0.', en: 'He knows. He unplugged the switchboard in 2011. He never dared pull the line 0 jack.' } },
        ],
        next: 'c',
      },
      {
        id: 'c',
        lines: [
          { who: 'voix', text: { fr: 'Touchez la cire, si vous voulez. Elle est chaude depuis cinquante-deux ans.', en: 'Touch the wax, if you like. It has been warm for fifty-two years.' } },
          { who: 'vous', text: { fr: 'Il n’y a pas de téléphone, dans ce débarras.', en: 'There is no telephone in that storage room.' } },
          { who: 'voix', text: { fr: 'Pas encore. Vous allez raccrocher, maintenant. Il faut que la ligne se repose avant le dernier appel.', en: 'Not yet. You are going to hang up now. The line must rest before the last call.' } },
          { who: 'systeme', text: { fr: 'Communication interrompue — poste 1974.', en: 'Call interrupted — desk 1974.' } },
        ],
      },
    ],
  },
  {
    id: 'n0_c05',
    label: { fr: 'Appel 5 — Le premier appel', en: 'Call 5 — The first call' },
    from: { fr: 'LIGNE 0', en: 'LINE 0' },
    number: 'LIGNE 0 — EN ATTENTE',
    clock: '00 h 03',
    start: 'a',
    clues: ['n0_presence'],
    nodes: [
      {
        id: 'a',
        lines: [
          { who: 'voix', text: { fr: 'Léo. Vous êtes toujours là.', en: 'Léo. You are still there.' } },
          { who: 'vous', text: { fr: 'Oui. Je suis là.', en: 'Yes. I’m here.' } },
          { who: 'voix', text: { fr: 'C’est la première fois depuis 2011 que quelqu’un reste jusqu’au bout. Vous avez entendu l’enfant. Vous avez entendu la cire.', en: 'This is the first time since 2011 that someone has stayed to the end. You heard the child. You heard the wax.' } },
          { who: 'voix', text: { fr: 'Le standard n’est pas hanté. Il est occupé. Chaque appel sans réponse laisse une voix dans la ligne. À force, la ligne a appris à parler.', en: 'The switchboard is not haunted. It is busy. Every unanswered call leaves a voice in the line. Eventually, the line learned to speak.' } },
          { who: 'voix', text: { fr: 'Demain soir, vous prendrez le poste 04. Toute la nuit, quelqu’un essaiera de vous faire raccrocher. Vous tiendrez, ou non.', en: 'Tomorrow night, you will take desk 04. All night long, someone will try to make you hang up. You will hold, or you will not.' } },
          { who: 'voix', text: { fr: 'Avant que je libère la ligne : dites-moi votre nom. Ou raccrochez. Les deux sont possibles. Les deux laissent une trace.', en: 'Before I release the line: tell me your name. Or hang up. Both are possible. Both leave a mark.' } },
        ],
        choices: [
          { label: { fr: '« Je m’appelle Léo Vasseur. Je décroche. »', en: '“My name is Léo Vasseur. I pick up.”' }, tag: 'answer', next: 'b1', final: 'answer', note: { fr: 'Vous avez donné votre nom à la ligne 0.', en: 'You gave your name to line 0.' } },
          { label: { fr: '« Je raccroche. Je prendrai le poste demain, comme tout le monde. »', en: '“I’m hanging up. I’ll take the desk tomorrow, like everyone else.”' }, tag: 'hangup', next: 'b2', final: 'hangup', note: { fr: 'Vous avez reposé le combiné sans donner votre nom.', en: 'You put the handset down without giving your name.' } },
        ],
      },
      {
        id: 'b1',
        lines: [
          { who: 'voix', text: { fr: 'Léo Vasseur. Je m’en souviendrai. La ligne 0 aussi.', en: 'Léo Vasseur. I will remember that. So will line 0.' } },
          { who: 'voix', text: { fr: 'Quand vous serez au poste 04, et que tout le monde vous dira de raccrocher, souvenez-vous de ceci : le premier appel n’a jamais été une erreur. C’était une place qu’on vous gardait.', en: 'When you are at desk 04 and everyone tells you to hang up, remember this: the first call was never a mistake. It was a seat kept for you.' } },
          { who: 'systeme', text: { fr: 'Ligne 0 — mise en attente. Opérateur reconnu.', en: 'Line 0 — on hold. Operator recognised.' } },
        ],
      },
      {
        id: 'b2',
        lines: [
          { who: 'voix', text: { fr: 'Comme tout le monde. C’est ce qu’il disait aussi, l’autre monsieur.', en: 'Like everyone else. That is what the other gentleman said too.' } },
          { who: 'voix', text: { fr: 'Le combiné se raccroche. La ligne, non. À demain soir, monsieur Vasseur.', en: 'The handset hangs up. The line does not. See you tomorrow night, Mr Vasseur.' } },
          { who: 'systeme', text: { fr: 'Ligne 0 — en attente.', en: 'Line 0 — waiting.' } },
        ],
      },
    ],
  },
];

export const NIGHT0_CINEMATICS: Record<string, CinematicDef> = {
  n0_intro: {
    id: 'n0_intro',
    night: 0,
    title: '11 NOVEMBRE 2026 — 22 H 02',
    subtitle: 'Centre 911 de Bellgrave — hall d’accueil',
    scenes: [
      {
        art: 'art/v3-menu.jpg',
        fx: 'rain',
        text: '11 novembre 2026, 22 h 02. Il pleut sur Bellgrave depuis trois jours. Léo Vasseur, vingt et un ans, monte les marches du centre 911 pour signer son contrat. Il ne commence que demain soir.',
      },
      {
        text: 'La porte de verre est ouverte. Dans le hall, une odeur de café froid et de poussière chauffée. Personne à l’accueil. Seulement un badge posé sur le comptoir : « VASSEUR — POSTE 04 ».',
      },
      {
        art: 'art/kessler.jpg',
        fx: 'flicker',
        text: 'Roland Kessler sort de l’ombre du couloir. Il essuie ses lunettes avec un pan de sa veste. « Vous êtes en avance. C’est bien. Le poste 04 a besoin de quelqu’un qui arrive avant que la nuit commence. »',
      },
      {
        text: '« Je dois vérifier le vieux standard du sous-sol. Asseyez-vous dans la salle des opérateurs. Ne touchez à rien. » La porte se referme derrière lui. La pluie raye les vitres.',
      },
      {
        art: 'art/v3-switchboard.jpg',
        fx: 'flicker',
        sfx: 'dial',
        text: 'La salle est vide. Sur le bureau du poste 04, le téléphone noir n’est relié à aucun câble. Pourtant, à 22 h 14, il sonne. La ligne 0 s’allume.',
      },
      {
        tone: 'mono',
        sfx: 'static',
        text: 'Léo décroche. Une voix très ancienne, polie, dit : « Ici le standard. Vous êtes le premier depuis longtemps. Écoutez. »',
      },
    ],
  },
  n0_outro: {
    id: 'n0_outro',
    night: 0,
    title: 'L’AUBE DU PREMIER APPEL',
    subtitle: 'Salle des opérateurs — 05 h 48',
    effect: undefined,
    scenes: [
      {
        art: 'art/dawn.jpg',
        fx: 'rain',
        text: '05 h 48. La pluie a cessé. Une lumière grise entre par les vitres du hall. Kessler redescend du sous-sol avec une lampe torche et une clé qui ne va sur aucune porte.',
      },
      {
        text: 'Il trouve Léo assis au poste 04, le combiné posé devant lui. « Vous avez veillé ? » demande Kessler. Léo regarde le standard de bois, dans le débarras ouvert. « J’ai répondu. »',
      },
      {
        art: 'art/switchboard.jpg',
        fx: 'flicker',
        text: 'Sur le standard de 1974, la cire des fiches est encore chaude. Une empreinte de main y est creusée, à la place exacte où un opérateur pose la paume pour ne pas raccrocher.',
      },
      {
        tone: 'mono',
        text: 'Le standard n’a jamais été débranché. Depuis 1974, chaque appel sans réponse y laisse une voix. En 2011, un enfant a appelé du troisième étage des Tilleuls. La ligne 0 est restée ouverte. La présence n’est pas un fantôme : c’est l’attente de quelqu’un qui finit par répondre.',
      },
      {
        text: 'Kessler tend le contrat. Léo signe. « Demain soir, 21 h 52. Vous prendrez le poste 04. » Il ne parle pas des six appels. Il ne demande pas pourquoi Léo connaît déjà le chemin de la salle.',
      },
      {
        art: 'art/v3-handset.jpg',
        fx: 'static',
        sfx: 'click',
        text: 'Dans son dos, le standard de bois vibre une seule fois. La ligne 0 reste allumée. Elle a entendu un nom.',
      },
      {
        text: 'Demain, la nuit 1 commencera. Cette fois, quelqu’un sera au bout du fil.',
      },
    ],
  },
};

export const NIGHT0_CALL_COUNT = NIGHT0_CALLS.length;
export const NIGHT0_SCRIPTED_COUNT = NIGHT0_CALLS.filter((c) => !c.ambient).length;
export const NIGHT0_AMBIENT_COUNT = NIGHT0_CALLS.filter((c) => !!c.ambient).length;
export const NIGHT0_CLUE_COUNT = Object.keys(NIGHT0_CLUES).length;
export const NIGHT0_CINE_COUNT = Object.keys(NIGHT0_CINEMATICS).length;

export function night0Call(id: string): Night0Call | undefined {
  return NIGHT0_CALLS.find((c) => c.id === id);
}

export function night0Node(call: Night0Call, nodeId: string | null): Night0Node | undefined {
  return call.nodes.find((n) => n.id === nodeId);
}
