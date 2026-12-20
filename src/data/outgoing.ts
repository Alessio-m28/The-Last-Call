/**
 * v5.7 — LES APPELS SORTANTS (contenu bilingue FR/EN).
 *
 * Six numéros composables depuis le Dossier Bellgrave (onglet « Sortants »)
 * et depuis la nuit en cours (bouton HUD « APPELS »). Chaque appel coûte du
 * temps sur l'horloge de la nuit. Un premier appel peut donner un indice,
 * fermer une piste ou déclencher un événement inattendu.
 */
export interface OutgoingText {
  fr: string;
  en: string;
}

export interface OutgoingLine {
  who: 'vous' | 'voix';
  text: OutgoingText;
}

export type OutgoingKind = 'clue' | 'close' | 'event';

export interface OutgoingRequirement {
  /** Nombre de nuits terminées requis (nuits 1 à 7). */
  night?: number;
  /** Indice requis dans le Dossier ou la nuit en cours. */
  clue?: string;
}

export interface OutgoingDef {
  id: string;
  name: OutgoingText;
  role: OutgoingText;
  number: string;
  costMinutes: number;
  kind: OutgoingKind;
  requires: OutgoingRequirement;
  /** Indice ajouté au premier appel (kind 'clue'). */
  clueId?: string;
  /** Drapeau posé au premier appel (kind 'close' ou 'event'). */
  flag?: string;
  lines: OutgoingLine[];
  outcome: OutgoingText;
}

export const OUTGOING_NUMBERS: OutgoingDef[] = [
  {
    id: 'out_ines',
    name: { fr: 'Inès Ferrand', en: 'Inès Ferrand' },
    role: { fr: 'Opératrice 911 — poste 02', en: '911 operator — desk 02' },
    number: '01 44 08 22 02',
    costMinutes: 4,
    kind: 'clue',
    requires: { night: 1 },
    clueId: 'out_ines_pause',
    lines: [
      {
        who: 'vous',
        text: { fr: 'Inès ? C’est Léo. Je te réveille ?', en: 'Inès? It’s Léo. Did I wake you?' },
      },
      {
        who: 'voix',
        text: {
          fr: 'Non. Je dors peu depuis que tu as pris le poste 04. Tu appelles depuis le poste, là ?',
          en: 'No. I sleep little since you took desk 04. Are you calling from the desk right now?',
        },
      },
      {
        who: 'vous',
        text: { fr: 'Oui. Je voulais te demander quelque chose sur la ligne 0.', en: 'Yes. I wanted to ask you something about line 0.' },
      },
      {
        who: 'voix',
        text: {
          fr: 'Ne reste jamais seule sur cette ligne après 02 h 00. Si le standard se tait, raccroche et note l’heure. Moi, je ne décroche plus le poste 02 la nuit.',
          en: 'Never stay alone on that line after 02:00. If the switchboard goes quiet, hang up and write down the time. I don’t pick up desk 02 at night anymore.',
        },
      },
    ],
    outcome: {
      fr: 'Inès vous confie la règle de la pause : après 02 h 00, sur la ligne 0, le silence est un signal. Vous notez l’heure et le numéro du poste 02.',
      en: 'Inès tells you the break rule: after 02:00, on line 0, silence is a signal. You write down the time and desk 02’s number.',
    },
  },
  {
    id: 'out_commissariat',
    name: { fr: 'Commissariat de Bellgrave', en: 'Bellgrave police station' },
    role: { fr: 'Accueil des plaintes — ligne publique', en: 'Front desk — public line' },
    number: '01 44 08 17 00',
    costMinutes: 6,
    kind: 'close',
    requires: { clue: 'ligne_0' },
    flag: 'track_closed:commissariat_2011',
    lines: [
      {
        who: 'voix',
        text: { fr: 'Commissariat de Bellgrave, brigadier Rondeau. Que puis-je pour vous ?', en: 'Bellgrave police station, Sergeant Rondeau. How can I help?' },
      },
      {
        who: 'vous',
        text: { fr: 'Je voudrais consulter le dossier de l’incendie des Tilleuls, mars 2011.', en: 'I would like to see the file on the Les Tilleuls fire, March 2011.' },
      },
      {
        who: 'voix',
        text: {
          fr: 'L’incendie des Tilleuls ? Il a été classé « accident électrique » en 2011. Aucune pièce n’a été ajoutée depuis. Tout appel à ce sujet est transmis à SUTURE Télécoms.',
          en: 'The Les Tilleuls fire? It was closed as “electrical accident” in 2011. Nothing has been added since. Any call about it is forwarded to SUTURE Télécoms.',
        },
      },
      {
        who: 'voix',
        text: { fr: 'Je vous conseille de ne pas rappeler, monsieur. Bonne nuit.', en: 'I advise you not to call back, sir. Good night.' },
      },
    ],
    outcome: {
      fr: 'Piste fermée : le commissariat n’ouvrira pas le dossier de 2011. Toute demande est renvoyée à SUTURE. Vous rayez la ligne « plainte » de votre carnet.',
      en: 'Track closed: the police station will not reopen the 2011 file. Every request is sent back to SUTURE. You cross the “report” line off your notebook.',
    },
  },
  {
    id: 'out_helene',
    name: { fr: 'Hélène Ferrand', en: 'Hélène Ferrand' },
    role: { fr: 'Voisine des Tilleuls — 74 ans', en: 'Les Tilleuls neighbour — 74' },
    number: '01 44 09 31 46',
    costMinutes: 5,
    kind: 'clue',
    requires: { clue: 'ferrand_temoin' },
    clueId: 'out_helene_depot',
    lines: [
      {
        who: 'voix',
        text: { fr: 'Allô ? C’est vous, monsieur du poste quatre ?', en: 'Hello? Is that you, the gentleman from desk four?' },
      },
      {
        who: 'vous',
        text: { fr: 'Léo Vasseur, madame Ferrand. J’ai vu votre nom dans une décharge SUTURE.', en: 'Léo Vasseur, Mrs Ferrand. I saw your name on a SUTURE release form.' },
      },
      {
        who: 'voix',
        text: {
          fr: 'Ils m’ont dit que c’était pour l’assurance. Trois mille euros et ne plus jamais parler de l’escalier de service. Mais l’escalier, je l’ai entendu ce soir-là. Quelqu’un montait avec une lampe.',
          en: 'They told me it was for the insurance. Three thousand euros and never speak of the service stairs again. But I heard the stairs that night. Someone was going up with a torch.',
        },
      },
      {
        who: 'voix',
        text: { fr: 'Ne dites pas à ma fille que je vous ai parlé. Et ne raccrochez pas trop vite si le standard vous répond.', en: 'Do not tell my daughter I spoke to you. And do not hang up too fast if the switchboard answers.' },
      },
    ],
    outcome: {
      fr: 'Hélène Ferrand confirme une décharge signée contre le silence et une lampe dans l’escalier de service le 14 mars 2011. Vous ajoutez le dépôt de plainte avorté au Dossier.',
      en: 'Hélène Ferrand confirms a release form signed for silence and a torch on the service stairs on 14 March 2011. You add the aborted report to the Dossier.',
    },
  },
  {
    id: 'out_yanis',
    name: { fr: 'Yanis Kaddour', en: 'Yanis Kaddour' },
    role: { fr: 'Témoin de la route de Mireval — 19 ans', en: 'Route de Mireval witness — 19' },
    number: '06 44 08 90 12',
    costMinutes: 7,
    kind: 'close',
    requires: { clue: 'voiture_suture' },
    flag: 'track_closed:yanis_route',
    lines: [
      {
        who: 'voix',
        text: { fr: 'Oui ? Il est presque trois heures, qui est-ce ?', en: 'Yes? It’s almost three, who is this?' },
      },
      {
        who: 'vous',
        text: { fr: 'Léo, du centre 911. Vous avez vu la camionnette blanche sur le pont des Tilleuls ?', en: 'Léo, from the 911 centre. You saw the white van on the Les Tilleuls bridge?' },
      },
      {
        who: 'voix',
        text: {
          fr: 'J’ai déjà tout dit aux gendarmes. La plaque, le choc dans le fossé. Le reste, je ne veux plus y penser. SUTURE m’a payé le garage et un téléphone neuf.',
          en: 'I already told the police everything. The plate, the hit in the ditch. The rest, I don’t want to think about it anymore. SUTURE paid for the garage and a new phone.',
        },
      },
      {
        who: 'voix',
        text: { fr: 'Ne me rappelez pas. Ma ligne est enregistrée, ils m’ont dit.', en: 'Don’t call me back. My line is recorded, they told me.' },
      },
    ],
    outcome: {
      fr: 'Piste fermée : Yanis Kaddour ne parlera plus. Sa ligne est enregistrée et son garage payé. Vous barrez son numéro du carnet.',
      en: 'Track closed: Yanis Kaddour will not talk anymore. His line is recorded and his garage paid for. You cross his number off the notebook.',
    },
  },
  {
    id: 'out_suzanne',
    name: { fr: 'Suzanne Delcourt', en: 'Suzanne Delcourt' },
    role: { fr: 'Ancienne standardiste du central — 86 ans', en: 'Former central switchboard operator — 86' },
    number: '01 44 08 23 41',
    costMinutes: 8,
    kind: 'event',
    requires: { clue: 'delcourt_2341' },
    flag: 'event:suzanne_2341',
    lines: [
      {
        who: 'voix',
        text: { fr: 'Oui… Qui est à l’appareil ?', en: 'Yes… Who is speaking?' },
      },
      {
        who: 'vous',
        text: { fr: 'Léo Vasseur, madame Delcourt. Vous avez travaillé sur le central manuel ?', en: 'Léo Vasseur, Mrs Delcourt. Did you work on the manual switchboard?' },
      },
      {
        who: 'voix',
        text: { fr: 'Je n’ai plus le droit de décrocher. Chaque soir, à 23 h 41…', en: 'I am not allowed to pick up anymore. Every evening, at 23:41…' },
      },
      {
        who: 'voix',
        text: {
          fr: 'Attendez. On sonne dans la pièce derrière moi. Ce n’est pas mon téléphone. C’est le vieux central. Il n’est même plus branché…',
          en: 'Wait. Something is ringing in the room behind me. It’s not my phone. It’s the old switchboard. It isn’t even plugged in…',
        },
      },
      {
        who: 'voix',
        text: { fr: 'Ne dites rien. Vous entendez ? Une voix d’enfant compte : sept… huit… neuf…', en: 'Say nothing. Can you hear it? A child’s voice counting: seven… eight… nine…' },
      },
    ],
    outcome: {
      fr: 'Événement inattendu : à 23 h 41, le vieux central de Mme Delcourt a sonné dans une pièce sans courant. Vous avez entendu l’enfant compter jusqu’à neuf avant que la ligne se coupe.',
      en: 'Unexpected event: at 23:41, Mrs Delcourt’s old switchboard rang in a room with no power. You heard the child count to nine before the line cut.',
    },
  },
  {
    id: 'out_standard',
    name: { fr: 'Standard de 1974', en: '1974 switchboard' },
    role: { fr: 'Ligne interne — débarras, niveau 0', en: 'Internal line — storage room, level 0' },
    number: '1974',
    costMinutes: 9,
    kind: 'event',
    requires: { night: 3 },
    flag: 'event:switchboard_pickup',
    lines: [
      {
        who: 'voix',
        text: { fr: '…', en: '…' },
      },
      {
        who: 'vous',
        text: { fr: 'Allô ? Ici le poste 04. Qui est à l’appareil ?', en: 'Hello? Desk 04 here. Who is speaking?' },
      },
      {
        who: 'voix',
        text: { fr: 'Ici le poste 04. Qui est à l’appareil ?', en: 'Desk 04 here. Who is speaking?' },
      },
      {
        who: 'vous',
        text: { fr: 'Répétez pas ma voix. Ce n’est pas drôle.', en: 'Don’t repeat my voice. It’s not funny.' },
      },
      {
        who: 'voix',
        text: {
          fr: 'Je ne répète pas. Je garde. Depuis 1974, tout ce qui décroche laisse un peu de sa voix sur la fiche. La vôtre est déjà tiède.',
          en: 'I am not repeating. I am keeping. Since 1974, everything that picks up leaves a little of its voice on the jack. Yours is already warm.',
        },
      },
    ],
    outcome: {
      fr: 'Événement inattendu : le standard de 1974 a décroché avant vous et a parlé avec votre voix. La fiche 04 est marquée comme « tiède » dans votre carnet.',
      en: 'Unexpected event: the 1974 switchboard picked up before you and spoke with your voice. Jack 04 is marked “warm” in your notebook.',
    },
  },
];

export const OUTGOING_COUNT = OUTGOING_NUMBERS.length;

export function outgoingById(id: string): OutgoingDef | undefined {
  return OUTGOING_NUMBERS.find((o) => o.id === id);
}

export function outgoingClueIds(): string[] {
  return OUTGOING_NUMBERS.map((o) => o.clueId).filter((id): id is string => !!id);
}
