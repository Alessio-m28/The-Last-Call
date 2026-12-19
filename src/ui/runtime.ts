import type { CallDef, Effect, GameState, Goal, NightDef, NightJournal, Settings } from '../core/types';

export type DeskTab = 'appels' | 'lignes' | 'archives' | 'ordinateur' | 'carnet';
export type ToastKind = 'info' | 'clue' | 'secret' | 'warning';

export interface Runtime {
  readonly state: GameState;
  readonly settings: Settings;

  save(auto?: boolean): Promise<void>;
  effect(effect: Effect | undefined): string[];
  /** v4.4 — base text speed multiplied by the current fear tier. */
  typeSpeed(base: number): number;
  toast(title: string, body?: string, kind?: ToastKind): void;
  sfx(name: string): void;
  /** First-use contextual tip (shown once when « Mode nouveau joueur » is on). */
  help(id: string): void;

  openDesk(tab?: DeskTab, callId?: string): void;
  closeDesk(): void;
  deskOpen(): boolean;

  openConvo(id: string, onDone?: () => void): void;
  openCinematic(id: string, onDone: () => void): void;
  openReport(callId: string, onDone: () => void): void;
  openEnding(id: string): void;
  openFinale(): void;
  openEvent(id: string, onDone: () => void): void;
  /** v5.1 — interlude de nuit court (~30 s) entre deux appels. */
  openInterlude(id: string, onDone: () => void): void;
  /** v4.3 — discreet recap shown at the end of each night. */
  showNightJournal(journal: NightJournal, onDone: () => void): void;
  openComputer(app?: string): void;
  openSignal(): void;
  showNightCard(def: NightDef, onDone: () => void): void;

  showWorld(): void;
  /** v5.2 — charge les appels de la nuit suivante (chunk séparé). */
  prepareNightData?(night: number): Promise<void>;
  /** v5.2 — fin d'une nuit 1 à 6 : chrono, record et suite des six nuits. */
  onNightFinished?(night: number): void;
  /** v5.3 — battement courant : synchronise le repère d'anomalie. */
  onBeat?(): void;
  /** v5.3 — planning d'anomalies préparé pour une nuit rejouée. */
  onAnomaliesPrepared?(schedule: import('../core/anomalies').AnomalyDef[]): void;
  /** v5.3 — Inès note automatiquement l'observation de la nuit au premier choix. */
  noteInesFromChoice?(): void;
  /** v5.3 — note manuelle du carnet d'Inès. */
  recordCurrentInesNote?(): boolean;
  /** v5.3 — ouvre le carnet d'Inès. */
  openInesNotebook?(): void;
  enterRoom(id: string): void;
  currentRoom(): string;
  setGoal(goal?: Goal): void;

  onCallFinished(call: CallDef, reportDone: boolean): void;
  onConvoFinished(id: string): void;
  onGoalMaybeDone(): void;
  readDoc(id: string): void;
  activeScriptedCall(): string | null;
  nextAmbientCall(): string | null;
}
