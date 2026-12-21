// THE LAST CALL — shared types.
// Content (calls, documents, recordings, nights) is pure data that follows these shapes.

export type CharacterId = 'leo' | 'ines';

export type Speaker =
  | 'narrateur'
  | 'vous'
  | 'appelant'
  | 'inconnu'
  | 'systeme'
  | 'superviseur'
  | 'ines'
  | 'sonia'
  | 'kessler'
  | 'ilya'
  | 'operateur'
  | 'voix'
  | 'radio';

export type LineFx = 'shake' | 'blood' | 'whisper' | 'static' | 'gore';

export interface Line {
  who: Speaker;
  text: string;
  /** Optional hesitation before the line appears, in ms. */
  pause?: number;
  /** Tags a line as a system artefact (rendered differently). */
  artefact?: boolean;
  /** Visual/audio effect played while the line appears. */
  fx?: LineFx;
  /** Graphic content. Hidden when the player turns gore off. */
  gore?: boolean;
}

export type ChoiceTag = 'calme' | 'ferme' | 'mentir' | 'doux' | 'question' | 'ignorer';

export interface Effect {
  flags?: Record<string, boolean | number | string>;
  clue?: string | string[];
  recording?: string | string[];
  doc?: string | string[];
  line?: string | string[];
  room?: string | string[];
  relation?: Partial<Relations>;
  stress?: number;
  note?: string;
  /** Marks a free-roam goal as done (set automatically for most actions). */
  goal?: string;
  /** v5.2 — jauge « standard » de la nuit 7 (chaque geste ajoute un rang). */
  standard?: number;
  /** v5.3 — annotation du carnet d'Inès ajoutée par un choix. */
  inesNote?: string;
}

export interface ChoiceRequirement {
  /** The flag must be truthy. */
  flag?: string;
  /** The flag must be absent or falsy. */
  notFlag?: string;
  /** The clue must be in the journal. */
  clue?: string;
  /** Minimum relation with a character. */
  minRelation?: { who: keyof Relations; value: number };
  /** Maximum relation with a character. */
  maxRelation?: { who: keyof Relations; value: number };
  /** Minimum stress needed for this choice to appear. */
  minStress?: number;
  /** Maximum stress allowed for this choice to appear. */
  maxStress?: number;
}

export interface Choice {
  label: string;
  next?: string; // node id after the choice; defaults to node.next
  effect?: Effect;
  tag?: ChoiceTag;
  /** A choice that only exists if the player earned it earlier. */
  requires?: ChoiceRequirement;
  /** v5.2 — choix réservé à partir d'un rang du standard (nuit 7 uniquement). */
  standardRank?: number;
}

export interface CallNode {
  id: string;
  lines: Line[];
  effect?: Effect;
  choices?: Choice[];
  next?: string;
  /** Ends the call after this node's lines (and choices). */
  end?: boolean;
  /** Seconds the caller waits before hanging up, when there are choices. */
  timeout?: number;
  timeoutNext?: string;
}

export interface CallDef {
  id: string;
  night: number;
  from: string;
  number: string;
  /** Short label for the queue. */
  label?: string;
  tone?: 'normal' | 'odd' | 'urgent' | 'impossible';
  start: string;
  nodes: CallNode[];
  requiresReport?: boolean;
  /** Report category suggested by the call. */
  reportHint?: string;
  /** Extra line in the report dialog. */
  briefing?: string;
  /** Ambient calls can surface through the random queue. */
  ambient?: boolean;
  /** v4.5 — hidden bonus call, only surfaced under its unlock condition. */
  bonus?: boolean;
  /** v5.1 — appel optionnel court (ligne 2), sans effet sur le parcours. */
  optional?: boolean;
  /** v5.4 — appel manqué, retrouvé a posteriori dans le Dossier. */
  missed?: boolean;
}

export interface RecLine {
  t: string;
  who: string;
  text: string;
}

export interface RecordingDef {
  id: string;
  title: string;
  date: string;
  time: string;
  duration: string;
  source: string;
  night: number;
  lines: RecLine[];
  clue?: string;
  requires?: string;
  secret?: boolean;
  optional?: boolean;
  note?: string;
}

export type DocFolder = 'dossiers' | 'archives' | 'rh' | 'technique';

export interface DocDef {
  id: string;
  folder: DocFolder;
  title: string;
  night: number;
  date?: string;
  requires?: string;
  body: string;
  clue?: string;
  secret?: boolean;
  optional?: boolean;
  effect?: Effect;
  /** v5.2 — traduction anglaise (contenus récents). */
  titleEn?: string;
  dateEn?: string;
  bodyEn?: string;
}

export interface MailDef {
  id: string;
  from: string;
  to: string;
  subject: string;
  date: string;
  night: number;
  requires?: string;
  body: string;
  clue?: string;
  optional?: boolean;
  secret?: boolean;
}

export interface MonitorLineDef {
  id: string;
  label: string;
  note: string;
  night: number;
  requires?: string;
  transcript: Line[];
  clue?: string;
}

/** Effets d'écran réservés aux cinématiques (en plus des effets de dialogue). */
export type CineFx = LineFx | 'fire' | 'rain' | 'glitch' | 'flicker' | 'scan' | 'specter';

export interface CinematicScene {
  text: string;
  speaker?: string;
  art?: string;
  hold?: number;
  sfx?: string;
  tone?: 'mono' | 'dark' | 'flash' | 'red';
  /** Screen effect(s) for this beat. */
  fx?: CineFx | CineFx[];
  /** Graphic content. Hidden when the player turns gore off. */
  gore?: boolean;
}

export interface CinematicDef {
  id: string;
  night: number;
  title: string;
  subtitle?: string;
  scenes: CinematicScene[];
  effect?: Effect;
}

export type Goal = {
  hint: string;
  where: string;
  type: 'flag' | 'doc' | 'recording' | 'line' | 'convo' | 'report' | 'visit';
  value: string;
  /** Optional room and world hotspot used for the objective marker. */
  room?: string;
  spot?: string;
};

export type Beat =
  | { kind: 'cine'; id: string }
  | { kind: 'call'; id: string }
  | { kind: 'interlude'; id: string }
  | { kind: 'explore'; goal: Goal }
  | { kind: 'event'; id: string }
  | { kind: 'ending' };

export interface NightDef {
  night: number;
  title: string;
  subtitle: string;
  date: string;
  goal: string;
  beats: Beat[];
  /** Ambient call ids available during this night. */
  ambient: string[];
  briefing: string[];
  /** Runs once, when the night starts. */
  setup?: (state: GameState) => void;
}

export interface EndingDef {
  id: string;
  title: string;
  subtitle: string;
  lines: string[];
  art?: string;
  secret?: boolean;
  /** v4.5 — gallery metadata. */
  summary?: string;
  condition?: string;
  hint?: string;
  /** v5.5 — souvenir clé affiché dans la galerie des fins. */
  memory?: string;
  /** v6.1 — nuit de rattachement pour le filtre de la galerie. */
  night?: number;
}

export interface Relations {
  ines: number;
  sonia: number;
  kessler: number;
}

export type FlagValue = boolean | number | string;

export interface ReportRecord {
  id: string;
  callId: string;
  night: number;
  clock: string;
  category: string;
  anomaly: boolean;
  transferred: boolean;
  note: string;
  /** Content injected by the system in later nights. */
  systemEdit?: string;
}

/** v4.3 — discreet end-of-night recap. Optional for v4.2 save compatibility. */
export interface NightJournal {
  night: number;
  callsHandled: number;
  callsTotal: number;
  ambientCallsHandled: number;
  clues: string[];
  objects: string[];
  docs: string[];
  recordings: string[];
  ambient: string[];
  missed: string[];
}

export interface GameState {
  version: number;
  slot: number;
  playerName: string;
  night: number;
  beat: number;
  clock: number;
  stress: number;
  relations: Relations;
  flags: Record<string, FlagValue>;
  clues: string[];
  recordings: string[];
  docs: string[];
  mails: string[];
  lines: string[];
  rooms: string[];
  reports: ReportRecord[];
  notes: string[];
  seen: string[];
  endings: string[];
  currentCall?: string;
  goal?: Goal;
  startedAt: number;
  playSeconds: number;
  lastSavedAt: number;
  /** Last computed night journal (v4.3). */
  journal?: NightJournal;
  /** v4.5 — Nouvelle partie + echo. Optional for v4.4 save compatibility. */
  replay?: { variant: string; run: number };
  /** v5.3 — personnage jouable (Léo par défaut, Inès après la fin 3). */
  character?: CharacterId;
  /** v5.3 — annotations prises dans le carnet d'Inès. */
  inesNotes?: string[];
  /** v5.3 — anomalies repérées (ids `an_nN_i`) et indices supplémentaires associés. */
  anomaliesFound?: string[];
  anomalyClues?: string[];
}

export type TextSize = 'xs' | 'm' | 'l' | 'xl';

export interface Settings {
  master: number;
  music: number;
  sfx: number;
  voice: number;
  /** Room tone and night ambience bus (v4.2). */
  ambience: number;
  /** Global mute: cuts master output without changing the volumes. */
  muted: boolean;
  /** Mobile / low-CPU audio profile: fewer layers, no random events (v4.2). */
  reducedAudio: boolean;
  /** Explains the 911 operator job with sober tips (v4.2). */
  newPlayer: boolean;
  /** Phone haptics when the browser supports navigator.vibrate (v4.2). */
  vibration: boolean;
  textSpeed: number;
  crt: boolean;
  quality: 'high' | 'low';
  /** v4.6 — automatic quality governor: lowers resolution then effects on slow devices. */
  autoQuality: boolean;
  reduceMotion: boolean;
  textSize: TextSize;
  highContrast: boolean;
  /** Full graphic content by default; players can turn it off. */
  gore: boolean;
  /** v5.0 — police lisible pour la dyslexie, sans police externe. */
  dyslexiaFont: boolean;
  /** v5.0 — réduit le grain, les secousses et les flashs. */
  reduceEffects: boolean;
  /** v6.3 — réduit spécifiquement les tremblements d'écran. */
  reduceShake: boolean;
  /** v5.9 — réduit spécifiquement les effets clignotants et stroboscopiques. */
  reduceFlashing: boolean;
  /** v5.0 — les appels attendent le joueur, sans compte à rebours. */
  untimedMode: boolean;
  /** v5.0 — sous-titres sonores des sons importants. */
  soundSubtitles: boolean;
  /** v5.2 — mode contre-la-montre : chronomètre par nuit et par partie complète. */
  timeTrial: boolean;
  /** v5.2 — langue active (mémorisée par profil depuis la v5.4). */
  locale: 'fr' | 'en';
  /** v5.4 — taille des sous-titres sonores. */
  captionSize: 'm' | 'l' | 'xl';
}

export interface SaveMeta {
  slot: number;
  night: number;
  clock: string;
  savedAt: number;
  playSeconds: number;
  nightTitle: string;
  ending?: string;
  /** v5.3 — personnage de la partie sauvegardée. */
  character?: CharacterId;
}

export interface SaveRecord {
  schema: number;
  meta: SaveMeta;
  state: GameState;
  checksum: number;
}
