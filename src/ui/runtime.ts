import type { CallDef, Effect, GameState, Goal, NightDef, Settings } from '../core/types';

export type DeskTab = 'appels' | 'lignes' | 'archives' | 'ordinateur' | 'carnet';
export type ToastKind = 'info' | 'clue' | 'secret' | 'warning';

export interface Runtime {
  readonly state: GameState;
  readonly settings: Settings;

  save(auto?: boolean): Promise<void>;
  effect(effect: Effect | undefined): string[];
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
  openComputer(app?: string): void;
  openSignal(): void;
  showNightCard(def: NightDef, onDone: () => void): void;

  showWorld(): void;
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
