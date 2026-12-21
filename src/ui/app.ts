/** v5.7 — LE DERNIER OPÉRATEUR : nuit 8, appels sortants et archives (modules chargés à la demande). */
import { Audio } from '../core/audio';
import {
  announce as announceLive,
  auditA11y as runA11yAudit,
  bindArrowNavigation,
  bindScreenBack,
  exposeA11yTestApi,
  installLiveRegions,
  type A11yAudit,
} from '../core/a11y';
import { loadPostludeProgress, readSeenEndings, stateUnlocksPostlude } from '../core/postlude';
import type { PostludeView } from './postlude';
import { ambientEnabled, ambientSchedule, type AmbientCue } from '../core/ambient-events';
import { ambientLogKey, journalClueTitles, journalDocTitles, journalRecordingTitles, parseAmbientLog } from '../core/journal';
import { fearForState, fearTypingSpeed } from '../core/fear';
import { beginRun, completeRun, loadCareer, markNightCompleted, saveCareer, type CareerStats } from '../core/career';
import { presencePaceFor, replayVariantFor, replayVariantOf, withReplayEcho } from '../core/replay';
import { AFTERWORD, AFTERWORD_ID, BONUS_CALL_ID, bonusCallUnlocked } from '../core/secrets';
import {
  CLUE_READS,
  ROOM_PLAN,
  SILHOUETTE_WIN,
  SUPPORT_READS,
  applyPresenceStep,
  hiddenEndingUnlocked,
  ignoredConsequence,
  pickLostClue,
  pickLostDoc,
  pickNextCall,
  presenceCurrentStep,
  presenceEmprise,
  presenceFired,
  presenceIgnoredCount,
  presenceLogLine,
  presencePlan,
  presenceReadNight,
  presenceReadTotal,
  presenceSchedule,
  resolvePresenceSign,
  silhouetteWon,
  type PresenceConsequence,
  type PresenceSignKind,
  type PresenceStep,
} from '../core/presence';
import { CONTEXT_HELP, OPERATOR_GUIDE, helpKey, shouldShowHelp } from '../core/help';
import { SaveSystem } from '../core/save';
import { auditLayout as runLayoutAudit, type LayoutAuditReport } from '../core/layout';
import { applyEffect, loadSettings, newGame, saveSettings, settingsDomState, stressLabel, unlockedRooms } from '../core/state';
import {
  INES_ECHO_ENDING,
  INES_MANQUES_ENDING,
  INES_TEMOINS_ENDING,
  INES_NOTE_BY_NIGHT,
  INES_NOTES,
  INES_RELAIS_ENDING,
  addInesNote,
  inesCallNote,
  inesClueView,
  inesEndingsUnlocked,
  isInes,
  pendingInesNote,
  type CharacterId,
  type InesNoteDef,
} from '../core/ines';
import {
  anomaliesFound,
  anomalyForBeat,
  anomalyModeKey,
  anomalyCountForNight,
  loadAnomalyJournal,
  nightAnomalies,
  prepareNightAnomalies,
  recordAnomalyJournal,
  spotAnomaly as spotAnomalyState,
  type AnomalyDef,
} from '../core/anomalies';
import { docArtUrl, moodFromStress, roomArtFile } from '../core/art';
import {
  allProfilesUsed,
  clearProfileStorage,
  completedNightsForProfile,
  exportProfileData,
  getActiveProfileId,
  getProfile,
  getProfileLocale,
  setProfileLocale,
  importProfileData,
  markProfileUsed,
  profileGet,
  profileSet,
  renameProfile,
  resetProfileMeta,
  setActiveProfile,
} from '../core/profile';
import type { CallDef, CinematicDef, Effect, GameState, Goal, NightDef, NightJournal, Settings } from '../core/types';
import { clamp, clockString, enterFullscreen, exitFullscreen, fullscreenSupported, h, isFullscreen, isStandalone, isTouch, richText } from '../core/util';
import { CALLS, CINEMATICS, CONVOS, DOCS, ENDINGS, INTERLUDES, NIGHTS, RECORDINGS, POSTLUDES, CLUES, ACHIEVEMENTS, getConvoFor, getInspect } from '../data/live';
import { ensureCoreData, ensureAllCalls, ensureGameData, preloadNightCalls } from '../data/live';
import type { InterludeView } from './interlude';
import { ENDING_COUNT, INES_ALL_ENDING_IDS, availableEndingIds, night7EndingUnlocked, night7Unlocked, secretEndingUnlocked } from '../core/ending-rules';
import { missedCluesForProfile } from '../core/missed';
import { NIGHT_DATES, NIGHT_TITLES, speakerName } from '../data/characters';
import type { InspectDef, InspectView } from '../data/inspect';
import { ROOMS } from '../world/rooms';
import type { WorldView } from '../world/view';
import type { CinematicView } from './cinematic';
import { HorrorDirector } from './horror';
import type { PrologueView } from './prologue';
import { knownShorts, nextTruth, truthProgress } from '../data/truth';
import { button } from './common';
import type { DeskScreen } from './desk';
import type { DialogueView } from './dialogue';
import type { Menus } from './menu';
import type { DeskTab, Runtime, ToastKind } from './runtime';
import { Runner } from '../game/runner';
import { addPlayTime, formatChrono, loadTiming, recordFullRunTiming, recordNightTiming, saveTiming, type TimingStats } from '../core/timer';
import { applyI18n, choiceTag, ensureContentDictionary, getLocale, setLocale, t, translateText, tr } from '../core/i18n';

const INES_ORDER = [...INES_NOTES].sort((a, b) => a.night - b.night);

let appEn: typeof import('../i18n/app-en') | null = null;

function planRoom(id: string): { name: string; short: string } {
  return appEn?.APP_PLAN_ROOM_EN[id] ?? { name: ROOM_PLAN[id]?.name ?? id, short: ROOM_PLAN[id]?.short ?? '?' };
}
function signCopy(kind: PresenceSignKind, fallback: { label?: string; text?: string; omen?: string }): { label: string; text: string; omen: string } {
  if (getLocale() === 'en' && appEn?.APP_PRESENCE_EN[kind]) return appEn.APP_PRESENCE_EN[kind];
  return { label: fallback.label ?? '', text: fallback.text ?? '', omen: fallback.omen ?? '' };
}

/** v5.4 — le pack de contenu anglais n'est chargé que si un profil est en anglais. */
let contentLocaleLoaded = false;

async function applyContentLocaleFor(locale: 'fr' | 'en'): Promise<void> {
  setLocale(locale);
  if (locale === 'en') {
    await Promise.all([ensureContentDictionary(), import('../i18n/app-en').then((m) => { appEn = m; })]);
  }
  if (locale === 'fr' && !contentLocaleLoaded) return;
  const mod = await import('../core/content-runtime');
  await mod.applyContentLocale(locale);
  if (locale === 'en') contentLocaleLoaded = true;
}

export class App implements Runtime {
  private _state: GameState | null = null;
  settings: Settings;
  private worldEl: HTMLElement;
  private hudEl: HTMLElement;
  private uiEl: HTMLElement;
  private overlayEl: HTMLElement;
  private toastsEl: HTMLElement;
  private captionsEl: HTMLElement;
  private captionTimer = 0;
  private postlude: PostludeView | null = null;
  /** v5.1 — interlude de nuit en cours (~30 s). */
  private interlude: InterludeView | null = null;
  private fxEl: HTMLElement;
  private menus: Menus | null = null;
  private menusPromise: Promise<Menus> | null = null;
  private world: WorldView | null = null;
  private desk: DeskScreen | null = null;
  private deskLoading = false;
  private dialogue: DialogueView | null = null;
  private cinematic: CinematicView | null = null;
  private runner = new Runner(this);
  private hint = '';
  private hintEl: HTMLElement | null = null;
  private goalEl: HTMLElement | null = null;
  private fsBtn: HTMLElement | null = null;
  private fsHelpEl: HTMLElement | null = null;
  private locEl: HTMLElement | null = null;
  private statsEl: HTMLElement | null = null;
  private presenceEl: HTMLElement | null = null;
  private roomId = 'salle';
  private playTimer: number | null = null;
  private hudTimer: number | null = null;
  private saveDebounce = 0;
  private saveTimer = 0;
  private saveIndEl: HTMLElement | null = null;
  private bootEl: HTMLElement | null = null;
  private roomCardEl: HTMLElement | null = null;
  private roomCardTimer = 0;
  private paused = false;
  private pauseEl: HTMLElement | null = null;
  private endings: string[] = [];
  private achievements: string[] = [];
  private career: CareerStats | null = null;
  private audioReady = false;
  private menuOpen = true;
  private sessionStarted = false;
  private pendingGoalCheck = false;
  private prologue: PrologueView | null = null;
  private horror: HorrorDirector;
  private signalEl: HTMLElement | null = null;
  private signalRaf = 0;
  private controlsHintShown = false;
  private saveHeartbeat = 0;
  /** v4.6 — last `auditLayout()` report (DEV browser test + diagnostics). */
  lastLayoutAudit: LayoutAuditReport | null = null;
  /** v5.0 — dernier audit d'accessibilité de l'écran courant (test navigateur). */
  lastA11yAudit: A11yAudit | null = null;
  // v5.2 — chronomètre (mode contre-la-montre) et temps total joué.
  private timerEl: HTMLElement | null = null;
  private timing: TimingStats = loadTiming();
  private timerNightMs = 0;
  private timerRunMs = 0;
  private timerLastTick = 0;
  private timerPersistAt = 0;
  // v5.3 — mode Anomalies, carnet d'Inès et profils.
  private anomalyLayerEl: HTMLElement;
  private anomalyHudEl: HTMLElement | null = null;
  private inesBtnEl: HTMLElement | null = null;
  private currentAnomaly: AnomalyDef | null = null;
  private anomalyScheduleCache: AnomalyDef[] = [];
  private anomalyNoticeShown = '';

  constructor(private root: HTMLElement) {
    this.settings = loadSettings();
    root.innerHTML = '';
    this.worldEl = h('div', { class: 'world hidden' });
    this.hudEl = h('div', { class: 'hud hidden', role: 'main', 'aria-label': t('Interface de jeu', 'Game interface') });
    this.uiEl = h('div', { class: 'layer' });
    this.overlayEl = h('div', { class: 'layer', style: 'pointer-events:none' });
    this.toastsEl = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
    // v5.0 — sous-titres sonores visuels des sons importants (sirène, porte, téléphone...).
    this.captionsEl = h('div', {
      class: 'sound-captions',
      id: 'sound-captions',
      role: 'status',
      'aria-live': 'polite',
      'aria-atomic': 'true',
      'data-sound-captions': '1',
    });
    this.fxEl = h('div', { class: 'fx', 'aria-hidden': 'true' }, [h('div', { class: 'grain' })]);
    root.append(this.worldEl, this.hudEl, this.uiEl, this.overlayEl, this.toastsEl, this.captionsEl, this.fxEl);
    this.anomalyLayerEl = h('div', { class: 'anomaly-layer', 'aria-live': 'polite' });
    root.appendChild(this.anomalyLayerEl);
    installLiveRegions();
    window.addEventListener('tlc:sound-caption', (ev) => {
      const detail = (ev as CustomEvent<{ name: string; text: string }>).detail;
      if (detail) this.showSoundCaption(detail.name, detail.text);
    });
    announceLive(t('Jeu chargé — menu principal.', 'Game loaded — main menu.'));

    this.horror = new HorrorDirector({
      fx: this.fxEl,
      overlay: this.overlayEl,
      allowed: () =>
        !!this._state &&
        this.sessionStarted &&
        !this.menuOpen &&
        !this.desk &&
        !this.dialogue &&
        !this.cinematic &&
        !this.paused &&
        !this.prologue &&
        !this.overlayEl.querySelector('.ending, .nightcard, .modal, #finale'),
      stress: (amount) => {
        if (!this._state) return;
        this.state.stress = Math.max(0, Math.min(100, this.state.stress + amount));
        this.updateHud();
        void this.save(true);
      },
      stressValue: () => this._state?.stress ?? 0,
      message: (text) => this.showHint(text, 3600),
      gore: () => this.settings.gore,
    });

    this.endings = this.readEndings();
    this.achievements = this.readAchievements();
    this.career = loadCareer(this.endings);
    saveCareer(this.career);
    this.applySettings(this.settings);
    this.showBoot();
    // v5.3 — le choix du profil est le premier écran après le démarrage ;
    // le menu et ses gros modules sont chargés seulement après le choix du profil.
    void this.openProfilesGate();
    if (import.meta.env.DEV) {
      (window as unknown as { __TLC__: App }).__TLC__ = this;
      (window as unknown as { __TLC_AUDIO__: typeof Audio }).__TLC_AUDIO__ = Audio;
    }
    this.bindGlobal();
    bindArrowNavigation(this.root);
    exposeA11yTestApi();
    this.buildHud();
    this.showHud(false);
    this.uiEl.style.pointerEvents = 'auto';
    this.overlayEl.style.pointerEvents = 'none';
    void this.root;
  }

  // ── Runtime ──────────────────────────────────────────────────────────────

  get state(): GameState {
    return this._state as GameState;
  }

  /** v5.3 — recharge les données du profil actif après un changement de profil. */
  reloadProfileData(): void {
    this.endings = this.readEndings();
    this.achievements = this.readAchievements();
    this.career = loadCareer(this.endings);
    saveCareer(this.career);
    this.timing = loadTiming();
    this.anomalyScheduleCache = [];
    this.currentAnomaly = null;
    this.anomalyNoticeShown = '';
    const state = this._state as GameState | null;
    void state;
  }

  async save(auto = false): Promise<void> {
    if (!this._state || !this.sessionStarted) return;
    if (auto) {
      // v4.2 — write the checksummed localStorage mirror at once, then IndexedDB.
      SaveSystem.saveLocal(this._state);
      window.clearTimeout(this.saveDebounce);
      this.saveDebounce = window.setTimeout(() => {
        if (this._state) void SaveSystem.save(this._state).then((ok) => { if (ok) this.flashSave(); });
      }, 260);
      return;
    }
    const ok = await SaveSystem.save(this._state);
    if (ok) this.flashSave();
    this.toast(t('Partie sauvegardée', 'Game saved'), t(`${clockString(this._state.clock)} — nuit ${this._state.night}`, `${clockString(this._state.clock)} — night ${this._state.night}`), 'info');
  }

  effect(effect: Effect | undefined): string[] {
    if (!this._state || !effect) return [];
    const unlocked = applyEffect(this._state, effect);
    for (const id of unlocked) {
      const clue = CLUES[id];
      if (clue) this.toast(t('Indice ajouté au carnet', 'Clue added to notebook'), clue.title, clue.optional ? 'secret' : 'clue');
      else if (DOCS[id]) this.toast(t('Document consultable', 'Document available'), DOCS[id].title, 'info');
      else if (RECORDINGS[id]) this.toast(t('Bande disponible', 'Tape available'), RECORDINGS[id].title, 'info');
    }
    if (effect.relation) {
      const names: Record<string, string> = { ines: 'Inès', sonia: 'Sonia', kessler: 'Kessler' };
      for (const [k, v] of Object.entries(effect.relation)) {
        if (v) this.toast(t('Relation', 'Relationship'), `${names[k] ?? k} : ${v > 0 ? t('se rapproche de vous', 'warms to you') : t('se méfie davantage', 'grows more wary')}`, 'info');
      }
    }
    this.updateHud();
    void this.save(true);
    window.setTimeout(() => {
      if (this.overlayBusy()) this.pendingGoalCheck = true;
      else this.runner.checkGoal();
    }, 200);
    return unlocked;
  }

  toast(title: string, body = '', kind: ToastKind = 'info'): void {
    const t = h('div', { class: `toast ${kind === 'clue' ? 'secret' : ''}` }, [h('b', { text: title }), body ? h('span', { text: body }) : null]);
    this.toastsEl.appendChild(t);
    while (this.toastsEl.childElementCount > 3) this.toastsEl.firstElementChild?.remove();
    window.setTimeout(() => {
      t.classList.add('out');
      window.setTimeout(() => t.remove(), 500);
    }, kind === 'clue' ? 5200 : 3800);
  }

  sfx(name: string): void {
    Audio.sfx(name);
  }

  /** v5.0 — annonce lecteur d'écran (zone live polie ou urgente). */
  announce(text: string, urgent = false): void {
    announceLive(text, urgent);
  }

  /** v5.0 — sous-titre visuel d'un son important, pendant 2,6 s. */
  showSoundCaption(name: string, text: string): void {
    if (!this.settings.soundSubtitles) return;
    window.clearTimeout(this.captionTimer);
    this.captionsEl.textContent = text;
    this.captionsEl.dataset.sound = name;
    this.captionsEl.classList.add('show');
    this.captionTimer = window.setTimeout(() => {
      this.captionsEl.classList.remove('show');
    }, 2600);
  }

  /** v5.0 — audit automatique de l'écran courant (commandes nommées, focus, zone live). */
  auditAccessibility(name = ''): A11yAudit & { name: string } {
    const scope = (document.getElementById('app') ?? document.body) as HTMLElement;
    const report = runA11yAudit(scope);
    this.lastA11yAudit = report;
    return { ...report, name };
  }

  /** v5.1 — interlude de nuit court (~30 s) entre deux appels. */
  openInterlude(id: string, onDone: () => void): void {

    // v5.2 — précharge les appels de la nuit suivante pendant l'interlude.
    if (this._state) {
      const next = this._state.night + 1;
      const meta = ((window as unknown as { __TLC_PRELOAD__?: Record<string, unknown> }).__TLC_PRELOAD__ ??= {});
      meta.pending = next;
      void preloadNightCalls(next).then(() => {
        meta.preloaded = next;
      });
    }
    const def = INTERLUDES[id];
    if (!def) {
      onDone();
      return;
    }
    this.closeAllOverlays();
    this.setHudVisible(false);
    this.world?.setVisible(false);
    this.uiEl.style.pointerEvents = 'none';
    this.overlayEl.style.pointerEvents = 'auto';
    let finished = false;
    // v5.3 — l'interlude est chargé à la demande (hors bundle du premier écran).
    void import('./interlude').then(({ InterludeView }) => {
      if (finished) return;
      const view = new InterludeView(def, {
        onDone: () => {
          if (finished) return;
          finished = true;
          view.destroy();
          if (this.interlude === view) this.interlude = null;
          this.overlayEl.innerHTML = '';
          this.overlayEl.style.pointerEvents = 'none';
          onDone();
        },
      });
      this.interlude = view;
      view.mount(this.overlayEl);
    });
  }

  /** v5.0 — ouvre un épilogue jouable (depuis une fin ou depuis la galerie). */
  async openPostlude(endingId: string): Promise<void> {
    await ensureCoreData();
    const def = POSTLUDES[endingId];
    if (!def) return;
    const seen = [...new Set([...this.endings, ...readSeenEndings(), ...(this._state?.endings ?? [])])];
    const unlocked = seen.includes(endingId) || stateUnlocksPostlude(this._state, endingId);
    if (!unlocked) {
      this.toast(t('Épilogue verrouillé', 'Epilogue locked'), t('Découvrez d’abord cette fin pour jouer son épilogue.', 'Unlock this ending first to play its epilogue.'), 'info');
      return;
    }
    this.closeAllOverlays();
    this.interlude?.destroy();
    this.interlude = null;
    this.postlude?.destroy();
    this.postlude = null;
    this.setHudVisible(false);
    this.world?.setVisible(false);
    this.audioReady = this.audioReady || true;
    // L'écran de menu derrière l'épilogue est retiré : un seul défilement, pas de fond focusable.
    if (this.uiEl) {
      this.menus?.stopMenuAmbience();
      this.uiEl.innerHTML = '';
      this.uiEl.style.pointerEvents = 'none';
    }
    this.overlayEl.style.pointerEvents = 'auto';
    // v5.2 — l'écran d'épilogue (et ses textes) est chargé à la demande.
    const { PostludeView } = await import('./postlude');
    this.postlude = new PostludeView(endingId, {
      onExit: (dest) => this.exitPostlude(dest),
    });
    this.postlude.mount(this.overlayEl);
    Audio.music(def.ending === 'disconnect' || def.ending === 'firstword' ? 'warm' : 'void');
  }

  private exitPostlude(dest: 'gallery' | 'menu'): void {
    this.postlude?.destroy();
    this.postlude = null;
    this.overlayEl.innerHTML = '';
    this.overlayEl.style.pointerEvents = 'none';
    this.leaveToMenu();
    if (dest === 'gallery') void this.loadMenus().then((m) => m.showEndings());
  }

  /** v4.4 — peur progressive : la vitesse de frappe suit le palier courant. */
  typeSpeed(base: number): number {
    return fearTypingSpeed(base, this._state);
  }

  help(id: string): void {
    this.helpTip(id);
  }

  openDesk(tab: DeskTab = 'appels', callId?: string): void {
    if (!this._state || this.deskLoading) return;
    if (this.desk) {
      if (callId) {
        this.desk.destroy();
        this.desk = null;
      } else return;
    }
    Audio.stopRing();
    this.closeModalLayers();
    this.pendingGoalCheck = false;
    this.setHudVisible(false);
    this.world?.setVisible(false);
    this.uiEl.innerHTML = '';
    this.deskLoading = true;
    const effectiveTab = tab ?? this.objectiveTab();
    // v5.2 — le poste 911 (écran lourd : appels, archives, carnet) est un chunk à part.
    void import('./desk')
      .then(({ DeskScreen }) => {
        this.deskLoading = false;
        if (!this._state) return;
        this.desk = new DeskScreen(this, effectiveTab, callId);
        this.desk.mount(this.overlayEl);
        this.overlayEl.style.pointerEvents = 'auto';
        const tabLabel = effectiveTab === 'appels' ? t('appels', 'calls') : effectiveTab === 'archives' ? t('archives', 'archives') : effectiveTab === 'ordinateur' ? t('ordinateur', 'computer') : t('carnet', 'notebook');
        announceLive(t(`Poste 911 ouvert — onglet ${effectiveTab}.`, `911 desk open — ${tabLabel} tab.`));
        this.helpTip(effectiveTab === 'carnet' ? 'carnet' : effectiveTab === 'ordinateur' ? 'computer' : 'desk');
      })
      .catch(() => {
        this.deskLoading = false;
        this.toast(t('Poste 911 indisponible', '911 desk unavailable'), t('Le module du poste n’a pas pu être chargé.', 'The desk module could not be loaded.'), 'warning');
      });
  }

  closeDesk(): void {
    if (!this.desk) return;
    this.desk.destroy();
    this.desk = null;
    this.overlayEl.style.pointerEvents = this.cinematic || this.dialogue ? 'auto' : 'none';
    announceLive(t('Poste 911 fermé — retour dans le bâtiment.', '911 desk closed — back in the building.'));
    this.showWorld();
    this.updateHud();
    this.flushGoalCheck();
  }

  deskOpen(): boolean {
    return !!this.desk;
  }

  openConvo(id: string, onDone?: () => void): void {
    const rawConvo = CONVOS[id];
    if (!rawConvo) {
      this.toast('Dialogue indisponible', id, 'warning');
      return;
    }
    // v4.5 — Nouvelle partie + : le personnage de l'écho agit autrement.
    const variant = replayVariantOf(this.state);
    const baseConvo = variant && rawConvo.who === variant.character ? withReplayEcho(rawConvo, variant) : rawConvo;
    // v5.3 — Inès voit les dialogues autrement : une note de carnet ouvre chaque conversation.
    const convo = isInes(this.state)
      ? {
          ...baseConvo,
          nodes: baseConvo.nodes.map((n, i) =>
            i === 0
              ? { ...n, lines: [...n.lines.slice(0, 1), { who: 'narrateur' as const, text: `${getLocale() === 'en' ? '[Inès’s notebook]' : '[Carnet d’Inès]'} ${inesCallNote(baseConvo.id, this.state.night, getLocale() === 'en')}` }, ...n.lines.slice(1)] }
              : n,
          ),
        }
      : baseConvo;
    this.dialogue?.destroy();
    // v5.3 — la vue de dialogue est chargée à la demande (hors bundle du premier écran).
    void import('./dialogue').then(({ DialogueView }) => {
      this.dialogue = new DialogueView(this, convo, () => {
        this.state.flags[`convo:${id}`] = true;
        this.rtOnConvoDone(id);
        this.dialogue = null;
        this.restoreNightMusic();
        this.overlayEl.style.pointerEvents = this.desk || this.cinematic ? 'auto' : 'none';
        if (!this.desk) {
          this.setHudVisible(true);
          this.updateHud();
        }
        this.pendingGoalCheck = false;
        onDone?.();
      });
      this.dialogue.mount(this.overlayEl);
      if (convo.who === 'ines' || convo.who === 'sonia' || convo.who === 'kessler' || convo.who === 'ilya') {
        Audio.music(convo.who);
      }
      this.overlayEl.style.pointerEvents = 'auto';
      if (!this.desk) {
        this.setHudVisible(false);
        this.world?.setVisible(true);
      }
      this.helpTip('convo');
    });
  }

  openCinematic(id: string, onDone: () => void): void {
    const def = CINEMATICS[id];
    if (!def) {
      onDone();
      return;
    }
    this.closeAllOverlays();
    this.setHudVisible(false);
    this.world?.setVisible(false);
    // v5.3 — la cinématique est chargée à la demande (hors bundle du premier écran).
    void import('./cinematic').then(({ CinematicView }) => {
      this.cinematic = new CinematicView(this, def, () => {
        this.cinematic = null;
        this.overlayEl.style.pointerEvents = 'none';
        this.updateHud();
        onDone();
        this.flushGoalCheck();
      });
      this.cinematic.mount(this.overlayEl);
      this.overlayEl.style.pointerEvents = 'auto';
      Audio.sfx('stinger');
      void this.save(true);
    });
  }

  openReport(callId: string, onDone: () => void): void {
    this.openDesk('appels', callId);
    window.setTimeout(() => {
      const btn = Array.from(this.overlayEl.querySelectorAll('button')).find((b) => b.textContent?.includes('Fiche 911') || b.textContent?.includes('Rapport') || /911 form|report/i.test(b.textContent || ''));
      btn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      onDone();
    }, 200);
  }

  async openEnding(id: string): Promise<void> {
    const def = ENDINGS[id] ?? ENDINGS.disconnect;
    if (!this._state) return;
    const { epilogueFor } = await import('../data/epilogues');
    this.closeAllOverlays();
    this.setHudVisible(false);
    this.world?.setVisible(false);
    this.state.flags.__ending = def.id;
    // v5.2 — enregistre le chrono de la nuit / de la partie complète avant la fin.
    this.finalizeTimingForEnding();
    // v4.5 — carrière : charger avant d'ajouter la fin pour enregistrer la partie exacte.
    const career = loadCareer(this.endings);
    const runInfo = completeRun(career, this.state, def.id, Date.now());
    // v5.3 — la nuit terminée est retenue dans le profil (rejeu = mode Anomalies).
    markNightCompleted(career, this.state.night);
    if (this.state.character === 'ines' && this.state.night >= 1 && this.state.night <= 6) this.state.flags[`ines_night_done_${this.state.night}`] = true;
    this.career = career;
    saveCareer(career);
    if (!this.state.endings.includes(def.id)) this.state.endings.push(def.id);
    if (!this.endings.includes(def.id)) {
      this.endings.push(def.id);
      try {
        profileSet('tlc.endings', JSON.stringify(this.endings));
      } catch {
        /* ignore */
      }
    }
    this.checkAchievements();
    void this.save(true);
    const stats = this.endingStats();
    const memories = epilogueFor(def.id, this.state);
    const endingNo = Object.keys(ENDINGS).indexOf(def.id) + 1;
    const afterwordSlot = h('div', { class: 'ending-afterword-slot' });
    const showAfterword = () => {
      afterwordSlot.innerHTML = '';
      afterwordSlot.appendChild(
        h('div', { class: 'ending-afterword', 'data-afterword': AFTERWORD.endingId }, [
          h('div', { class: 'ending-afterword__eyebrow', text: AFTERWORD.eyebrow }),
          h('div', { class: 'ending-afterword__title', text: AFTERWORD.title }),
          ...AFTERWORD.paragraphs.map((p) => h('p', { text: p })),
          h('div', { class: 'ending-afterword__sign', text: AFTERWORD.signature }),
        ]),
      );
    };
    if (def.id === AFTERWORD_ID) {
      if (this.state.flags.afterword_read) showAfterword();
      else
        afterwordSlot.appendChild(
          button(t('Écouter le dernier message', 'Play the last message'), 'primary small', () => {
            if (!this._state) return;
            this.state.flags.afterword_read = true;
            showAfterword();
            this.checkAchievements();
            Audio.sfx('chime');
            this.toast(t('Dernier message', 'Last message'), t('Un message attendait après la fermeture de la ligne.', 'A message was waiting after the line closed.'), 'secret');
            void this.save(true);
          }),
        );
    }
    const root = h('div', { class: 'ending ending--v61', role: 'main', 'aria-label': `${t('Fin', 'Ending')} — ${def.title}` });
    const post = POSTLUDES[def.id];
    const postDone = post ? loadPostludeProgress().completed.includes(def.id) : false;
    const postludeSlot = post
      ? h('div', { class: 'ending__postlude', 'data-ending-postlude': def.id }, [
          h('div', { class: 'ending__memories-title', text: t('ÉPILOGUE JOUEABLE', 'PLAYABLE EPILOGUE') }),
          h('p', {
            class: 'ending__postlude-text',
            text: `${post.title} — ${post.place}, ${post.time}. ${t('Trois points à explorer, un dernier choix, 2 à 4 minutes.', 'Three points to explore, one final choice, 2 to 4 minutes.')}`,
          }),
          h('div', { class: 'btn-row' }, [
            button(postDone ? t('Revoir l’épilogue', 'Replay the epilogue') : t('Jouer l’épilogue', 'Play the epilogue'), 'primary', () => this.openPostlude(def.id)),
            postDone ? h('span', { class: 'tag amber', text: t('ÉPILOGUE TERMINÉ', 'EPILOGUE COMPLETED') }) : h('span', { class: 'tag', text: t('DÉBLOQUÉ PAR CETTE FIN', 'UNLOCKED BY THIS ENDING') }),
          ]),
        ])
      : null;
    const inner = h('div', { class: 'ending__inner' }, [
      h('div', {
        class: 'ending__eyebrow',
        text: `${t('FIN', 'ENDING')} ${endingNo} / ${ENDING_COUNT} — ${def.id === 'echo_zero' ? t('FIN ULTIME', 'ULTIMATE ENDING') : (INES_ALL_ENDING_IDS as readonly string[]).includes(def.id) ? t('FIN ALTERNATIVE', 'ALTERNATE ENDING') : def.secret ? t('FIN SECRÈTE', 'SECRET ENDING') : def.id === 'taken' ? t('FIN MAUVAISE', 'BAD ENDING') : t('FIN', 'ENDING')}`,
      }),
      h('h1', { class: 'ending__title', tabindex: '-1', text: def.title }),
      h('div', { class: 'ending__sub', text: def.subtitle }),
      h('div', { class: 'ending__text' }, def.lines.map((l) => h('p', { text: l }))),
      h('div', { class: 'ending__memories' }, [
        h('div', { class: 'ending__memories-title', text: t('MÉMOIRE', 'MEMORY') }),
        ...memories.map((m) =>
          h('div', { class: 'ending__memory' }, [h('span', { text: m.label }), h('p', { text: m.text })]),
        ),
      ]),
      afterwordSlot,
      postludeSlot,
      h('div', { class: 'ending__stats' }, [
        h('span', {}, [h('span', { text: `${t('FINS DÉCOUVERTES', 'ENDINGS FOUND')} ` }), h('b', { text: `${this.endings.length} / ${ENDING_COUNT}` })]),
        h('span', {}, [h('span', { text: `${t('PARTIE', 'RUN')} ` }), h('b', { text: String(runInfo.run) })]),
        h('span', {}, [h('span', { text: `${t('INDICES', 'CLUES')} ` }), h('b', { text: `${this.state.clues.length} / ${Object.keys(CLUES).length}` })]),
        h('span', {}, [h('span', { text: `${t('TEMPS', 'TIME')} ` }), h('b', { text: stats.time })]),
        h('span', {}, [h('span', { text: `${t('RAPPORTS', 'REPORTS')} ` }), h('b', { text: String(this.state.reports.length) })]),
      ]),
      h('div', { class: 'btn-row' }, [
        button(t('Revenir au dernier choix', 'Back to the last choice'), '', () => {
          root.remove();
          this.openFinale();
        }),
        button(t('Menu principal', 'Main menu'), 'primary', () => this.leaveToMenu()),
        button(t('Nouvelle partie +', 'New game +'), 'ngplus', () => {
          root.remove();
          this.leaveToMenu();
          void this.loadMenus().then((m) => m.showReplay());
        }),
        button(t('Nouvelle partie', 'New game'), 'ghost', () => {
          root.remove();
          // The empty overlay must not swallow clicks meant for the menu.
          this.overlayEl.style.pointerEvents = 'none';
          void this.loadMenus().then((m) => m.showSlots('new'));
          this.uiEl.style.pointerEvents = 'auto';
          this.menuOpen = true;
        }),
      ]),
      h('p', { class: 'mono small', style: 'margin-top:26px;color:#5c6a66', text: t('Merci d’avoir décroché.', 'Thank you for picking up.') }),
    ]);
    root.appendChild(inner);
    applyI18n(root);
    this.overlayEl.appendChild(root);
    this.overlayEl.style.pointerEvents = 'auto';
    root.querySelector<HTMLElement>('.ending__title')?.focus({ preventScroll: true });
    Audio.music(def.id === 'disconnect' ? 'warm' : 'void');
    Audio.sfx('ending');
    announceLive(t(`Fin atteinte : ${def.title}. ${def.summary ?? ''} Épilogue jouable disponible.`, `Ending reached: ${def.title}. ${def.summary ?? ''} Playable epilogue available.`));
    this.showHud(false);
  }

  openComputer(app?: string): void {
    if (!this.desk) this.openDesk('ordinateur');
    else this.desk.switchTo('ordinateur', app);
  }

  showWorld(): void {
    if (!this._state) return;
    this.closeDeskSilently();
    this.dialogue?.destroy();
    this.dialogue = null;
    this.overlayEl.style.pointerEvents = 'none';
    this.uiEl.innerHTML = '';
    this.uiEl.style.pointerEvents = 'none';
    const stateRef = this._state;
    void this.ensureWorld().then(() => {
      if (this._state !== stateRef) return;
      this.world?.setVisible(true);
      this.setHudVisible(true);
      this.updateHud();
      this.refreshObjectiveMarker();
    });
    this.setHudVisible(true);
    this.overlayEl.querySelectorAll('.ending').forEach((e) => e.remove());
    this.updateHud();
    this.refreshObjectiveMarker();
  }

  enterRoom(id: string): void {
    if (!this._state) return;
    if (!this.state.rooms.includes(id)) return;
    this.roomId = id;
    this.state.flags.__room = id;
    if (this.world) this.world.enter(id);
    this.updateHud();
    this.closeDeskSilently();
  }

  currentRoom(): string {
    return this.roomId;
  }

  setGoal(goal?: Goal): void {
    if (!this._state) return;
    this.state.goal = goal;
    this.updateHud();
    this.refreshObjectiveMarker();
    void this.save(true);
  }

  onCallFinished(call: CallDef, reportDone: boolean): void {
    this.state.flags[`call_done:${call.id}`] = true;
    this.runner.onCallFinished(call.id);
    this.updateHud();
    void this.save(true);
    if (!reportDone) this.toast(t('Appel terminé', 'Call ended'), call.from, 'info');
  }

  onConvoFinished(id: string): void {
    this.rtOnConvoDone(id);
  }

  private rtOnConvoDone(id: string): void {
    this.state.flags[`convo:${id}`] = true;
    const who = CONVOS[id]?.who;
    if (who) this.state.flags[`convo:${who}`] = true;
    this.runner.checkGoal();
    this.updateHud();
    void this.save(true);
  }

  onGoalMaybeDone(): void {
    this.runner.checkGoal();
  }

  readDoc(id: string): void {
    if (!this._state) return;
    const doc = DOCS[id];
    if (!doc) return;
    if (this.state.flags[`doc_lost:${id}`]) {
      this.showHint(t('Ce document a disparu des archives. La silhouette est passée par là.', 'This document has vanished from the archives. The figure came through here.'), 3000);
      return;
    }
    if (this.state.flags[`doc_read:${id}`]) {
      // The goal may have started after the document was already read.
      this.runner.checkGoal();
      return;
    }
    this.state.flags[`doc_read:${id}`] = true;
    if (!this.state.docs.includes(id)) this.state.docs.push(id);
    const special: Record<string, Effect> = {
      dossier_voss: { flags: { found_consigne: true }, clue: 'voss_disparu' },
      carnet_ilya: { flags: { archive_code: true }, clue: ['anchor', 'mot_de_passe'] },
      rh_nora: { flags: { rh_nora_read: true }, clue: 'nora_vasseur' },
      lettre_leo: { clue: 'enfant_2011' },
      sonia_note: { flags: { sonia_note: true }, clue: 'sonia_carnet' },
      lettre_voss: { clue: 'lettre_ilya' },
      rapport_suture: { clue: 'preuve_suture' },
    };
    if (special[id]) this.effect(special[id]);
    else if (doc.effect) this.effect(doc.effect);
    else if (doc.clue) this.effect({ clue: doc.clue });
    Audio.sfx('paper');
    this.updateHud();
    // Do not advance the night while the document is still on screen:
    // the next beat could close the modal before the player reads it.
    if (this.overlayBusy()) this.pendingGoalCheck = true;
    else this.runner.checkGoal();
    void this.save(true);
  }

  activeScriptedCall(): string | null {
    const beat = this.runner.beat();
    if (beat?.kind === 'call' && !this.state.flags[`call_done:${beat.id}`]) return beat.id;
    return null;
  }

  nextAmbientCall(): string | null {
    const s = this.state;
    const night = NIGHTS[s.night - 1];
    if (!night) return null;
    // v4.5 — appel bonus caché : prioritaire quand sa condition est remplie.
    if (
      CALLS[BONUS_CALL_ID] &&
      bonusCallUnlocked(s) &&
      !s.flags[`call_done:${BONUS_CALL_ID}`] &&
      !s.flags[`call_lost:${BONUS_CALL_ID}`]
    ) {
      if (!s.flags.bonus_call_seen) {
        s.flags.bonus_call_seen = true;
        this.toast(t('Ligne 2 — un appel oublié', 'Line 2 — a forgotten call'), t('Nora Vasseur attend sur une ligne qui ne figure sur aucun standard.', 'Nora Vasseur is waiting on a line that appears on no switchboard.'), 'secret');
        Audio.sfx('chime');
        void this.save(true);
      }
      return BONUS_CALL_ID;
    }
    const candidates = night.ambient.filter((id) => CALLS[id] && !s.flags[`call_done:${id}`] && !s.flags[`call_lost:${id}`]);
    if (!candidates.length) return null;
    // v5.1 — l'appel optionnel de la nuit (ligne 2) passe avant les appels d'ambiance.
    const optional = candidates.find((id) => CALLS[id]?.optional);
    if (optional) return optional;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  openEvent(id: string, onDone: () => void): void {
    if (id === 'n4_crisis') {
      this.runN4Crisis(onDone);
      return;
    }
    if (id === 'n5_mirror') {
      this.runMirror(onDone);
      return;
    }
    const cine = CINEMATICS[id];
    if (cine) {
      this.openCinematic(id, onDone);
      return;
    }
    onDone();
  }

  openFinale(): void {
    if (!this._state) return;
    // v5.2 — la nuit 7 a sa propre finale et débouche sur la 9e fin.
    if (this.state.night === 7) {
      this.openNight7Finale();
      return;
    }
    this.closeAllOverlays();
    this.setHudVisible(false);
    this.world?.setVisible(false);
    this.menuOpen = false;
    Audio.music('void');
    const secret = secretEndingUnlocked(this.state);
    const root = h('div', { class: 'ending', id: 'finale', role: 'main', 'aria-label': t('Fin — Nuit 6, La ligne 0', 'Ending — Night 6, Line 0') });
    const choices = h('div', { class: 'choices', style: 'max-width:640px' });
    const add = (label: string, next: () => void, tag = 'choisir') => {
      const b = h('button', { class: 'choice', type: 'button' }, [
        h('span', { class: 'tag', text: choiceTag(tag) }),
        h('span', { class: 'txt', text: label }),
        h('span', { class: 'go', text: '→' }),
      ]);
      b.addEventListener('click', () => {
        Audio.sfx('click');
        next();
      });
      choices.appendChild(b);
    };
    add(t('Arracher la fiche de la ligne 0 et sortir du bâtiment.', 'Rip out line 0’s plug and leave the building.'), () => this.finishEnding('disconnect'), 'fuir');
    add(
      this.state.flags.kessler_hostile
        ? t('Appeler Kessler. Il ne répondra peut-être pas.', 'Call Kessler. He may not answer.')
        : t('Appeler Kessler. Lui remettre le dossier et accepter sa proposition.', 'Call Kessler. Hand him the file and accept his offer.'),
      () => this.finishEnding('wrongline'),
      'obéir',
    );
    add(
      this.state.flags.ilya_trust
        ? t('Rejouer l’appel d’Ilya jusqu’au bout. Il vous a fait confiance.', 'Replay Ilya’s call to the end. He trusted you.')
        : t('Rejouer l’appel d’Ilya jusqu’au bout. Le laisser raccrocher, lui.', 'Replay Ilya’s call to the end. Let him hang up.'),
      () => this.finishEnding('lastmessage'),
      'libérer',
    );
    add(t('Prendre sa place. Devenir la voix qui répond.', 'Take her place. Become the voice that answers.'), () => this.finishEnding('relay'), 'rester');
    if (secret) add(t('Dire les mots que l’enfant n’a jamais dits. Fermer l’appel de 2011.', 'Say the words the child never said. Close the 2011 call.'), () => this.finishEnding('firstword'), 'secret');
    const available = availableEndingIds(this.state, missedCluesForProfile());
    if (available.includes('taken')) {
      add(
        t('Le froid vous cloue sur la chaise. La silhouette s’assoit au poste 04 à votre place.', 'The cold pins you to the chair. The figure sits at desk 04 in your place.'),
        () => this.finishEnding('taken'),
        'subir',
      );
    }
    if (available.includes('vigil')) {
      add(
        t('Ne pas fuir. Décrocher et l’appeler par son nom : faire la ronde avec elle.', 'Do not run. Pick up and call her by name: walk the rounds with her.'),
        () => this.finishEnding('vigil'),
        'veiller',
      );
    }
    if (available.includes('echo_zero')) {
      add(
        t('Décrocher et répondre avec vos propres mots : « Ici le poste quatre. » Fermer la ligne 0.', 'Pick up and answer in your own words: “Desk four here.” Close line 0.'),
        () => this.finishEnding('echo_zero'),
        'dernier appel',
      );
    }
    // v5.3 — fins alternatives courtes réservées au carnet d'Inès.
    if (available.includes(INES_RELAIS_ENDING)) {
      add(
        t('Tenir la veilleuse : rester au poste avec le carnet d’Inès et écrire ce que les appelants ne disent pas.', 'Keep the vigil lamp: stay at the desk with Inès’s notebook and write down what callers do not say.'),
        () => this.finishEnding(INES_RELAIS_ENDING),
        'veiller',
      );
    }
    if (available.includes(INES_ECHO_ENDING)) {
      add(
        t('Répondre à deux voix : tendre le combiné à Léo et fermer la ligne 0 ensemble.', 'Answer with two voices: hand the receiver to Léo and close line 0 together.'),
        () => this.finishEnding(INES_ECHO_ENDING),
        'deux voix',
      );
    }
    // v5.4 — fins courtes liées aux appels manqués retrouvés dans le Dossier.
    if (available.includes(INES_MANQUES_ENDING)) {
      add(
        t('Rappeler les appels manqués : laisser le standard rejouer les six voix que personne n’a décrochées.', 'Call back the missed calls: let the switchboard replay the six voices nobody picked up.'),
        () => this.finishEnding(INES_MANQUES_ENDING),
        'appels manqués',
      );
    }
    if (available.includes(INES_TEMOINS_ENDING)) {
      add(
        t('Nommer les témoins : lire à voix haute les noms que la ligne 0 avait effacés.', 'Name the witnesses: read aloud the names line 0 had erased.'),
        () => this.finishEnding(INES_TEMOINS_ENDING),
        'témoins',
      );
    }
    const inner = h('div', { class: 'ending__inner' }, [
      h('div', { class: 'ending__eyebrow', text: t('NUIT 6 — THE LAST CALL', 'NIGHT 6 — THE LAST CALL') }),
      h('h1', { class: 'ending__title', text: t('La ligne 0', 'Line 0') }),
      h('div', { class: 'ending__sub', text: t('03:41 — Local technique', '03:41 — Technical room') }),
      h('div', { class: 'ending__text' }, [
        h('p', {
          text: t('La bâtie de raccordement est ouverte. Derrière les fiches, le câble de la ligne 0 descend dans le mur, vers l’ancien central. Un téléphone noir est posé sur le capot. Il sonne.', 'The connection frame is open. Behind the sockets, line 0’s cable runs down into the wall, towards the old exchange. A black telephone sits on the cover. It is ringing.'),
        }),
        h('p', {
          text: secret
            ? t('Vous reconnaissez le son. Vous l’avez entendu il y a quinze ans, dans une cage d’escalier, avec l’odeur de gaz et la voix de votre mère qui vous disait de sortir. Vous savez ce que la machine attend. Vous savez aussi que personne ne viendra le dire à votre place.', 'You recognise the sound. You heard it fifteen years ago, in a stairwell, with the smell of gas and your mother’s voice telling you to get out. You know what the machine is waiting for. You also know nobody will come to say it for you.')
            : t('Ilya est assis contre le mur, les yeux ouverts. Il ne parle plus qu’avec des morceaux de phrases empruntées. Sur sa manche, un nom a été écrit au stylo : le vôtre. Vous n’avez plus beaucoup de temps.', 'Ilya sits against the wall, eyes open. He now speaks only in borrowed fragments of sentences. On his sleeve, a name has been written in pen: yours. You do not have much time left.'),
        }),
        ...this.finaleEchoes().map((text) => h('p', { text })),
        ...(isInes(this.state)
          ? [
              h('p', {
                text: `${t('Carnet d’Inès', 'Inès’s notebook')} — ${(this.state.inesNotes ?? [])
                  .map((id) => { const n = INES_NOTE_BY_NIGHT[Number(id.slice(1, 2))] ?? INES_NOTE_BY_NIGHT[Number(id.slice(0, 1))]; return n ? (getLocale() === 'en' ? n.titleEn : n.title) : id; })
                  .filter(Boolean)
                  .join(' · ') || t('aucune annotation pour le moment', 'no notes yet')}.`,
              }),
            ]
          : []),
        h('p', { text: t('Choisissez ce que vous faites. Ce choix ne sera pas corrigé.', 'Choose what you do. This choice will not be corrected.') }),
      ]),
      choices,
      h('p', { class: 'mono small', style: 'margin-top:26px;color:#5c6a66', text: secret ? t('Vous avez trouvé ce que les autres n’ont pas cherché.', 'You found what the others did not look for.') : t('Certaines portes restent ouvertes. Certaines questions aussi.', 'Some doors stay open. Some questions too.') }),
    ]);
    root.appendChild(inner);
    applyI18n(root);
    this.overlayEl.appendChild(root);
    this.overlayEl.style.pointerEvents = 'auto';
  }

  /** v5.2 — finale de la nuit 7 : le toit, la clé et la 9e fin « Le standard rallume ». */
  private openNight7Finale(): void {
    if (!this._state) return;
    this.closeAllOverlays();
    this.setHudVisible(false);
    this.world?.setVisible(false);
    this.menuOpen = false;
    Audio.music('void');
    const ready = night7EndingUnlocked(this.state);
    const root = h('div', { class: 'ending', id: 'finale', 'data-night7-finale': '1', role: 'main', 'aria-label': t('Fin — Nuit 7, La nuit blanche', 'Ending — Night 7, The White Night') });
    const choices = h('div', { class: 'choices', style: 'max-width:640px' });
    const add = (label: string, next: () => void, tag = 'choisir') => {
      const b = h('button', { class: 'choice', type: 'button' }, [
        h('span', { class: 'tag', text: choiceTag(tag) }),
        h('span', { class: 'txt', text: label }),
        h('span', { class: 'go', text: '→' }),
      ]);
      b.addEventListener('click', () => {
        Audio.sfx('click');
        next();
      });
      choices.appendChild(b);
    };
    if (ready) {
      add(t('Tourner la clé du standard. Rallumer toutes les lignes du centre.', 'Turn the switchboard key. Relight every line of the centre.'), () => this.finishEnding('rekindle'), 'rallumer');
    }
    add(t('Redescendre sans tourner la clé. Laisser la nuit blanche se refermer.', 'Go back down without turning the key. Let the White Night close again.'), () => this.leaveToMenu(), 'éteindre');
    const inner = h('div', { class: 'ending__inner' }, [
      h('div', { class: 'ending__eyebrow', text: t('NUIT 7 — LA NUIT BLANCHE', 'NIGHT 7 — THE WHITE NIGHT') }),
      h('h1', { class: 'ending__title', text: t('Le toit', 'The roof'), tabindex: '-1' }),
      h('div', { class: 'ending__sub', text: t('02:14 — antenne du centre 911', '02:14 — Bellgrave 911 antenna') }),
      h('div', { class: 'ending__text' }, [
        h('p', {
          text: t('La neige monte jusqu’à vos chevilles. Devant vous, l’antenne de Bellgrave pointe dans un ciel blanc. Au pied du mât, la fiche de bakélite noire dépasse de la neige : six logements gravés, six lignes qui attendent.', 'Snow rises to your ankles. Ahead, Bellgrave’s antenna points into a white sky. At the foot of the mast, the black bakelite plate sticks out of the snow: six engraved sockets, six lines waiting.'),
        }),
        h('p', {
          text: ready
            ? t('Vous sortez la clé de votre poche. Elle est chaude. Derrière vous, la cage d’escalier compte ses treize marches ; en dessous, le standard retient son souffle. Ce que vous faites maintenant, aucune autre nuit ne pourra le défaire.', 'You take the key from your pocket. It is warm. Behind you, the stairwell counts its thirteen steps; below, the switchboard holds its breath. What you do now, no other night can undo.')
            : t('Il manque encore quelque chose pour rallumer le standard : les six appels, le manuel ou la fiche du toit. Redescendez finir ce que la nuit blanche attend.', 'Something is still missing to relight the switchboard: the six calls, the manual or the roof plate. Go back down and finish what the White Night waits for.'),
        }),
        h('p', { text: t('Choisissez ce que vous faites. Ce choix ne sera pas corrigé.', 'Choose what you do. This choice will not be corrected.') }),
      ]),
      choices,
      h('p', { class: 'mono small', style: 'margin-top:26px;color:#5c6a66', text: ready ? t('Le standard n’attend plus que votre main.', 'The switchboard only waits for your hand.') : t('La nuit blanche n’est pas encore finie.', 'The White Night is not over yet.') }),
    ]);
    root.appendChild(inner);
    applyI18n(root);
    this.overlayEl.appendChild(root);
    this.overlayEl.style.pointerEvents = 'auto';
    root.querySelector<HTMLElement>('.ending__title')?.focus({ preventScroll: true });
  }

  private finaleEchoes(): string[] {
    const echoes: string[] = [];
    if (this.state.clues.includes('preuve_suture')) {
      echoes.push(
        t('Dans votre poche, le rapport de 2012. Vous pourriez le publier. Cela ne fermerait pas la ligne, mais cela ferait exister les morts.', 'In your pocket, the 2012 report. You could publish it. It would not close the line, but it would make the dead exist.'),
      );
    }
    if (this.state.flags.ines_in_line) {
      echoes.push(
        t('Au-dessus, la ligne 05 attend. Inès est peut-être encore en train de répondre. Vous ne savez pas si elle vous entend.', 'Upstairs, line 05 is waiting. Inès may still be answering. You do not know if she can hear you.'),
      );
    } else if (this.state.flags.ines_waiting) {
      echoes.push(
        t('Inès est descendue chercher deux cafés. Le second est resté sur le bureau. La ligne 05 ne s’est pas fermée.', 'Inès went down to get two coffees. The second stayed on the desk. Line 05 never closed.'),
      );
    }
    if (this.state.flags.kessler_confessed) {
      echoes.push(
        t('Kessler a dit qu’il n’aurait pas dû vous laisser seul. Il n’a pas dit comment réparer. Il n’a peut-être pas su.', 'Kessler said he should not have left you alone. He did not say how to fix it. Perhaps he did not know.'),
      );
    }
    if (this.state.flags.photo_seen) {
      echoes.push(
        t('La photo de Nora est dans votre poche. Vous ne l’avez pas montrée à Ilya. Pas encore.', 'Nora’s photo is in your pocket. You have not shown it to Ilya. Not yet.'),
      );
    }
    if (this.state.flags.ferrand_temoin_lu) {
      echoes.push(
        t('Hélène Ferrand a signé une décharge de 3 000 euros le lendemain de l’incendie. Elle a gardé la souche du chèque. Elle attend que quelqu’un la lise.', 'Hélène Ferrand signed a 3,000-euro waiver the day after the fire. She kept the cheque stub. She is waiting for someone to read it.'),
      );
    }
    if (this.state.flags.kessler_2011) {
      echoes.push(
        t('Kessler a signé la feuille de service à 00 h 20. Il avait trente-sept ans. Il n’a pas oublié le petit garçon dans l’escalier.', 'Kessler signed the duty sheet at 00:20. He was thirty-seven. He has not forgotten the little boy in the stairwell.'),
      );
    }
    return echoes.slice(0, 2);
  }

  // ── session ──────────────────────────────────────────────────────────────

  private loadMenus(): Promise<Menus> {
    if (this.menus) return Promise.resolve(this.menus);
    if (!this.menusPromise) {
      this.menusPromise = import('./menu').then(({ Menus }) => {
        this.menus = new Menus(this.uiEl, this.menuActions(), this.settings);
        return this.menus;
      });
    }
    return this.menusPromise;
  }

  /** v5.4 — applique la langue mémorisée du profil actif (et le pack EN si besoin). */
  private async applyProfileLocale(): Promise<void> {
    const loc = getProfileLocale(getActiveProfileId());
    this.settings = { ...this.settings, locale: loc };
    saveSettings(this.settings);
    setLocale(loc);
    this.applySettings(this.settings);
    await applyContentLocaleFor(loc);
    this.hudEl?.setAttribute('aria-label', t('Interface de jeu', 'Game interface'));
    announceLive(t('Jeu chargé — menu principal.', 'Game loaded — main menu.'));
  }

  private async openProfilesGate(): Promise<void> {
    this.uiEl.innerHTML = '';
    Audio.music('menu');
    // v5.4 — l'écran de profils suit la langue du profil actif ; le pack EN
    // n'est chargé que dans ce cas (le premier écran français reste léger).
    const loc = getProfileLocale(getActiveProfileId());
    this.settings = { ...this.settings, locale: loc };
    setLocale(loc);
    announceLive(t('Jeu chargé — menu principal.', 'Game loaded — main menu.'));
    if (loc === 'en') {
      try {
        await applyContentLocaleFor('en');
      } catch {
        /* le pack se rechargera à l'entrée du menu */
      }
    }
    const { renderProfilesScreen } = await import('./profiles-screen');
    renderProfilesScreen(this.uiEl, {
      initial: true,
      onChosen: () => {
        this.reloadProfileData();
        void (async () => {
          await this.applyProfileLocale();
          const m = await this.loadMenus();
          m.showMain();
        })();
      },
      onProjection: () => {
        void (async () => {
          const { renderProjection } = await import('./projection');
          await renderProjection(this.uiEl, { onBack: () => void this.openProfilesGate() });
        })();
      },
    });
  }

  private backToMenu(): void {
    void this.loadMenus().then((m) => m.showMain());
  }

  private menuActions() {
    return {
      onPostlude: (endingId: string) => this.openPostlude(endingId),
      onNewGame: (slot: number, character?: CharacterId) => void this.startNew(slot, undefined, character),
      onProfileChosen: () => this.reloadProfileData(),
      onProfileLocale: () => this.applyProfileLocale(),
      onAchievement: (id: string) => this.unlockAchievement(id),
      onMissedPlayed: (_callId: string, clueId: string | undefined) => this.handleMissedPlayed(clueId),
      onNight7: (slot: number) => void this.startNight7(slot),
      onNight0: () => void this.startNight0(),
      onNight8: () => void this.startNight8(),
      onNight9: () => void this.startNight9(),
      onNight10: () => void this.startNight10(),
      onNight11: () => void this.startNight11(),
      onNgPlus: () => void this.startNgPlus(),
      onListenLine: () => void this.startListenLine(),
      onNuitBlaque: () => void this.startNuitBlaque(),
      onCauchemar: () => void this.startCauchemar(),
      onNewGamePlusMastery: () => void this.startNgPlus(),
      onNewGamePlus: (slot: number, variantId: string, character?: CharacterId) => void this.startNew(slot, variantId, character),
      onContinue: () => void this.continueGame(),
      onStory: () => this.showStory(),
      onLoad: (slot: number) => void this.loadSlot(slot),
      onDelete: () => {},
      onSettings: (s: Settings) => {
        this.settings = s;
        saveSettings(s);
        this.applySettings(s);
        Audio.applySettings(s);
      },
      onGuide: () => this.showOperatorGuide(),
      onCredits: () => {},
      onMainMenu: () => this.leaveToMenu(),
    };
  }

  private async startNew(slot: number, replayId?: string, character: CharacterId = 'leo'): Promise<void> {
    Audio.init(this.settings);
    this.audioReady = true;
    // v4.5 — Nouvelle partie + : uniquement avec une fin déjà obtenue.
    const career = loadCareer(this.endings);
    let variant = replayId ? replayVariantFor(replayId) : null;
    if (variant && !this.endings.includes(variant.ending)) variant = null;
    const runId = beginRun(career, !!variant);
    this.career = career;
    saveCareer(career);
    const chosen: CharacterId = character === 'ines' ? 'ines' : 'leo';
    this._state = newGame(slot, this.settings, chosen);
    this.syncMissedClues();
    this.state.playerName = chosen === 'ines' ? 'Inès' : 'Léo';
    this.state.flags.run_id = runId;
    if (chosen === 'ines') {
      this.state.flags.character_ines = true;
      this.toast(t('Inès au poste 04', 'Inès at desk 04'), t('Son carnet modifiera les choix et révélera deux fins alternatives.', 'Her notebook will change the choices and reveal two alternative endings.'), 'info');
    }
    if (variant) {
      this.state.replay = { variant: variant.ending, run: runId };
      this.state.flags.replay_active = true;
      this.state.flags.prologue_done = true;
      this.state.flags.prologue_skipped = true;
    }
    this.roomId = 'accueil';
    await SaveSystem.save(this.state);
    await this.beginSession();
  }

  /** v5.6 — lance la nuit 0 « Le premier appel » (module et sauvegarde séparés). */
  private async startNight0(): Promise<void> {
    const { renderNight0 } = await import('./night0');
    this.uiEl.innerHTML = '';
    await renderNight0(this.uiEl, {
      settings: this.settings,
      onExit: () => {
        void this.loadMenus().then((m) => m.showMain());
      },
      onComplete: () => this.onNight0Complete(),
    });
  }

  /** v5.6 — fin de la nuit 0 : 15e fin secrète, six succès, sans toucher aux sauvegardes 1–7. */
  private async onNight0Complete(): Promise<string | void> {
    const [{ night0SecretReady }, { unlockNight0Ending, refreshNight0Achievements }] = await Promise.all([
      import('../core/night0'),
      import('../core/night0'),
    ]);
    const ready = night0SecretReady();
    let isNew = false;
    if (ready) isNew = unlockNight0Ending();
    const unlocked = refreshNight0Achievements();
    this.endings = this.readEndings();
    this.achievements = this.readAchievements();
    const en = getLocale() === 'en';
    for (const id of unlocked) {
      const a = ACHIEVEMENTS.find((item) => item.id === id);
      if (a) this.toast(t('Succès débloqué', 'Achievement unlocked'), en ? (a.titleEn ?? a.title) : a.title, 'secret');
    }
    if (unlocked.length) Audio.sfx('chime');
    if (!ready) return undefined;
    const title = t('Fin secrète débloquée : Le premier appel (15 / 16)', 'Secret ending unlocked: The First Call (15 / 16)');
    if (isNew) {
      this.toast(title, t('La galerie et la complétion sont à jour.', 'The gallery and completion are up to date.'), 'secret');
      Audio.sfx('chime');
    }
    return isNew ? title : t('Fin secrète « Le premier appel » — déjà dans la galerie (15 / 16).', 'Secret ending “The First Call” — already in the gallery (15 / 16).');
  }

  /** v5.7 — lance la nuit 8 « Le dernier opérateur » (module et sauvegarde séparés). */
  private async startNight8(): Promise<void> {
    const { renderNight8 } = await import('./night8');
    this.uiEl.innerHTML = '';
    await renderNight8(this.uiEl, {
      settings: this.settings,
      onExit: () => {
        void this.loadMenus().then((m) => m.showMain());
      },
      onComplete: () => this.completeNight('n8'),
    });
  }

  /** v5.8 — lance la Ligne d'écoute (mode autonome, chunk séparé). */
  private async startListenLine(): Promise<void> {
    const { renderListenLine } = await import('./listen-line');
    this.uiEl.innerHTML = '';
    await renderListenLine(this.uiEl, {
      onExit: () => {
        void this.loadMenus().then((m) => m.showMain());
      },
      onAchievement: (id: string) => this.unlockAchievement(id),
    });
  }

  /** v5.8 — lance la nuit 9 « Le fil » (module et sauvegarde séparés). */
  private async startNight9(): Promise<void> {
    const { renderNight9 } = await import('./night9');
    this.uiEl.innerHTML = '';
    await renderNight9(this.uiEl, {
      settings: this.settings,
      onExit: () => {
        void this.loadMenus().then((m) => m.showMain());
      },
      onComplete: () => this.completeNight('n9'),
    });
  }

  /** v5.9 — lance la nuit 10 « L'émetteur » (module et sauvegarde séparés). */
  private async startNight10(): Promise<void> {
    const { renderNight10 } = await import('./night10');
    this.uiEl.innerHTML = '';
    await renderNight10(this.uiEl, {
      settings: this.settings,
      onExit: () => {
        void this.loadMenus().then((m) => m.showMain());
      },
      onComplete: () => this.completeNight('n10'),
    });
  }

  /** v6.0 — lance la nuit 11 « La dernière nuit » (module et sauvegarde séparés). */
  private async startNight11(): Promise<void> {
    await ensureCoreData();
    const { renderNight11 } = await import('./night11');
    this.uiEl.innerHTML = '';
    await renderNight11(this.uiEl, {
      settings: this.settings,
      onExit: () => {
        void this.loadMenus().then((m) => m.showMain());
      },
      onComplete: () => this.completeNight('n11'),
    });
  }

  /** v6.1 — lance le mode Cauchemar (11 nuits, une vie, indices retirés, handicap aléatoire). */
  private async startCauchemar(): Promise<void> {
    const { renderCauchemar } = await import('./cauchemar');
    this.uiEl.innerHTML = '';
    renderCauchemar(this.uiEl, {
      onExit: () => {
        void this.loadMenus().then((m) => m.showMain());
      },
      onAchievement: (id: string) => this.unlockAchievement(id),
    });
  }

  /** v6.0 — lance la Nouvelle partie + (11 nuits, maîtrise, top 10 local, sauvegarde séparée). */
  private async startNgPlus(): Promise<void> {
    await ensureCoreData();
    const { renderNgPlus } = await import('./ngplus');
    this.uiEl.innerHTML = '';
    renderNgPlus(this.uiEl, {
      onExit: () => {
        void this.loadMenus().then((m) => m.showMain());
      },
      onAchievement: (id: string) => this.unlockAchievement(id),
    });
  }

  /** v5.8/v5.9 — fin des nuits scénarisées : fin secrète, succès et galerie, sans toucher aux sauvegardes. */
  private async completeNight(kind: 'n8' | 'n9' | 'n10' | 'n11'): Promise<string | void> {
    let res: { ready: boolean; isNew: boolean; unlocked: string[]; finalChoice?: string; missingThread?: number; missingClues?: number; perfectReady?: boolean; perfectNew?: boolean; errors?: number; n10Flawless?: boolean };
    if (kind === 'n8') {
      const m = await import('../core/night8');
      const ready = m.night8SecretReady();
      res = { ready, isNew: ready ? m.unlockNight8Ending() : false, unlocked: m.refreshNight8Achievements() };
    } else if (kind === 'n9') {
      const m = await import('../core/night9');
      const ready = m.night9SecretReady();
      res = { ready, isNew: ready ? m.unlockNight9Ending() : false, unlocked: m.refreshNight9Achievements() };
    } else if (kind === 'n10') {
      res = await (await import('../core/night10')).completeNight10ForUi();
    } else {
      res = await (await import('../core/night11')).completeNight11ForUi();
    }
    this.endings = this.readEndings();
    this.achievements = this.readAchievements();
    const en = getLocale() === 'en';
    for (const id of res.unlocked) {
      const a = ACHIEVEMENTS.find((item) => item.id === id);
      if (a) this.toast(t('Succès débloqué', 'Achievement unlocked'), en ? (a.titleEn ?? a.title) : a.title, 'secret');
    }
    if (res.unlocked.length) Audio.sfx('chime');
    if (kind === 'n11') {
      if (res.perfectReady) {
        if (res.perfectNew) {
          this.toast(t('Fin parfaite débloquée : Aube claire (20 / 20)', 'Perfect ending unlocked: Clear Dawn (20 / 20)'), t('La galerie est complète : 20 fins sur 20, 100 %.', 'The gallery is complete: 20 endings out of 20, 100%.'), 'secret');
          Audio.sfx('chime');
          return t('Fin parfaite débloquée : Aube claire (20 / 20). Galerie complète, 20 / 20 (100 %).', 'Perfect ending unlocked: Clear Dawn (20 / 20). Gallery complete, 20 / 20 (100%).');
        }
        return t('Fin parfaite « Aube claire » — déjà dans la galerie (20 / 20).', 'Perfect ending “Clear Dawn” — already in the gallery (20 / 20).');
      }
      if (res.ready) {
        if (res.isNew) {
          this.toast(t('Fin secrète débloquée : La dernière nuit (19 / 20)', 'Secret ending unlocked: The Last Night (19 / 20)'), t('La galerie passe à 19 fins sur 20.', 'The gallery reaches 19 endings out of 20.'), 'secret');
          Audio.sfx('chime');
          return t('Fin secrète débloquée : La dernière nuit (19 / 20).', 'Secret ending unlocked: The Last Night (19 / 20).');
        }
        return t('Fin secrète « La dernière nuit » — déjà dans la galerie (19 / 20).', 'Secret ending “The Last Night” — already in the gallery (19 / 20).');
      }
      if (res.finalChoice === 'aube') {
        return t(
          `Fin parfaite non débloquée : ${res.errors ?? 0} erreur(s) en nuit 11 ; il faut aussi la nuit 10 sans erreur, les 7 hypothèses justes et les trois choix décisifs justes.`,
          `Perfect ending not unlocked: ${res.errors ?? 0} mistake(s) in Night 11; Nights 10 also had to be flawless, with all 7 true hypotheses and the three right decisive choices.`,
        );
      }
      return t(
        `Fin secrète non débloquée : ${res.missingClues ?? 0} indice(s) et ${res.missingThread ?? 0} hypothèse(s) juste(s) du Fil rouge manquent dans le Dossier.`,
        `Secret ending not unlocked: ${res.missingClues ?? 0} clue(s) and ${res.missingThread ?? 0} true Red Thread hypothesis(es) are missing from the Dossier.`,
      );
    }
    if (!res.ready) {
      if (kind !== 'n10') return undefined;
      if (res.finalChoice !== 'emettre') {
        return t('Fin cachée non débloquée : il fallait choisir « Émettre la vérité sur 04,4 MHz ».', 'Hidden ending not unlocked: you had to choose “Broadcast the truth on 04.4 MHz”.');
      }
      return t(
        `Fin cachée non débloquée : ${res.missingClues ?? 0} indice(s) et ${res.missingThread ?? 0} hypothèse(s) juste(s) du Fil rouge manquent dans le Dossier.`,
        `Hidden ending not unlocked: ${res.missingClues ?? 0} clue(s) and ${res.missingThread ?? 0} true Red Thread hypothesis(es) are missing from the Dossier.`,
      );
    }
    const title =
      kind === 'n8'
        ? t('Fin secrète débloquée : Le dernier opérateur (16 / 18)', 'Secret ending unlocked: The Last Operator (16 / 18)')
        : kind === 'n9'
          ? t('Fin secrète débloquée : Le fil (17 / 18)', 'Secret ending unlocked: The Thread (17 / 18)')
          : t('Fin cachée débloquée : L’émetteur (18 / 18)', 'Hidden ending unlocked: The Transmitter (18 / 18)');
    if (res.isNew) {
      this.toast(title, t('La galerie et la complétion sont à jour.', 'The gallery and completion are up to date.'), 'secret');
      Audio.sfx('chime');
    }
    if (res.isNew) return title;
    return kind === 'n8'
      ? t('Fin secrète « Le dernier opérateur » — déjà dans la galerie (16 / 18).', 'Secret ending “The Last Operator” — already in the gallery (16 / 18).')
      : kind === 'n9'
        ? t('Fin secrète « Le fil » — déjà dans la galerie (17 / 18).', 'Secret ending “The Thread” — already in the gallery (17 / 18).')
        : t('Fin cachée « L’émetteur » — déjà dans la galerie (18 / 18).', 'Hidden ending “The Transmitter” — already in the gallery (18 / 18).');
  }

  /** v5.9 — lance le mode Nuit blanche (module séparé, dix nuits, une vie de fiche). */
  private async startNuitBlaque(): Promise<void> {
    await ensureCoreData();
    const { renderNuitBlaque } = await import('./nuit-blanche');
    this.uiEl.innerHTML = '';
    renderNuitBlaque(this.uiEl, {
      onExit: () => {
        void this.loadMenus().then((m) => m.showMain());
      },
      onAchievement: (id: string) => this.unlockAchievement(id),
    });
  }

  /** v5.2 — lance la nuit 7 « La nuit blanche » dans un emplacement, après la fin 8. */
  private async startNight7(slot: number): Promise<void> {
    if (!night7Unlocked(this.endings)) {
      this.toast(t('Nuit blanche verrouillée', 'White Night locked'), t('Découvrez d’abord la fin 8 « Le dernier appel » (echo_zero).', 'First discover ending 8, “The Last Call” (echo_zero).'), 'info');
      return;
    }
    Audio.init(this.settings);
    this.audioReady = true;
    const career = loadCareer(this.endings);
    const runId = beginRun(career, false);
    this.career = career;
    saveCareer(career);
    this._state = newGame(slot, this.settings, 'leo');
    this.syncMissedClues();
    this.state.night = 7;
    this.state.beat = 0;
    this.state.flags.run_id = runId;
    this.state.flags.prologue_done = true;
    this.state.flags.prologue_skipped = true;
    this.state.flags.n7_started = true;
    this.state.rooms = [...unlockedRooms(7)];
    this.roomId = 'salle';
    await SaveSystem.save(this.state);
    await this.beginSession();
  }

  private async continueGame(): Promise<void> {
    const latest = await SaveSystem.latest();
    if (!latest) {
      // No readable save: send the player where they can start or repair one.
      const metas = await SaveSystem.list();
      if (metas.length) {
        this.toast(t('Sauvegarde illisible', 'Unreadable save'), t('Choisissez un emplacement ou commencez une nouvelle partie.', 'Choose a slot or start a new game.'), 'warning');
        void this.loadMenus().then((m) => m.showSlots('load'));
      } else {
        this.toast(t('Aucune partie enregistrée', 'No saved game'), t('Choisissez un emplacement pour commencer.', 'Choose a slot to begin.'), 'info');
        void this.loadMenus().then((m) => m.showSlots('new'));
      }
      return;
    }
    this.audioReady = true;
    Audio.init(this.settings);
    this._state = latest;
    this.syncMissedClues();
    await this.beginSession();
  }

  private async loadSlot(slot: number): Promise<void> {
    const state = await SaveSystem.load(slot);
    if (!state) {
      this.toast(t('Sauvegarde illisible', 'Unreadable save'), t('Le fichier est corrompu ou incomplet.', 'The file is corrupted or incomplete.'), 'warning');
      return;
    }
    Audio.init(this.settings);
    this.audioReady = true;
    this._state = state;
    this.syncMissedClues();
    await this.beginSession();
  }

  private async beginSession(): Promise<void> {
    const s = this.state;
    // v5.2 — charge les données de base et les seuls appels de la nuit en cours.
    await ensureGameData(s.night);
    if (this._state !== s) return;
    this.initTimingSession(s);
    // Settings may have changed while the game was at the menu.
    s.flags.quality = this.settings.quality;
    this.applySettings(this.settings);
    this.sessionStarted = true;
    this.menuOpen = false;
    this.controlsHintShown = false;
    this.menus?.stopMenuAmbience();
    this.uiEl.innerHTML = '';
    this.uiEl.style.pointerEvents = 'none';
    this.overlayEl.style.pointerEvents = 'none';
    for (const room of unlockedRooms(s.night)) if (!s.rooms.includes(room)) s.rooms.push(room);
    this.roomId = (s.flags.__room as string) || (s.night <= 1 ? 'accueil' : 'salle');
    if (!s.rooms.includes(this.roomId)) this.roomId = 'salle';
    await this.ensureWorld();
    if (this._state !== s) return;
    this.world?.setVisible(true);
    this.world?.respawn(this.roomId, null);
    this.setHudVisible(true);
    Audio.init(this.settings);
    Audio.setNight(s.night);
    Audio.music(s.night <= 2 ? 'night' : s.night <= 4 ? 'tension' : 'void');
    Audio.ambience_(s.night >= 4 ? 'deep' : 'night');
    this.startPlayClock();
    this.updateHud();
    this.showRoomCard(ROOMS[this.roomId]?.name ?? 'Centre', ROOMS[this.roomId]?.subtitle ?? '');
    this.state.flags.__started = true;
    if (!s.flags.prologue_done && s.night === 1) {
      this.openPrologue();
      return;
    }
    this.startHorror();
    this.runner.run();
    this.maybeNewPlayerHelp();
    void this.save(true);
  }

  /** v4.6 — the 3D governor asks to lower or restore effects without removing gameplay. */
  private onAutoQuality(quality: 'low' | 'high'): void {
    if (!this._state || this.settings.autoQuality === false) return;
    if (this.settings.quality === quality) return;
    this.settings = { ...this.settings, quality };
    saveSettings(this.settings);
    this.applySettings(this.settings);
    if (quality === 'low') {
      this.toast(t('Qualité automatique', 'Automatic quality'), t('Le matériel peine : résolution et effets réduits pour viser 30 images par seconde.', 'The hardware is struggling: resolution and effects lowered to aim for 30 frames per second.'), 'info');
    } else {
      this.toast(t('Qualité automatique', 'Automatic quality'), t('Le matériel suit : les effets graphiques sont rétablis.', 'The hardware is keeping up: graphics effects are restored.'), 'info');
    }
    Audio.sfx('switch');
  }

  /** v4.6 — audit the current screen: document width, tap targets, nested scroll, overflow. */
  auditLayout(name = 'ecran'): LayoutAuditReport {
    const report = runLayoutAudit(this.root, name);
    this.lastLayoutAudit = report;
    return report;
  }

  private startHorror(): void {
    this.horror.start();
    this.horror.setActive(true);
    if (!this.controlsHintShown) {
      this.controlsHintShown = true;
      window.setTimeout(() => {
        if (!this._state || this.desk || this.cinematic || this.prologue) return;
        this.showHint(
          isTouch()
            ? t('Joystick à gauche pour marcher — glissez à droite pour regarder — UTILISER pour interagir.', 'Joystick on the left to walk — drag on the right to look — USE to interact.')
            : t('ZQSD / WASD : marcher — souris : regarder — MAJ : courir — Ctrl : s’accroupir — F : lampe — E / clic : interagir.', 'WASD / ZQSD: walk — mouse: look — Shift: run — Ctrl: crouch — F: flashlight — E / click: interact.'),
          7000,
        );
      }, 2600);
    }
  }

  private openPrologue(): void {
    this.setHudVisible(false);
    this.world?.setVisible(false);
    this.overlayEl.innerHTML = '';
    this.overlayEl.style.pointerEvents = 'auto';
    Audio.stopAll();
    Audio.music('void');
    this.menuOpen = false;
    // v5.3 — le prologue est chargé à la demande (hors bundle du premier écran).
    void import('./prologue').then(({ PrologueView }) => {
      const view = new PrologueView(this, () => {
        this.prologue = null;
        this.overlayEl.style.pointerEvents = 'none';
        this.checkAchievements();
        this.world?.setVisible(true);
        this.setHudVisible(true);
        this.startHorror();
        this.restoreNightMusic();
        this.maybeNewPlayerHelp();
        this.updateHud();
        this.runner.run();
      });
      this.prologue = view;
      view.mount(this.overlayEl);
    });
  }

  private showStory(): void {
    const root = h('div', { class: 'screen storyscreen', role: 'main', 'aria-label': t('L’histoire jusqu’ici', 'The story so far') });
    announceLive(t('L’histoire jusqu’ici.', 'The story so far.'));
    root.appendChild(
      h('div', { class: 'topbar' }, [
        h('div', { class: 'topbar__brand' }, [
          h('span', { class: 'topbar__title', text: 'THE LAST CALL' }),
          h('span', { class: 'topbar__sub', text: 'L’HISTOIRE JUSQU’ICI' }),
        ]),
        button('Retour', 'ghost small', () => this.backToMenu()),
      ]),
    );
    const page = h('div', { class: 'page' });
    page.appendChild(
      h('div', { class: 'page__head' }, [
        h('h2', { text: 'Une seule nuit a tout commencé.' }),
        h('p', { text: '14 mars 2011. Un enfant de six ans appelle le 911 pendant l’incendie de son immeuble. Le centre 911 le laisse en attente quatorze minutes. Sa mère meurt. Quinze ans plus tard, l’enfant prend le poste 04.' }),
      ]),
    );
    const timeline = h('div', { class: 'story-timeline' });
    const chapters = [
      { k: '1974 — 1998', t: 'Le central manuel de Bellgrave', d: 'La ligne 0 est installée. Le central ferme en 1998. La bâtie de raccordement reste dans le mur.' },
      { k: '14 MARS 2011 — 23 H 41', t: 'L’appel non traité', d: 'Nora Vasseur meurt au troisième étage. Léo reste au téléphone. Le système enregistre : « session ouverte ».' },
      { k: '3 SEPTEMBRE 2026', t: 'La disparition d’Ilya Voss', d: 'Il découvre la bobine 6 et refuse de dire les mots. Le centre le garde au niveau −1.' },
      { k: '12 — 18 NOVEMBRE 2026', t: 'Six nuits au poste 04', d: 'Léo entend la voix de sa mère, découvre la vérité, et doit décider ce qu’il fera de la ligne 0.' },
    ];
    for (const c of chapters) {
      timeline.appendChild(h('div', { class: 'story-beat' }, [h('div', { class: 'story-beat__k', text: c.k }), h('div', { class: 'story-beat__t', text: c.t }), h('p', { text: c.d })]));
    }
    page.appendChild(timeline);
    const nights = h('div', { class: 'story-nights' });
    const nightNotes = [
      'Premier poste. Premier appel qui ne devrait pas exister.',
      'Deux voix sur la même ligne. Un rapport signé par Léo.',
      'La bobine 6. L’enfant de 2011 a la voix de Léo.',
      '03 h 03. Toutes les lignes sonnent. Le centre se vide.',
      'Personne. Ilya est vivant dans le local technique.',
      'La ligne 0 attend une décision. Il n’y aura pas de seconde prise.',
    ];
    for (const n of NIGHTS) {
      nights.appendChild(
        h('div', { class: 'story-night' }, [
          h('div', { class: 'story-night__n', text: `${t('NUIT', 'NIGHT')} ${String(n.night).padStart(2, '0')}` }),
          h('div', {}, [h('strong', { text: n.title }), h('span', { class: 'mono small', text: ` — ${n.date}` }), h('p', { text: nightNotes[n.night - 1] ?? n.subtitle })]),
        ]),
      );
    }
    page.appendChild(h('div', { class: 'panel-title', style: 'margin-top:22px' }, [h('span', { text: 'Les six nuits' })]));
    page.appendChild(nights);
    page.appendChild(
      h('div', { class: 'btn-row', style: 'margin-top:18px' }, [
        button('Revoir le prologue de 2011', 'ghost', () => {
          this.uiEl.innerHTML = '';
          this.menuOpen = false;
          this.openCinematic('prologue_2011', () => {
            this.menuOpen = true;
            this.backToMenu();
          });
        }),
      ]),
    );
    void SaveSystem.latest().then((state) => {
      if (!state) return;
      const { found, total } = truthProgress(state);
      const known = h('div', { class: 'story-known' }, [
        h('div', { class: 'panel-title' }, [h('span', { text: t('Ce que votre partie a établi', 'What your run has established') }), h('span', { class: 'mono small', text: `${found} / ${total}` })]),
        ...knownShorts(state, 4).map((s) => h('div', { class: 'story-fact', text: tr(s) })),
        found === 0 ? h('p', { class: 'small dim', text: t('Aucune enquête en cours. Commencez une partie pour remplir ce dossier.', 'No investigation in progress. Start a run to fill this file.') }) : null,
      ]);
      page.appendChild(known);
    });
    root.appendChild(page);
    applyI18n(root);
    this.uiEl.innerHTML = '';
    this.uiEl.style.pointerEvents = 'auto';
    this.uiEl.appendChild(root);
    this.menuOpen = true;
    bindScreenBack(root, () => this.backToMenu());
    root.querySelector<HTMLElement>('.topbar .btn')?.focus({ preventScroll: true });
  }

  /** v4.3 — discreet end-of-night recap (calls, clues, objects, missed content). */
  showNightJournal(journal: NightJournal, onDone: () => void): void {
    announceLive(t('Journal de nuit — récapitulatif de la nuit.', 'Night journal — recap of the night.'));
    this.overlayEl.querySelectorAll('.nightjournal-layer').forEach((el) => el.remove());
    let closed = false;
    const close = (): void => {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', key);
      layer.remove();
      this.refreshOverlayPointer();
      this.setHudVisible(!this.desk);
      onDone();
    };
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    };
    const section = (label: string, lines: string[], empty: string): HTMLElement =>
      h('div', { class: 'nj-sec' }, [
        h('div', { class: 'nj-k', text: label }),
        ...(lines.length ? lines : [empty]).map((line) => h('div', { class: 'nj-line', text: line })),
      ]);
    const callsLine =
      `${journal.callsHandled} / ${journal.callsTotal} ${t('appels traités', 'calls handled')}` +
      (journal.ambientCallsHandled > 0 ? ` · ${journal.ambientCallsHandled} ${t(`appel${journal.ambientCallsHandled > 1 ? 's' : ''} d’ambiance`, `ambient call${journal.ambientCallsHandled > 1 ? 's' : ''}`)}` : '');
    const docsAndTapes = [...journalDocTitles(journal), ...journalRecordingTitles(journal)];
    const layer = h('div', { class: 'nightjournal-layer', role: 'dialog', 'aria-modal': 'true', 'aria-label': t(`Journal de nuit ${journal.night}`, `Night journal ${journal.night}`) }, [
      h('div', { class: 'nightjournal' }, [
        h('div', { class: 'nj-head' }, [
          h('div', { class: 'nj-kicker', text: `${t('JOURNAL DE NUIT', 'NIGHT JOURNAL')} — ${String(journal.night).padStart(2, '0')}` }),
          h('h2', { text: NIGHT_TITLES[journal.night] ?? '' }),
          h('div', { class: 'nj-date', text: NIGHT_DATES[journal.night] ?? '' }),
        ]),
        h('div', { class: 'nj-grid' }, [
          section(t('APPELS', 'CALLS'), [callsLine], t('Aucun appel traité.', 'No calls handled.')),
          section(t('INDICES', 'CLUES'), journalClueTitles(journal), t('Aucun nouvel indice.', 'No new clues.')),
          section(t('OBJETS TROUVÉS', 'OBJECTS FOUND'), journal.objects, t('Aucun objet examiné.', 'No objects examined.')),
          section(t('DOCUMENTS & BANDES', 'DOCUMENTS & TAPES'), docsAndTapes, t('Aucun document ni bande.', 'No documents or tapes.')),
          section(t('VIE DU BÂTIMENT', 'LIFE OF THE BUILDING'), journal.ambient, t('Le bâtiment est resté tranquille.', 'The building stayed quiet.')),
          section(t('CE QUI A ÉCHAPPÉ', 'WHAT SLIPPED BY'), journal.missed, t('Rien d’essentiel. Le bâtiment garde le reste.', 'Nothing essential. The building keeps the rest.')),
        ]),
        h('div', { class: 'nj-foot' }, [
          h('span', { class: 'nj-note', text: t('Les nuits ne se ressemblent jamais tout à fait.', 'No two nights are ever quite alike.') }),
          button(t('Continuer', 'Continue'), 'primary', close),
        ]),
      ]),
    ]);
    document.addEventListener('keydown', key);
    layer.addEventListener('click', (e) => {
      if (e.target === layer) close();
    });
    this.overlayEl.appendChild(layer);
    this.overlayEl.style.pointerEvents = 'auto';
    this.setHudVisible(false);
    window.setTimeout(() => {
      // Keep the recap at the top: focusing the button must not scroll to the bottom.
      (layer.querySelector('button') as HTMLButtonElement | null)?.focus({ preventScroll: true });
      const card = layer.querySelector('.nightjournal') as HTMLElement | null;
      if (card) card.scrollTop = 0;
    }, 50);
    Audio.sfx('paper');
  }

  showNightCard(def: NightDef, onDone: () => void): void {
    const s = this._state;
    if (!s) {
      onDone();
      return;
    }
    // A saved game can resume while a card is still mounted. Never stack two.
    this.overlayEl.querySelectorAll('.nightcard').forEach((el) => el.remove());
    const facts = knownShorts(s, 3);
    const unknown = nextTruth(s);
    const echo = replayVariantOf(s);
    const close = () => {
      document.removeEventListener('keydown', key);
      card.remove();
      this.refreshOverlayPointer();
      this.setHudVisible(!this.desk);
      onDone();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        close();
      }
    };
    const card = h('div', { class: 'nightcard', role: 'dialog', 'aria-modal': 'true', 'aria-label': t(`Nuit ${def.night} — ${def.title}`, `Night ${def.night} — ${def.title}`), style: `--night-art:url('${new URL(`${import.meta.env.BASE_URL}art/v3-switchboard.jpg`, document.baseURI).href}')` }, [
      h('div', { class: 'nightcard__noise', 'aria-hidden': 'true' }),
      h('div', { class: 'nightcard__inner' }, [
        h('div', { class: 'nightcard__k', text: `${t('NUIT', 'NIGHT')} ${String(def.night).padStart(2, '0')} — ${def.date}` }),
        h('h1', { class: 'nightcard__title', text: def.title }),
        h('p', { class: 'nightcard__sub', text: def.subtitle }),
        ...(echo && def.night === 1
          ? [
              h('div', { class: 'nightcard__echo', 'data-night-echo': echo.ending }, [
                h('span', { class: 'nightcard__label', text: t('NOUVELLE PARTIE +', 'NEW GAME +') }),
                h('strong', { text: tr(echo.title) }),
                h('p', { text: tr(echo.tagline) }),
                h('p', { class: 'nightcard__echo-clue', text: t(`Indice d’écho ajouté : ${CLUES[echo.extraClue]?.title ?? echo.extraClue}`, `Echo clue added: ${CLUES[echo.extraClue]?.title ?? echo.extraClue}`) }),
              ]),
            ]
          : []),
        h('div', { class: 'nightcard__fact' }, [
          h('span', { class: 'nightcard__label', text: facts.length ? t('CE QUE VOUS SAVEZ', 'WHAT YOU KNOW') : t('CE QUE PERSONNE NE VOUS DIT', 'WHAT NO ONE TELLS YOU') }),
          ...(facts.length ? facts : [t('Le poste 04 est libre. C’est tout ce qu’on vous a dit.', 'Desk 04 is free. That is all they told you.')]).map((f) => h('p', { text: tr(f) })),
        ]),
        h('div', { class: 'nightcard__goal' }, [
          h('span', { class: 'nightcard__label', text: t('OBJECTIF', 'OBJECTIVE') }),
          h('strong', { text: def.goal }),
        ]),
        unknown ? h('div', { class: 'nightcard__question', text: t(`Question ouverte : ${unknown.question}`, `Open question: ${unknown.question}`) }) : null,
        h('button', { class: 'btn primary wide', type: 'button', text: t('Commencer la nuit', 'Start the night') }),
      ]),
    ]);
    const start = card.querySelector('button');
    start?.addEventListener('click', close);
    document.addEventListener('keydown', key);
    this.overlayEl.appendChild(card);
    this.overlayEl.style.pointerEvents = 'auto';
    this.setHudVisible(false);
    Audio.sfx('open');
    window.setTimeout(() => (start as HTMLButtonElement | null)?.focus(), 60);
  }

  openSignal(): void {
    if (!this._state || this.signalEl) return;
    const target = 18 + Math.random() * 64;
    let pos = 0;
    let dir = 1;
    let tries = 0;
    let done = false;
    const needle = h('div', { class: 'signal__needle' });
    const zone = h('div', { class: 'signal__zone', style: `left:${target}%` });
    const readout = h('div', { class: 'signal__readout mono', text: t('FRÉQUENCE 0.00 — SIGNAL VIDE', 'FREQUENCY 0.00 — EMPTY SIGNAL') });
    const triesEl = h('div', { class: 'signal__tries mono', text: t('ESSAIS 0 / 3', 'TRIES 0 / 3') });
    const wave = h('div', { class: 'signal__wave', 'aria-hidden': 'true' }, Array.from({ length: 40 }, (_, i) => h('i', { style: `animation-delay:${(i % 9) * 0.08}s` })));
    const close = () => {
      done = true;
      window.cancelAnimationFrame(this.signalRaf);
      this.signalEl?.remove();
      this.signalEl = null;
      this.refreshOverlayPointer();
    };
    const tick = () => {
      if (done) return;
      pos += dir * 0.52;
      if (pos >= 100) {
        pos = 100;
        dir = -1;
      } else if (pos <= 0) {
        pos = 0;
        dir = 1;
      }
      needle.style.left = `${pos}%`;
      readout.textContent = t(`FRÉQUENCE ${(pos * 0.1).toFixed(2)} — ${Math.abs(pos - target) <= 7.5 ? 'SOUFFLE SOUS LA PORTEUSE' : 'PORTEUSE VIDE'}`, `FREQUENCY ${(pos * 0.1).toFixed(2)} — ${Math.abs(pos - target) <= 7.5 ? 'BREATH UNDER THE CARRIER' : 'EMPTY CARRIER'}`);
      this.signalRaf = window.requestAnimationFrame(tick);
    };
    const lock = h('button', { class: 'btn primary', type: 'button', text: t('Verrouiller la fréquence', 'Lock the frequency') });
    lock.addEventListener('click', () => {
      if (done) return;
      tries += 1;
      triesEl.textContent = t(`ESSAIS ${tries} / 3`, `TRIES ${tries} / 3`);
      const dist = Math.abs(pos - target);
      if (dist <= 7.5) {
        close();
        Audio.sfx('lineon');
        this.effect({
          flags: { signal_found: true },
          clue: 'sang_ligne',
          stress: -6,
          note: t('J’ai trouvé une ligne qui respire entre deux fréquences. Elle n’existe sur aucun plan.', 'I found a line breathing between two frequencies. It exists on no plan.'),
        });
        this.toast(t('Signal capté', 'Signal caught'), t('Une ligne respire sous la porteuse. Le carnet a été mis à jour.', 'A line is breathing under the carrier. The notebook has been updated.'), 'secret');
        return;
      }
      Audio.sfx('static');
      readout.textContent = dist < 20 ? t('PROCHE — LE SOUFFLE SE RAPPROCHE', 'CLOSE — THE BREATH IS NEARER') : t('SIGNAL VIDE — RIEN QUE LA PORTEUSE', 'EMPTY SIGNAL — NOTHING BUT THE CARRIER');
      this.state.stress = Math.min(100, this.state.stress + 3);
      this.updateHud();
      if (tries >= 3) {
        close();
        this.effect({ stress: 4, note: t('Le balayage a réveillé quelque chose. La ligne 0 a répondu.', 'The sweep woke something up. Line 0 answered.') });
        this.toast(t('Balayage interrompu', 'Sweep interrupted'), t('La ligne 0 a répondu à votre place.', 'Line 0 answered in your place.'), 'warning');
      }
    });
    const modal = h('div', { class: 'modal signal', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Balayage des fréquences', 'Frequency sweep') }, [
      h('div', { class: 'modal__head' }, [
        h('div', {}, [h('h3', { text: t('Balayage des fréquences', 'Frequency sweep') }), h('div', { class: 'sub', text: t('Salle de surveillance — banc d’écoute', 'Surveillance room — listening desk') })]),
        h('button', { class: 'btn ghost small', type: 'button', text: t('Couper', 'Cut') }),
      ]),
      h('div', { class: 'modal__body' }, [
        h('p', { class: 'small dim', text: t('La porteuse bouge toute seule. Arrêtez le curseur dans la zone faible pour entendre ce qui respire dessous.', 'The carrier drifts on its own. Stop the cursor in the weak zone to hear what breathes beneath it.') }),
        h('div', { class: 'signal__scope' }, [wave, zone, needle, h('div', { class: 'signal__center' })]),
        readout,
        triesEl,
      ]),
      h('div', { class: 'modal__foot' }, [lock]),
    ]);
    const cancel = modal.querySelector('.modal__head button') as HTMLButtonElement | null;
    cancel?.addEventListener('click', close);
    const layer = h('div', { class: 'modal-layer' }, [modal]);
    layer.addEventListener('click', (e) => {
      if (e.target === layer) close();
    });
    this.signalEl = layer;
    this.overlayEl.appendChild(layer);
    this.overlayEl.style.pointerEvents = 'auto';
    Audio.sfx('static');
    this.signalRaf = window.requestAnimationFrame(tick);
  }

  private restoreNightMusic(): void {
    if (!this._state) return;
    Audio.setNight(this.state.night);
    Audio.music(this.state.night <= 2 ? 'night' : this.state.night <= 4 ? 'tension' : 'void');
  }

  private async toggleFullscreen(): Promise<void> {
    if (!fullscreenSupported()) {
      this.showFullscreenHelp();
      return;
    }
    if (isFullscreen()) {
      await exitFullscreen();
    } else {
      const ok = await enterFullscreen();
      if (!ok) this.toast(t('Plein écran', 'Fullscreen'), t('Le navigateur a refusé le plein écran.', 'The browser refused fullscreen.'), 'warning');
    }
    this.syncFullscreenButton();
  }

  private syncFullscreenButton(): void {
    if (!this.fsBtn) return;
    const on = isFullscreen();
    this.fsBtn.classList.toggle('on', on);
    const sub = this.fsBtn.querySelector('small');
    if (sub) sub.textContent = fullscreenSupported() ? (on ? t('QUITTER', 'EXIT') : t('PLEIN', 'FULL')) : t('AIDE', 'HELP');
  }

  private showFullscreenHelp(): void {
    if (this.fsHelpEl) return;
    const close = () => {
      this.fsHelpEl?.remove();
      this.fsHelpEl = null;
    };
    const box = h('div', { class: 'fs-help', role: 'dialog' }, [
      h('strong', { text: t('PLEIN ÉCRAN', 'FULLSCREEN') }),
      h('p', {
        text: t('Sur iPhone, le navigateur ne permet pas le plein écran dans la page. Touchez Partager, puis « Sur l’écran d’accueil ». Le jeu s’ouvrira sans barres. Dans une application (Instagram, Facebook…), ouvrez d’abord le jeu dans Safari ou Chrome.', 'On iPhone, the browser does not allow fullscreen inside the page. Tap Share, then “Add to Home Screen”. The game will open without bars. Inside an app (Instagram, Facebook…), first open the game in Safari or Chrome.'),
      }),
      button(t('Compris', 'Got it'), 'ghost small', close),
    ]);
    this.fsHelpEl = box;
    this.hudEl.appendChild(box);
  }

  private startPlayClock(): void {
    if (this.playTimer) window.clearInterval(this.playTimer);
    this.playTimer = window.setInterval(() => {
      if (!this._state || this.paused || this.desk || this.cinematic || this.dialogue || this.prologue) return;
      this.state.playSeconds += 10;
      this.tickAmbient();
      this.tickPresence();
      void this.save(true);
    }, 10000);
    if (this.hudTimer) window.clearInterval(this.hudTimer);
    this.hudTimer = window.setInterval(() => this.updateHud(), 1000);
  }

  /** v4.3 — ambient play is allowed only in free roam, never over a modal or card. */
  private ambientAllowed(): boolean {
    if (!this._state || !this.sessionStarted || this.menuOpen || this.paused || this.desk || this.dialogue || this.cinematic || this.prologue) {
      return false;
    }
    return !this.overlayEl.querySelector('.nightcard, .ending, #finale, .nightjournal-layer, .modal-layer');
  }

  /** v4.3 — deterministic per-night ambient events, driven by play time. */
  private tickAmbient(): void {
    const s = this._state;
    if (!s) return;
    const baseKey = `ambient_base:${s.night}`;
    if (!ambientEnabled(this.settings)) {
      // Reduced audio disables random ambient events (v4.2 promise): keep the clock rolling.
      s.flags[baseKey] = s.playSeconds;
      return;
    }
    if (!this.ambientAllowed()) return;
    const night = s.night;
    if (night < 1 || night > 6) return;
    if (typeof s.flags[baseKey] !== 'number') {
      s.flags[baseKey] = s.playSeconds;
      return;
    }
    const elapsed = s.playSeconds - (s.flags[baseKey] as number);
    const firedKey = `ambient_fired:${night}`;
    const fired = typeof s.flags[firedKey] === 'number' ? (s.flags[firedKey] as number) : 0;
    const schedule = ambientSchedule(night);
    if (fired < 0 || fired >= schedule.length) return;
    const cue = schedule[fired];
    if (elapsed < cue.atSeconds) return;
    s.flags[firedKey] = fired + 1;
    // The post-it appears only once in the whole week.
    if (cue.kind === 'postit' && s.flags.ambient_postit) return;
    this.fireAmbientCue(cue, night);
  }

  private fireAmbientCue(cue: AmbientCue, night: number): void {
    const s = this._state;
    if (!s) return;
    s.stress = clamp(s.stress + cue.stress, 0, 100);
    if (cue.kind === 'postit') s.flags.ambient_postit = true;
    const logKey = ambientLogKey(night);
    const log = parseAmbientLog(s.flags[logKey]);
    log.push(cue.label);
    s.flags[logKey] = JSON.stringify(log);
    Audio.sfx(cue.sfx);
    if (cue.kind === 'phone') {
      const ring = () => {
        if (this._state && this._state.night === night && this.sessionStarted) Audio.sfx('ringback');
      };
      window.setTimeout(ring, 850);
      window.setTimeout(ring, 1700);
    }
    this.world?.ambientCue(cue.kind);
    if (cue.kind === 'postit') this.world?.refreshRoom();
    this.showHint(cue.text, 4800);
    this.updateHud();
    void this.save(true);
  }

  // ── v4.4 — LA PRÉSENCE : ronde déterministe, signes, confrontations, conséquences ──

  private tickPresence(): void {
    const s = this._state;
    if (!s || !this.ambientAllowed()) return;
    const night = s.night;
    if (night < 1 || night > 6) return;
    const baseKey = `presence_base:${night}`;
    if (typeof s.flags[baseKey] !== 'number') {
      s.flags[baseKey] = s.playSeconds;
      return;
    }
    const elapsed = s.playSeconds - (s.flags[baseKey] as number);
    const schedule = presenceSchedule(night, presencePaceFor(s));
    const fired = presenceFired(s, night);
    if (fired < 0 || fired >= schedule.length) return;
    const step = schedule[fired];
    if (elapsed < step.atSeconds) return;
    this.firePresenceStep(night, step);
  }

  private firePresenceStep(night: number, step: PresenceStep): void {
    const s = this._state;
    if (!s) return;
    const res = applyPresenceStep(s, night, step);
    if (res.ignoredPrev !== null) this.applyIgnoredSign(night, res.ignoredPrev);
    Audio.sfx(step.omenSfx);
    this.world?.presenceCue(step.sign);
    // v4.5 — en Nouvelle partie +, la silhouette est plus discrète : indice voilé.
    const sc = signCopy(step.sign, { label: step.signLabel, text: step.signText, omen: step.omen });
    if (replayVariantOf(s)) this.showHint(t('Quelque chose a bougé dans le bâtiment. Le plan s’est modifié.', 'Something moved in the building. The plan has changed.'), 3800);
    else this.showHint(sc.omen || step.omen, 5200);
    const roomName = planRoom(step.room).name;
    this.world?.presenceAppear(roomName, this.roomId === step.room);
    // Si le joueur est dans la pièce où elle arrive (mauvais moment) ou dans
    // celle qu'elle vient de quitter (signe à lire), on résout tout de suite.
    this.resolvePresenceInRoom(this.roomId, false);
    this.updateHud();
    void this.save(true);
  }

  private applyIgnoredSign(night: number, prevIndex: number): void {
    const s = this._state;
    if (!s) return;
    const prev = presenceSchedule(night, presencePaceFor(s))[prevIndex];
    s.flags.presence_ignored = presenceIgnoredCount(s) + 1;
    const ignored = presenceIgnoredCount(s);
    s.flags.presence_emprise = presenceEmprise(s) + 1;
    const kind: PresenceConsequence = ignoredConsequence(ignored);
    const target = this.applyPresenceConsequence(kind, night);
    s.stress = clamp(s.stress + 6, 0, 100);
    const prevCopy = prev ? signCopy(prev.sign, { label: prev.signLabel, omen: prev.omen }) : null;
    let body = t('Le froid s’installe un peu plus.', 'The cold settles in a little deeper.');
    const callName = (id: string): string => CALLS[id]?.label ?? CALLS[id]?.from ?? t('ligne 04', 'line 04');
    if (kind === 'doc') body = target ? t(`Un document a disparu des archives : ${DOCS[target]?.title ?? target}.`, `A document has vanished from the archives: ${DOCS[target]?.title ?? target}.`) : t('Quelque chose s’est effacé des archives.', 'Something has been erased from the archives.');
    else if (kind === 'degrade') body = target ? t(`L’appel suivant est dégradé : ${callName(target)}.`, `The next call is degraded: ${callName(target)}.`) : t('Votre sang-froid vacille.', 'Your composure wavers.');
    else if (kind === 'clue') body = t('Un indice s’est effacé avant que vous puissiez le noter.', 'A clue was erased before you could write it down.');
    else if (kind === 'lost') body = target ? t(`Un appel est perdu : ${callName(target)} ne sonnera pas.`, `A call is lost: ${callName(target)} will not ring.`) : t('Une ligne s’est éteinte avant de sonner.', 'A line went dead before it could ring.');
    presenceLogLine(
      s,
      night,
      t(`Signe ignoré — ${prevCopy?.label ?? 'passage'} (${prev ? planRoom(prev.from).name : 'bâtiment'}) : ${body}`, `Sign ignored — ${prevCopy?.label ?? 'passage'} (${prev ? planRoom(prev.from).name : 'building'}): ${body}`),
    );
    this.toast(t('Signe ignoré', 'Sign ignored'), body, 'warning');
    this.world?.presenceCue('cold');
    Audio.sfx('breath');
    if (presenceEmprise(s) >= SILHOUETTE_WIN) {
      this.toast(t('Elle gagne du terrain', 'She is gaining ground'), t(`Emprise ${SILHOUETTE_WIN}/${SILHOUETTE_WIN} — une fin mauvaise vous attend au local technique.`, `Hold ${SILHOUETTE_WIN}/${SILHOUETTE_WIN} — a bad ending waits for you in the technical room.`), 'warning');
    }
    this.updateHud();
    void this.save(true);
  }

  private applyPresenceConsequence(kind: PresenceConsequence, night: number): string | null {
    const s = this._state;
    if (!s) return null;
    if (kind === 'doc') {
      const id = pickLostDoc(s, night);
      if (!id) return null;
      s.flags[`doc_lost:${id}`] = true;
      return id;
    }
    if (kind === 'degrade') {
      const id = pickNextCall(s, night);
      if (!id) return null;
      s.flags[`call_degraded:${id}`] = true;
      return id;
    }
    if (kind === 'clue') {
      const id = pickLostClue(s);
      if (!id) return null;
      s.flags[`clue_lost:${id}`] = true;
      return id;
    }
    if (kind === 'lost') {
      const id = pickNextCall(s, night);
      if (!id) return null;
      s.flags[`call_lost:${id}`] = true;
      return id;
    }
    return null;
  }

  private resolvePresenceInRoom(roomId: string, entry: boolean): void {
    const s = this._state;
    if (!s || !this.sessionStarted) return;
    const night = s.night;
    const cur = presenceCurrentStep(s, night);
    if (cur && cur.room === roomId) {
      this.confrontPresence(cur, entry);
      return;
    }
    const info = resolvePresenceSign(s, night, roomId);
    if (info) this.handleSignRead(info.room, info.kind, info.label, info.text, info.cue, night);
  }

  private confrontPresence(step: PresenceStep, _entry: boolean): void {
    const s = this._state;
    if (!s) return;
    const night = s.night;
    const key = `presence_confront_done:${night}:${step.index}`;
    if (s.flags[key]) return;
    s.flags[key] = true;
    const prevConf = typeof s.flags.presence_confrontations === 'number' ? (s.flags.presence_confrontations as number) : 0;
    s.flags.presence_confrontations = prevConf + 1;
    Audio.sfx('breath');
    if (s.flags.presence_comprise) {
      s.flags.presence_observed = true;
      s.stress = clamp(s.stress - 4, 0, 100);
      this.effect({
        flags: { presence_confront_ok: true, presence_observed: true },
        note: t('La silhouette m’a regardé sans me toucher. Elle vérifie que quelqu’un répond.', 'The figure looked at me without touching me. She checks that someone still answers.'),
      });
      if (!s.clues.includes('veilleuse_nom') && !s.flags['clue_lost:veilleuse_nom']) {
        this.effect({ clue: 'veilleuse_nom' });
      }
      this.toast(t('Elle vous a reconnu', 'She recognised you'), t('Vous avez lu ses signes : elle baisse les bras et se retire dans le couloir.', 'You read her signs: she lowers her arms and withdraws into the corridor.'), 'secret');
      presenceLogLine(s, night, t('Confrontation — la silhouette vous a reconnu et s’est retirée.', 'Confrontation — the figure recognised you and withdrew.'));
    } else {
      s.flags.presence_emprise = presenceEmprise(s) + 1;
      const target = this.applyPresenceConsequence('degrade', night);
      this.effect({
        stress: 10,
        note: t('Je me suis trouvé dans la même pièce que la silhouette. Le froid m’est entré dans la poitrine.', 'I found myself in the same room as the figure. The cold entered my chest.'),
      });
      this.toast(
        t('Sang-froid entamé', 'Composure shaken'),
        target
          ? t(`La silhouette vous a frôlé. L’appel suivant est dégradé : ${CALLS[target]?.label ?? CALLS[target]?.from ?? 'ligne 04'}.`, `The figure brushed past you. The next call is degraded: ${CALLS[target]?.label ?? CALLS[target]?.from ?? 'line 04'}.`)
          : t('La silhouette vous a frôlé. Vos mains tremblent.', 'The figure brushed past you. Your hands are shaking.'),
        'warning',
      );
      presenceLogLine(s, night, t(`Confrontation — la silhouette vous a frôlé (emprise ${presenceEmprise(s)}/${SILHOUETTE_WIN}).`, `Confrontation — the figure brushed past you (hold ${presenceEmprise(s)}/${SILHOUETTE_WIN}).`));
      if (silhouetteWon(s)) {
        this.toast(t('Elle gagne du terrain', 'She is gaining ground'), t(`Emprise ${SILHOUETTE_WIN}/${SILHOUETTE_WIN} — une fin mauvaise vous attend au local technique.`, `Hold ${SILHOUETTE_WIN}/${SILHOUETTE_WIN} — a bad ending waits for you in the technical room.`), 'warning');
      }
    }
    this.updateHud();
    void this.save(true);
  }

  private handleSignRead(room: string, kind: PresenceSignKind, label: string, text: string, cue: string, night: number): void {
    const s = this._state;
    if (!s) return;
    s.stress = clamp(s.stress - 2, 0, 100);
    Audio.sfx(cue);
    this.world?.presenceCue(kind);
    const sc = signCopy(kind, { label, text });
    const sLabel = sc.label || label;
    const sText = sc.text || text;
    this.world?.presenceAppear(planRoom(room).name, false);
    const short = sText.length > 94 ? `${sText.slice(0, 94).trimEnd()}…` : sText;
    this.toast(t(`Signe lu — ${sLabel}`, `Sign read — ${sLabel}`), short, 'clue');
    this.showHint(`${sLabel} — ${sText}`, 6800);
    if (!s.flags.presence_comprise && presenceReadNight(s, night) >= SUPPORT_READS) {
      s.flags.presence_comprise = true;
      s.flags.presence_support = true;
      s.flags.access_couloir_veilleuse = true;
      s.relations.ines = clamp(s.relations.ines + 1, -5, 5);
      if (!s.rooms.includes('couloir')) s.rooms.push('couloir');
      this.toast(
        t('Inès vous soutient', 'Inès supports you'),
        t('Elle a vu que vous lisiez les signes : +1 Inès. La trace froide du couloir vous est ouverte.', 'She saw you reading the signs: +1 Inès. The cold trail in the corridor is open to you.'),
        'secret',
      );
      presenceLogLine(s, night, t('Grâce aux signes lus, Inès vous soutient et la trace froide du couloir est accessible.', 'Thanks to the signs you read, Inès supports you and the cold trail in the corridor is accessible.'));
      this.world?.refreshRoom();
    }
    if (!s.clues.includes('ronde_silhouette') && !s.flags['clue_lost:ronde_silhouette'] && presenceReadTotal(s) >= CLUE_READS) {
      this.effect({ clue: 'ronde_silhouette' });
    }
    if (hiddenEndingUnlocked(s) && !s.flags.presence_hidden_ready) {
      s.flags.presence_hidden_ready = true;
      this.toast(t('La ronde vous appartient', 'The rounds are yours'), t('Vous avez compris la silhouette sans la fuir. Une fin cachée vous attend au local technique.', 'You understood the figure without running from her. A hidden ending waits for you in the technical room.'), 'secret');
    }
    this.updateHud();
    void this.save(true);
  }

  // ── v5.2 — contre-la-montre ─────────────────────────────────────────────

  private initTimingSession(s: GameState): void {
    const nightBase = typeof s.flags.timer_night_ms === 'number' ? (s.flags.timer_night_ms as number) : 0;
    const runBase = typeof s.flags.timer_run_ms === 'number' ? (s.flags.timer_run_ms as number) : 0;
    this.timerNightMs = Math.max(0, nightBase);
    this.timerRunMs = Math.max(0, runBase);
    this.timerLastTick = Date.now();
    this.timerPersistAt = Date.now();
    this.timing = loadTiming();
  }

  /** Avance le chronomètre et le temps total joué ; appelé à chaque battement du HUD. */
  private tickTiming(): void {
    const s = this._state;
    if (!s || !this.sessionStarted || this.menuOpen || this.paused || this.overlayEl.querySelector('#finale, .ending')) {
      this.timerLastTick = Date.now();
      return;
    }
    const now = Date.now();
    let dt = now - this.timerLastTick;
    this.timerLastTick = now;
    if (!Number.isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(dt, 5000);
    if (dt <= 0) return;
    if (this.settings.timeTrial) {
      this.timerNightMs += dt;
      this.timerRunMs += dt;
      s.flags.timer_night_ms = Math.round(this.timerNightMs);
      s.flags.timer_run_ms = Math.round(this.timerRunMs);
    }
    // Statistique de temps total joué : toujours suivie, même chrono masqué.
    this.timing = addPlayTime(this.timing, dt, now);
    if (now - this.timerPersistAt > 4000) {
      this.timerPersistAt = now;
      saveTiming(this.timing);
    }
  }

  private flushTiming(): void {
    this.tickTiming();
    saveTiming(this.timing);
  }

  /** v5.2 — fin d'une nuit 1 à 6 : record personnel par nuit + suite des six nuits. */
  onNightFinished(night: number): void {
    const s = this._state;
    if (!s || !this.sessionStarted || night < 1 || night > 6) return;
    this.tickTiming();
    // v5.3 — nuit bouclée retenue dans le profil (mode Anomalies en rejeu) et succès Inès.
    s.flags[`night_cleared_${night}`] = true;
    if (s.character === 'ines') s.flags[`ines_night_done_${night}`] = true;
    if (this.career) {
      markNightCompleted(this.career, night);
      saveCareer(this.career);
    }
    const ms = this.timerNightMs;
    if (this.settings.timeTrial && ms > 0 && !s.flags[`timer_recorded_${night}`]) {
      const res = recordNightTiming(this.timing, night, ms);
      this.timing = res.stats;
      saveTiming(this.timing);
      s.flags[`timer_recorded_${night}`] = Math.round(ms);
      s.flags.time_trial_done = true;
      if (this.timing.badgeSix) s.flags.time_badge = true;
      if (res.best) this.toast(t('Record personnel', 'Personal best'), t(`Nuit ${night} — ${formatChrono(ms)}`, `Night ${night} — ${formatChrono(ms)}`), 'info');
    }
    this.timerNightMs = 0;
    s.flags.timer_night_ms = 0;
    this.timerLastTick = Date.now();
    this.checkAchievements();
  }

  /** v5.2 — fin de partie : enregistre la nuit 6, la partie complète ou la nuit 7. */
  private finalizeTimingForEnding(): void {
    const s = this._state;
    if (!s) return;
    this.tickTiming();
    if (this.career) {
      markNightCompleted(this.career, s.night);
      saveCareer(this.career);
    }
    const night = s.night;
    if (this.settings.timeTrial) {
      if (!s.flags[`timer_recorded_${night}`] && this.timerNightMs > 0) {
        const ms = this.timerNightMs;
        const res = recordNightTiming(this.timing, night, ms);
        this.timing = res.stats;
        saveTiming(this.timing);
        s.flags[`timer_recorded_${night}`] = Math.round(ms);
        s.flags.time_trial_done = true;
        if (this.timing.badgeSix) s.flags.time_badge = true;
        if (night <= 6 && !s.flags.timer_fullrun_recorded && this.timerRunMs > 0) {
          const run = recordFullRunTiming(this.timing, this.timerRunMs);
          this.timing = run.stats;
          saveTiming(this.timing);
          s.flags.timer_fullrun_recorded = true;
          s.flags.time_full_run = true;
          if (run.best) this.toast(t('Meilleure partie', 'Best run'), t(`${formatChrono(this.timerRunMs)} — six nuits`, `${formatChrono(this.timerRunMs)} — six nights`), 'info');
        }
      } else if (night <= 6 && !s.flags.timer_fullrun_recorded && this.timerRunMs > 0) {
        // Nuit 6 déjà enregistrée (retour au dernier choix) : la partie complète reste comptée une fois.
        const run = recordFullRunTiming(this.timing, this.timerRunMs);
        this.timing = run.stats;
        saveTiming(this.timing);
        s.flags.timer_fullrun_recorded = true;
        s.flags.time_full_run = true;
      }
    }
  }

  /** v5.2 — instantané lisible du chronomètre (HUD, menu, tests navigateur). */
  timingDebug(): { nightMs: number; runMs: number; totalPlayMs: number; badgeSix: boolean; bestByNight: Record<string, number>; bestFullRun: number | null } {
    return {
      nightMs: Math.round(this.timerNightMs),
      runMs: Math.round(this.timerRunMs),
      totalPlayMs: this.timing.totalPlayMs,
      badgeSix: this.timing.badgeSix,
      bestByNight: { ...this.timing.bestByNight },
      bestFullRun: this.timing.bestFullRun,
    };
  }

  prepareNightData(night: number): Promise<void> {
    return ensureGameData(night);
  }

  private async ensureWorld(): Promise<void> {
    if (!this._state) return;
    const existing = this.world as WorldView | null;
    if (existing) {
      existing.updateState(this.state);
      return;
    }
    // v5.2 — le moteur 3D (scène, pièces, personnages, shaders) est chargé à la première entrée en jeu.
    const [{ WorldView }] = await Promise.all([import('../world/view'), ensureCoreData()]);
    if (!this._state) return;
    const raced = this.world as WorldView | null;
    if (raced) {
      raced.updateState(this.state);
      return;
    }
    this.world = new WorldView(this.worldEl, {
      onAction: (action) => this.handleAction(action),
      onMessage: (text) => this.showHint(text, 4200),
      onRoom: (id) => this.handleRoom(id),
      onNear: () => {
        /* the 3D crosshair prompt already shows the focus label */
      },
      onScare: (kind) => this.horror.worldScare(kind),
      onAutoQuality: (quality) => this.onAutoQuality(quality),
    });
    this.world.start(this.state, this.roomId);
    this.worldEl.style.pointerEvents = 'auto';
  }

  private handleRoom(id: string): void {
    this.roomId = id;
    this.state.flags.__room = id;
    this.state.flags[`visit:${id}`] = true;
    Audio.ambience_(ROOMS[id]?.ambience ?? 'night');
    this.refreshObjectiveMarker();
    this.showRoomCard(ROOMS[id]?.name ?? id, ROOMS[id]?.subtitle ?? '');
    this.resolvePresenceInRoom(id, true);
    this.updateHud();
    this.runner.checkGoal();
    void this.save(true);
  }

  private handleAction(action: string): void {
    if (!this._state) return;
    if (this.desk || this.cinematic || this.paused) return;
    Audio.sfx('click');
    const [kind, ...rest] = action.split(':');
    const arg = rest.join(':');
    switch (kind) {
      case 'desk':
        this.openDesk((arg as DeskTab) || this.objectiveTab());
        return;
      case 'talk': {
        const convo = getConvoFor(arg, this.state);
        if (!convo) {
          this.showHint(this.talkFallback(arg), 3200);
          return;
        }
        this.openConvo(convo);
        return;
      }
      case 'doc': {
        this.openDocModal(arg);
        return;
      }
      case 'inspect': {
        if (arg === 'miroir' && this.state.night >= 5) {
          this.openCinematic('n5_mirror', () => {
            this.showWorld();
            this.openConvo('mirror_n5');
          });
          return;
        }
        const ins = getInspect(arg, this.state);
        this.inspectModal(ins.title, ins.text, ins.effect, { id: arg, def: ins });
        return;
      }
      case 'tech': {
        if (arg === 'trunk') {
          if (this.state.night >= 6 || this.state.flags.finale_ready) this.openFinale();
          else {
            const ins = getInspect('trunk', this.state);
            this.inspectModal(ins.title, ins.text, ins.effect, { id: 'trunk', def: ins });
          }
        }
        return;
      }
      default:
        this.showHint(t('Rien à faire ici.', 'Nothing to do here.'), 2200);
    }
  }

  private talkFallback(who: string): string {
    if (who === 'kessler') return t('Le bureau est vide. Le superviseur a laissé un mot : « de retour à 04:00 ».', 'The office is empty. The supervisor left a note: “back at 04:00”.');
    if (who === 'ines') return t('Inès est occupée sur une ligne. Elle lève la main sans se retourner.', 'Inès is busy on a line. She raises a hand without turning around.');
    if (who === 'sonia') return t('Sonia vous regarde passer. Elle ne dit rien.', 'Sonia watches you pass. She says nothing.');
    if (who === 'ilya') return t('Ilya ne réagit pas. Il respire. C’est déjà beaucoup.', 'Ilya does not react. He is breathing. That is already a lot.');
    return t('Personne ne vous répond.', 'Nobody answers you.');
  }

  private inspectModal(
    title: string,
    text: string,
    effect?: Effect,
    extras?: { id: string; def: InspectDef },
  ): void {
    const swipe = { id: -1, x: 0, y: 0 };
    const id = extras?.id;
    const def = extras?.def;
    const s = this._state;
    const alreadySeen = !!(id && s && s.seen.includes(id));
    // v4.3 — examined objects feed the night journal; v4.2 saves get the array normalized.
    if (id && s && !s.seen.includes(id)) s.seen.push(id);
    const views: InspectView[] = def
      ? [{ label: t('Face visible', 'Visible face'), text, effect }, ...(def.rotation ?? [])]
      : [{ label: '', text, effect }];
    const root = h('div', { class: 'modal-layer' });
    const body = h('div', {});
    const titleEl = h('h3', { text: title });
    const subEl = h('div', {
      class: 'sub',
      text:
        alreadySeen && (def?.rotation?.length ?? 0) > 0
          ? t('OBSERVATION — DÉJÀ EXAMINÉ, TOURNEZ L’OBJET (BOUTON OU GLISSER)', 'OBSERVATION — ALREADY EXAMINED, ROTATE THE OBJECT (BUTTON OR SWIPE)')
          : (def?.rotation?.length ?? 0) > 0
            ? t('OBSERVATION — TOURNEZ L’OBJET (BOUTON OU GLISSER)', 'OBSERVATION — ROTATE THE OBJECT (BUTTON OR SWIPE)')
            : t('OBSERVATION — POSTE 04', 'OBSERVATION — DESK 04'),
    });
    let viewIndex = 0;
    const rotBtn: HTMLButtonElement | null =
      def && def.rotation && def.rotation.length > 0
        ? button(t('Tourner l’objet', 'Rotate the object'), 'ghost small', () => applyView((viewIndex + 1) % views.length))
        : null;
    const takeBtn: HTMLButtonElement | null = def?.take && id ? button(tr(def.take.label), 'ghost small', () => takeObject()) : null;
    const foot: HTMLElement[] = [];
    if (rotBtn) foot.push(rotBtn);
    if (takeBtn) foot.push(takeBtn);
    foot.push(
      button(t('Fermer', 'Close'), 'ghost', () => {
        root.remove();
        this.refreshOverlayPointer();
        this.flushGoalCheck();
      }),
    );
    const applyView = (idx: number): void => {
      viewIndex = idx;
      const v = views[idx] ?? views[0];
      body.innerHTML = richText(tr(v.text));
      body.dataset.view = String(idx);
      const vLabel = tr(v.label);
      titleEl.textContent = idx === 0 ? title : `${title} — ${vLabel}`;
      if (rotBtn) rotBtn.textContent = '';
      if (rotBtn) rotBtn.appendChild(h('span', { text: `${views.length > 1 ? t('Tourner', 'Rotate') : ''} — ${tr(views[(idx + 1) % views.length].label)}` }));
      if (idx > 0 && id && s) {
        const key = `view_seen:${id}:${idx}`;
        if (!s.flags[key]) {
          s.flags[key] = true;
          if (v.effect) this.effect(v.effect);
        }
      }
      if (takeBtn && s && id && def?.take) {
        const taken = !!s.flags[`taken:${id}`];
        takeBtn.disabled = taken;
        takeBtn.textContent = '';
        takeBtn.appendChild(h('span', { text: taken ? t('Emporté — dans le carnet', 'Taken — in the notebook') : tr(def.take.label) }));
      }
    };
    const takeObject = (): void => {
      if (!id || !def?.take || !this._state) return;
      if (this._state.flags[`taken:${id}`]) return;
      this._state.flags[`taken:${id}`] = true;
      if (!this._state.seen.includes(id)) this._state.seen.push(id);
      this.toast(t('Objet emporté', 'Object taken'), tr(def.take.label), 'info');
      if (def.take.effect) this.effect(def.take.effect);
      Audio.sfx('pickup');
      root.remove();
      this.refreshOverlayPointer();
      this.world?.refreshRoom();
      this.flushGoalCheck();
    };
    body.classList.add('inspect-body');
    if (rotBtn) {
      // v4.6 — horizontal swipe rotates the object on touch; vertical scroll stays free.
      body.addEventListener('pointerdown', (e) => {
        if ((e.target as HTMLElement).closest('button, a, input, select, textarea')) return;
        swipe.id = e.pointerId;
        swipe.x = e.clientX;
        swipe.y = e.clientY;
      });
      body.addEventListener('pointerup', (e) => {
        if (swipe.id !== e.pointerId) return;
        swipe.id = -1;
        const dx = e.clientX - swipe.x;
        const dy = e.clientY - swipe.y;
        if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
        applyView((viewIndex + (dx < 0 ? 1 : views.length - 1)) % views.length);
        Audio.sfx('click');
      });
      body.addEventListener('pointercancel', () => {
        swipe.id = -1;
      });
    }
    const modal = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title, 'data-views': String(views.length) }, [
      h('div', { class: 'modal__head' }, [h('div', {}, [titleEl, subEl])]),
      h('div', { class: 'modal__body inspect-body' }, [body]),
      h('div', { class: 'modal__foot' }, foot),
    ]);
    root.appendChild(modal);
    const close = (): void => {
      root.remove();
      this.refreshOverlayPointer();
      this.flushGoalCheck();
    };
    root.addEventListener('click', (e) => {
      if (e.target === root) close();
    });
    this.overlayEl.appendChild(root);
    this.overlayEl.style.pointerEvents = 'auto';
    window.setTimeout(() => (root.querySelector('button') as HTMLButtonElement | null)?.focus(), 40);
    Audio.sfx('open');
    this.helpTip('inspect');
    applyView(0);
    if (effect) this.effect(effect);
    if (id) void this.save(true);
  }

  private openDocModal(id: string): void {
    const doc = DOCS[id];
    if (!doc) {
      this.showHint(t('Document introuvable dans le système.', 'Document not found in the system.'), 2400);
      return;
    }
    if (this.state.flags[`doc_lost:${id}`]) {
      this.showHint(t('Ce document a disparu des archives. La silhouette est passée par là.', 'This document has vanished from the archives. The figure came through here.'), 3000);
      return;
    }
    if (doc.requires && !this.state.flags[doc.requires]) {
      this.showHint(t('Accès refusé. Ce document est verrouillé.', 'Access denied. This document is locked.'), 2600);
      return;
    }
    announceLive(t(`Document ouvert : ${doc.title}.`, `Document opened: ${doc.title}.`));
    const body = h('div', { class: 'docview' });
    const art = docArtUrl(id);
    body.innerHTML =
      (art ? `<img class="doc-art" src="${art}" alt="${t('Illustration', 'Illustration')} — ${doc.title.replace(/"/g, '&quot;')}" loading="lazy">` : '') +
      `<h2>${doc.title}</h2><div class="dmeta">${doc.date ?? ''} • ${doc.folder.toUpperCase()}</div>` +
      richText(doc.body);
    const root = h('div', { class: 'modal-layer' });
    const modal = h('div', { class: 'modal', style: 'width:min(760px,100%)', role: 'dialog', 'aria-modal': 'true', 'aria-label': t(`Document — ${doc.title}`, `Document — ${doc.title}`) }, [
      h('div', { class: 'modal__head' }, [h('div', {}, [h('h3', { text: t('Document', 'Document') }), h('div', { class: 'sub', text: doc.title })])]),
      h('div', { class: 'modal__body' }, [body]),
      h('div', { class: 'modal__foot' }, [
        button(t('Fermer', 'Close'), 'ghost', () => {
          root.remove();
          this.refreshOverlayPointer();
          this.flushGoalCheck();
        }),
      ]),
    ]);
    root.appendChild(modal);
    root.addEventListener('click', (e) => {
      if (e.target === root) {
        root.remove();
        this.refreshOverlayPointer();
        this.flushGoalCheck();
      }
    });
    this.overlayEl.appendChild(root);
    this.overlayEl.style.pointerEvents = 'auto';
    window.setTimeout(() => (root.querySelector('button') as HTMLButtonElement | null)?.focus(), 40);
    this.readDoc(id);
    Audio.sfx('paper');
    this.helpTip('doc');
  }

  private objectiveTab(): DeskTab {
    const goal = this.state?.goal;
    if (!goal) return 'appels';
    if (goal.type === 'recording') return 'archives';
    if (goal.type === 'line') return 'lignes';
    if (goal.type === 'doc') return 'ordinateur';
    return 'appels';
  }

  private refreshObjectiveMarker(): void {
    if (!this.world || !this._state) return;
    const goal = this.state.goal;
    if (!goal) {
      this.world.setRoomObjective(this.state, null);
      return;
    }
    const target = this.goalTarget(goal);
    if (target) this.world.setRoomObjective(this.state, target.spot ?? target.room ?? null);
    else this.world.setRoomObjective(this.state, null);
  }

  private goalTarget(goal: Goal): { room?: string; spot?: string } | null {
    if (goal.type === 'visit') return { room: goal.value };
    if (goal.type === 'convo') {
      for (const [id, room] of Object.entries(ROOMS)) {
        const npc = room.npcs.find((n) => n.action === `talk:${goal.value}`);
        if (npc) return { room: id, spot: npc.action };
      }
    }
    if (goal.type === 'doc') {
      for (const [id, room] of Object.entries(ROOMS)) {
        const hs = room.hotspots.find((x) => x.action === `doc:${goal.value}`);
        if (hs) return { room: id, spot: hs.action };
      }
    }
    if (goal.type === 'flag') {
      for (const [id, room] of Object.entries(ROOMS)) {
        const hs = room.hotspots.find((x) => x.action === goal.value);
        if (hs) return { room: id, spot: hs.action };
      }
    }
    return null;
  }

  // ───────────────────────── v5.3 — Anomalies ─────────────────────────

  /** Prépare le planning d'anomalies (vide si la nuit est jouée pour la première fois). */
  private anomalySchedule(): AnomalyDef[] {
    const s = this._state;
    if (!s || s.night < 1 || s.night > 7) return [];
    const beats = Math.max(1, this.runner.beats().length);
    const list = nightAnomalies(s, s.night, beats);
    this.anomalyScheduleCache = list;
    return list;
  }

  onAnomaliesPrepared(schedule: AnomalyDef[]): void {
    this.anomalyScheduleCache = schedule;
    const s = this._state;
    if (!s || !schedule.length) return;
    const key = `${s.night}:${String(s.flags[`anomaly_seed:${s.night}`] ?? '')}:${String(s.flags.run_id ?? '')}`;
    if (this.anomalyNoticeShown === key) return;
    this.anomalyNoticeShown = key;
    window.setTimeout(() => {
      if (this._state === s) this.toast(t('Mode Anomalies', 'Anomaly mode'), t(`Trois anomalies se cachent dans cette nuit ${s.night} déjà terminée. Repérez-les et cliquez pour gagner un indice.`, `Three anomalies hide in this completed night ${s.night}. Spot them and click to earn a clue.`), 'info');
    }, 1400);
  }

  /** Appelé par le Runner à chaque battement : synchronise le repère discret. */
  onBeat(): void {
    this.syncAnomaly();
    this.updateAnomalyHud();
  }

  private updateAnomalyHud(): void {
    if (!this.anomalyHudEl) return;
    const s = this._state;
    const mode = !!s && !!s.flags[anomalyModeKey(s.night)] && this.sessionStarted && !this.menuOpen;
    this.anomalyHudEl.classList.toggle('hidden', !mode);
    if (!s || !mode) return;
    const nightFound = anomalyCountForNight(s, s.night);
    const total = anomaliesFound(s).length;
    this.anomalyHudEl.textContent = t(`ANOMALIES ${nightFound}/3`, `ANOMALIES ${nightFound}/3`);
    this.anomalyHudEl.setAttribute('title', t(`Mode Anomalies — ${nightFound} repérée(s) cette nuit, ${total} au total dans ce profil. Journal dans Dossier › Anomalies.`, `Anomaly mode — ${nightFound} spotted this night, ${total} in total on this profile. Log in Dossier › Anomalies.`));
    this.anomalyHudEl.setAttribute('aria-label', t(`Anomalies de la nuit : ${nightFound} sur 3, ${total} au total`, `Anomalies tonight: ${nightFound} of 3, ${total} in total`));
  }

  private clearAnomalyMarker(): void {
    this.currentAnomaly = null;
    this.anomalyLayerEl.innerHTML = '';
  }

  private syncAnomaly(): void {
    const s = this._state;
    if (!s || !this.sessionStarted || this.menuOpen || this.paused) {
      this.clearAnomalyMarker();
      return;
    }
    const schedule = this.anomalySchedule();
    if (!schedule.length) {
      this.clearAnomalyMarker();
      return;
    }
    const def = anomalyForBeat(schedule, s, s.beat);
    if (!def) {
      this.clearAnomalyMarker();
      return;
    }
    if (this.currentAnomaly?.id === def.id && this.anomalyLayerEl.querySelector('.anomaly-spot')) return;
    this.currentAnomaly = def;
    const en = getLocale() === 'en';
    const glyph: Record<AnomalyDef['kind'], string> = { objet: '◈', appel: '☎', piece: '⌂', texte: '✎' };
    const spot = h('button', {
      class: `anomaly-spot anomaly-spot--${def.kind}`,
      type: 'button',
      'data-anomaly-id': def.id,
      'data-anomaly-kind': def.kind,
      'data-anomaly-beat': String(def.beatIndex),
      style: `left:${def.x}%;top:${def.y}%`,
      'aria-label': `${en ? 'Anomaly detected' : 'Anomalie repérée'} : ${en ? def.titleEn : def.title}. ${en ? def.promptEn : def.prompt} ${en ? 'Click to note it.' : 'Cliquer pour la noter.'}`,
      title: `${en ? def.promptEn : def.prompt} — ${en ? 'click to note it' : 'cliquer pour la noter'}`,
    }, [
      h('span', { class: 'anomaly-spot__ring', 'aria-hidden': 'true' }),
      h('span', { class: 'anomaly-spot__glyph', 'aria-hidden': 'true', text: glyph[def.kind] }),
      h('span', { class: 'anomaly-spot__pulse', 'aria-hidden': 'true' }),
    ]);
    spot.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.spotAnomaly(def.id);
    });
    this.anomalyLayerEl.innerHTML = '';
    this.anomalyLayerEl.appendChild(spot);
  }

  /** Repère une anomalie : +1 indice, compteur et journal du profil. */
  spotAnomaly(id: string): boolean {
    const s = this._state;
    if (!s) return false;
    const schedule = this.anomalyScheduleCache.length ? this.anomalyScheduleCache : this.anomalySchedule();
    const def = schedule.find((a) => a.id === id);
    const found = spotAnomalyState(s, def);
    if (!found) return false;
    recordAnomalyJournal(found);
    const en = getLocale() === 'en';
    this.clearAnomalyMarker();
    this.toast(
      en ? 'Anomaly spotted' : 'Anomalie repérée',
      `${en ? found.titleEn : found.title} — ${en ? 'extra clue added' : 'indice supplémentaire ajouté'} : ${en ? found.clueTitleEn : found.clueTitle}.`,
      'info',
    );
    announceLive(`${en ? 'Anomaly spotted' : 'Anomalie repérée'}. ${en ? 'Extra clue added to the notebook.' : 'Indice supplémentaire ajouté au carnet.'}`);
    Audio.sfx('paper');
    this.save(true);
    this.updateHud();
    this.checkAchievements();
    return true;
  }

  /** Déverrouille le carnet d'Inès ou note l'observation de la nuit. */
  recordCurrentInesNote(): boolean {
    const s = this._state;
    if (!isInes(s) || !s) return false;
    const def = pendingInesNote(s);
    if (!def) return false;
    const added = addInesNote(s, def.id);
    if (!added) return false;
    const en = getLocale() === 'en';
    this.toast(
      en ? 'Inès’s notebook' : 'Carnet d’Inès',
      `${en ? def.titleEn : def.title} — ${en ? def.observationEn : def.observation}`,
      'info',
    );
    announceLive(`${en ? 'Notebook note' : 'Note de carnet'} : ${en ? def.titleEn : def.title}`);
    Audio.sfx('paper');
    this.save(true);
    this.updateHud();
    this.checkAchievements();
    return true;
  }

  /** Auto-annotation au premier choix de la nuit quand on joue Inès. */
  noteInesFromChoice(): void {
    this.recordCurrentInesNote();
  }

  /** v5.7 — appels sortants en pleine nuit (module et logique chargés à la demande). */
  private async openOutgoingPanel(): Promise<void> {
    const s = this._state;
    if (!s) return;
    const { openOutgoingInGame } = await import('./outgoing-game');
    if (this._state !== s) return;
    await openOutgoingInGame({
      overlayEl: this.overlayEl,
      state: s,
      completedNights: completedNightsForProfile(),
      profileClueIds: () => {
        try {
          const parsed = JSON.parse(profileGet('tlc.codex.v1') || '{}') as { clues?: unknown };
          return Array.isArray(parsed.clues) ? parsed.clues.filter((x): x is string => typeof x === 'string') : [];
        } catch {
          return [];
        }
      },
      onApplied: () => {
        void this.save(true);
        this.updateHud();
        this.checkAchievements();
      },
      onToast: (title, body, kind) => this.toast(title, body, kind),
      onAnnounce: (text) => announceLive(text),
      refreshPointer: () => this.refreshOverlayPointer(),
    });
  }

  openInesNotebook(): void {
    const s = this._state;
    if (!s) return;
    this.overlayEl.querySelector('.ines-notebook-layer')?.remove();
    const en = getLocale() === 'en';
    const pending = pendingInesNote(s);
    const renderBody = (): HTMLElement => {
      const list = h('div', { class: 'ines-notebook__list' });
      for (const note of INES_ORDER) {
        const has = (s.inesNotes ?? []).includes(note.id);
        list.appendChild(
          h('div', { class: `ines-note${has ? ' has' : ''}`, 'data-ines-note': note.id, 'data-has': has ? '1' : '0' }, [
            h('div', { class: 'ines-note__head' }, [
              h('b', { text: en ? note.titleEn : note.title }),
              h('span', { class: `tag${has ? ' amber' : ''}`, text: has ? (en ? 'NOTED' : 'NOTÉE') : `${en ? 'NIGHT' : 'NUIT'} ${note.night}` }),
            ]),
            h('p', { class: 'ines-note__prompt small dim', text: en ? note.promptEn : note.prompt }),
            has ? h('p', { class: 'ines-note__obs', text: en ? note.observationEn : note.observation }) : null,
          ]),
        );
      }
      return list;
    };
    const layer = h('div', { class: 'modal-layer ines-notebook-layer' });
    const body = h('div', { class: 'modal__body ines-notebook__body' }, [renderBody()]);
    const noteBtn = pending
      ? button(en ? 'Note this observation now' : 'Noter cette observation maintenant', 'primary small ines-note-btn', () => {
          if (this.recordCurrentInesNote()) {
            layer.remove();
            this.refreshOverlayPointer();
          }
        })
      : h('span', { class: 'small dim', text: en ? 'All six observations are noted.' : 'Les six observations sont notées.' });
    const close = (): void => {
      layer.remove();
      this.refreshOverlayPointer();
    };
    const modal = h('div', { class: 'modal ines-notebook-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': en ? 'Inès’s notebook' : 'Carnet d’Inès' }, [
      h('div', { class: 'modal__head' }, [
        h('div', {}, [
          h('h3', { text: en ? 'Inès’s notebook' : 'Carnet d’Inès' }),
          h('div', { class: 'sub', text: en ? 'Her notes change the available choices and reveal two short alternative endings.' : 'Ses annotations modifient les choix disponibles et révèlent deux fins alternatives courtes.' }),
        ]),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': en ? 'Close notebook' : 'Fermer le carnet', text: '✕' }),
      ]),
      body,
      h('div', { class: 'modal__foot' }, [noteBtn, button(en ? 'Close' : 'Fermer', 'ghost', close)]),
    ]);
    modal.querySelector('.icon-btn')?.addEventListener('click', close);
    layer.appendChild(modal);
    layer.addEventListener('click', (e) => {
      if (e.target === layer) close();
    });
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        document.removeEventListener('keydown', onKey);
      }
    };
    document.addEventListener('keydown', onKey);
    this.overlayEl.appendChild(layer);
    this.overlayEl.style.pointerEvents = 'auto';
    window.setTimeout(() => (modal.querySelector('.ines-note-btn, button') as HTMLElement | null)?.focus({ preventScroll: true }), 40);
    Audio.sfx('paper');
  }

  /** DEV / tests : saute au battement de la prochaine anomalie non trouvée. */
  debugGoToAnomaly(index = 0): { id: string; beatIndex: number } | null {
    const s = this._state;
    if (!s) return null;
    let schedule = this.anomalySchedule();
    if (!schedule.length) return null;
    const remaining = schedule.filter((a) => !anomaliesFound(s).includes(a.id));
    const def = remaining[index] ?? remaining[0];
    if (!def) return null;
    s.beat = def.beatIndex;
    s.flags[`card:${s.night}`] = true;
    this.syncAnomaly();
    this.updateHud();
    return { id: def.id, beatIndex: def.beatIndex };
  }

  /** DEV / tests : état lisible du mode Anomalies pour la nuit en cours. */
  debugAnomalies(): { night: number; mode: boolean; seed: string; schedule: AnomalyDef[]; found: string[]; journal: number } | null {
    const s = this._state;
    if (!s) return null;
    return {
      night: s.night,
      mode: !!s.flags[anomalyModeKey(s.night)],
      seed: String(s.flags[`anomaly_seed:${s.night}`] ?? ''),
      schedule: this.anomalySchedule(),
      found: anomaliesFound(s),
      journal: loadAnomalyJournal().length,
    };
  }

  private updateHud(): void {
    if (!this._state || !this.hudEl) return;
    this.tickTiming();
    const goal = this.state.goal;
    if (this.goalEl) {
      if (goal) {
        this.goalEl.innerHTML = '';
        this.goalEl.append(
          h('div', { class: 't', text: t('OBJECTIF', 'OBJECTIVE') }),
          h('div', { class: 'h', text: goal.hint }),
          h('div', { class: 'w', text: goal.where }),
        );
        this.goalEl.classList.remove('hidden');
      } else this.goalEl.classList.add('hidden');
    }
    if (this.locEl) {
      const room = ROOMS[this.roomId];
      const night = NIGHTS[this.state.night - 1];
      const total = night?.beats.length ?? 1;
      const pct = Math.min(100, Math.round((this.state.beat / total) * 100));
      this.locEl.innerHTML = '';
      this.locEl.append(
        h('div', { class: 'name', text: room?.name ?? t('Centre', 'Centre') }),
        h('div', { class: 'floor', text: room?.subtitle ?? '' }),
        h('div', { class: 'night-progress', title: t(`Progression de la nuit : ${pct} %`, `Night progress: ${pct}%`) }, [h('i', { style: `width:${pct}%` })]),
      );
    }
    if (this.timerEl) {
      const show = this.settings.timeTrial && this.sessionStarted;
      this.timerEl.classList.toggle('hidden', !show);
      if (show) this.timerEl.textContent = t(`⏱ N${this.state.night} ${formatChrono(this.timerNightMs)} · PARTIE ${formatChrono(this.timerRunMs)}`, `⏱ N${this.state.night} ${formatChrono(this.timerNightMs)} · RUN ${formatChrono(this.timerRunMs)}`);
    }
    const fear = fearForState(this.state);
    if (this.statsEl) {
      this.statsEl.innerHTML = '';
      const stress = Math.round(this.state.stress);
      const en = getLocale() === 'en';
      const stressEn: Record<string, string> = { STABLE: 'STABLE', TENDU: 'TENSE', FRAGILE: 'FRAGILE', 'DÉCROCHÉ': 'OFF HOOK' };
      const fearEn: Record<string, string> = { calme: 'CALM', tendu: 'TENSE', panique: 'PANIC' };
      const label = en ? (stressEn[stressLabel(stress)] ?? stressLabel(stress)) : stressLabel(stress);
      const fearLabel = en ? (fearEn[fear.tier] ?? fear.label) : fear.label;
      const chips = [
        h('span', { class: 'chip' }, [h('span', { class: 'dot live' }), h('b', { text: clockString(this.state.clock) })]),
        h('span', {
          class: `chip fear fear-${fear.visual}`,
          title: en ? `Fear — tier ${fearLabel} (typing ×${fear.typingSpeed})` : `Peur — palier ${fear.tier} (frappe ×${fear.typingSpeed})`,
        }, [
          h('span', { text: t('PEUR', 'FEAR') }),
          h('b', { text: fearLabel }),
        ]),
        h('span', { class: 'chip opt', title: en ? `Tension ${stress}/100 — ${label}` : `Tension ${stress}/100 — ${label}` }, [
          h('span', { text: 'TENSION' }),
          h('span', { class: `meter${stress > 65 ? ' hot' : ''}` }, Array.from({ length: 5 }, (_, i) => h('i', { class: stress > i * 20 ? 'on' : '' }))),
          h('b', { class: 'stress-num', text: String(stress) }),
        ]),
        h('span', { class: 'chip opt' }, [h('span', { text: t('NUIT', 'NIGHT') }), h('b', { text: String(this.state.night).padStart(2, '0') })]),
      ];
      const replay = replayVariantOf(this.state);
      if (replay) {
        chips.push(
          h('span', { class: 'chip echo', title: t(`Nouvelle partie + — ${replay.title}`, `New game + — ${tr(replay.title)}`) }, [
            h('span', { text: t('ÉCHO', 'ECHO') }),
            h('b', { text: ENDINGS[replay.ending]?.title ?? replay.ending }),
          ]),
        );
      }
      this.statsEl.append(...chips);
    }
    this.fxEl.classList.toggle('stress-high', this.state.stress > 65);
    this.fxEl.classList.toggle('fear-tendu', fear.tier === 'tendu');
    this.fxEl.classList.toggle('fear-panique', fear.tier === 'panique');
    document.body.dataset.fear = fear.tier;
    Audio.setFear(fear.tensionFloor);
    Audio.setTension(this.state.stress / 100);
    this.renderPresencePlan();
    if (this.inesBtnEl) this.inesBtnEl.classList.toggle('hidden', !(isInes(this.state) && this.sessionStarted));
    this.updateAnomalyHud();
    this.syncAnomaly();
    this.checkAchievements();
  }

  /** v4.6 — tactile, readable presence plan sheet opened from the HUD or the mini-map. */
  private openPresencePanel(): void {
    const s = this._state;
    if (!s) return;
    const existing = this.overlayEl.querySelector('.presence-layer');
    if (existing) {
      existing.remove();
      this.refreshOverlayPointer();
      return;
    }
    const plan = presencePlan(s, s.night, this.roomId);
    const variant = replayVariantOf(s);
    const hideSilhouette = !!variant?.presenceDiscreet && this.roomId !== plan.silhouette;
    const glyph: Record<string, string> = { trace: 'T', cold: 'F', light: 'L', sound: 'S' };
    const signLabel: Record<string, string> = { trace: t('Traces mouillées', 'Wet footprints'), cold: t('Froid de cave', 'Cellar cold'), light: t('Lumière éteinte', 'Light gone out'), sound: t('Pas qui s’éloignent', 'Footsteps moving away') };
    const close = (): void => {
      layer.remove();
      document.removeEventListener('keydown', key);
      this.refreshOverlayPointer();
    };
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    };
    const map = h('div', { class: 'presence-sheet__map' });
    const rows = h('div', { class: 'presence-sheet__rooms' });
    for (const [id, pos] of Object.entries(ROOM_PLAN)) {
      const visited = plan.visited.includes(id) || id === 'salle' || id === 'couloir' || id === 'accueil';
      const here = plan.you === id;
      const sign = plan.signs.find((sg) => sg.room === id);
      const sil = plan.silhouette === id && visited && !hideSilhouette;
      const posLabel = planRoom(id);
      map.appendChild(
        h('span', {
          class: `plan-node plan-node--lg${visited ? '' : ' unvisited'}${here ? ' here' : ''}`,
          style: `left:${pos.x}%;top:${pos.y}%`,
          'aria-label': visited ? posLabel.name : t('Pièce inconnue', 'Unknown room'),
        }, [h('i', { text: visited ? posLabel.short : '?' })]),
      );
      if (sign && visited) {
        map.appendChild(
          h('span', {
            class: `plan-sign sign-${sign.kind}${sign.read ? ' read' : ''}`,
            style: `left:${pos.x}%;top:${pos.y}%`,
            'aria-label': `${signLabel[sign.kind] ?? sign.kind}${sign.read ? t(' (lu)', ' (read)') : t(' (non lu)', ' (unread)')}`,
          }, [h('i', { text: glyph[sign.kind] ?? '•' })]),
        );
      }
      if (sil) {
        map.appendChild(
          h('span', { class: 'plan-sil', style: `left:${pos.x}%;top:${pos.y}%`, 'data-sil-room': id, 'aria-label': t('La silhouette est ici', 'The figure is here') }, [h('i')]),
        );
      }
      const badges: HTMLElement[] = [];
      if (here) badges.push(h('b', { class: 'ps-badge ps-badge--you', text: t('VOUS', 'YOU') }));
      if (sil) badges.push(h('b', { class: 'ps-badge ps-badge--sil', text: t('ELLE EST ICI', 'SHE IS HERE') }));
      if (sign && visited) {
        badges.push(
          h('b', {
            class: `ps-badge ps-badge--sign sign-${sign.kind}`,
            text: `${glyph[sign.kind] ?? '•'} · ${signLabel[sign.kind] ?? sign.kind}${sign.read ? t(' (lu)', ' (read)') : t(' (non lu)', ' (unread)')}`,
          }),
        );
      }
      rows.appendChild(
        h('div', { class: `presence-sheet__room${here ? ' here' : ''}${visited ? '' : ' unvisited'}` }, [
          h('div', { class: 'ps-room__name', text: visited ? posLabel.name : t('Pièce inconnue', 'Unknown room') }),
          h('div', { class: 'ps-room__badges' }, badges.length ? badges : [h('span', { class: 'ps-room__calm', text: visited ? t('RAS', 'CLEAR') : t('À découvrir', 'Undiscovered') })]),
        ]),
      );
    }
    const legendItem = (cls: string, text: string, label: string): HTMLElement =>
      h('span', { class: 'ps-key' }, [h('i', { class: `ps-key__g ${cls}`, text }), h('span', { text: label })]);
    const emprise = Math.min(SILHOUETTE_WIN, plan.emprise);
    const sheet = h('div', { class: 'presence-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Plan de présence', 'Presence map'), 'data-presence-sheet': '1' }, [
      h('div', { class: 'presence-sheet__head' }, [
        h('div', {}, [
          h('div', { class: 'presence-sheet__kicker', text: `${t('PLAN DE PRÉSENCE', 'PRESENCE MAP')} — ${t('NUIT', 'NIGHT')} ${String(s.night).padStart(2, '0')}` }),
          h('h3', { text: t('Où en est la silhouette ?', 'Where is the figure now?') }),
          h('div', {
            class: 'sub',
            text: t(`Vous êtes dans ${ROOMS[this.roomId]?.name ?? this.roomId} · Emprise ${emprise}/${SILHOUETTE_WIN}${plan.emprise >= SILHOUETTE_WIN ? ' — critique' : ''}`, `You are in ${ROOMS[this.roomId]?.name ?? this.roomId} · Hold ${emprise}/${SILHOUETTE_WIN}${plan.emprise >= SILHOUETTE_WIN ? ' — critical' : ''}`),
          }),
        ]),
        h('button', { class: 'presence-sheet__x', type: 'button', 'aria-label': t('Fermer le plan', 'Close the map'), text: '✕' }),
      ]),
      h('div', { class: 'presence-sheet__body' }, [
        map,
        h('div', { class: 'presence-sheet__side' }, [
          h('div', { class: 'presence-sheet__rooms-title', text: t('PIÈCES', 'ROOMS') }),
          rows,
          h('div', { class: 'presence-sheet__legend-title', text: t('LÉGENDE', 'LEGEND') }),
          h('div', { class: 'presence-sheet__legend' }, [
            legendItem('sign-trace', 'T', t('Traces mouillées', 'Wet footprints')),
            legendItem('sign-cold', 'F', t('Froid de cave', 'Cellar cold')),
            legendItem('sign-light', 'L', t('Lumière éteinte', 'Light gone out')),
            legendItem('sign-sound', 'S', t('Pas qui s’éloignent', 'Footsteps moving away')),
            h('span', { class: 'ps-key ps-key--sil' }, [h('i', { class: 'ps-key__sil' }), h('span', { text: t('Silhouette', 'Figure') })]),
          ]),
          hideSilhouette
            ? h('p', { class: 'presence-sheet__note', text: t('Écho discret : la silhouette n’apparaît que dans votre pièce.', 'Discreet echo: the figure only appears in your room.') })
            : null,
          h('p', { class: 'presence-sheet__note', text: t('Lisez un signe en l’examinant dans la pièce. Un signe ignoré augmente l’emprise.', 'Read a sign by examining it in the room. An ignored sign raises the hold.') }),
        ]),
      ]),
      h('div', { class: 'presence-sheet__foot' }, [
        h('span', { class: 'presence-sheet__hint', text: t('Le plan se met à jour à chaque pas.', 'The map updates with every step.') }),
        button(t('Fermer le plan', 'Close the map'), 'primary', close),
      ]),
    ]);
    const layer = h('div', { class: 'presence-layer modal-layer', role: 'presentation' }, [sheet]);
    sheet.querySelector('.presence-sheet__x')?.addEventListener('click', close);
    layer.addEventListener('click', (e) => {
      if (e.target === layer) close();
    });
    document.addEventListener('keydown', key);
    this.overlayEl.appendChild(layer);
    this.overlayEl.style.pointerEvents = 'auto';
    Audio.sfx('open');
  }

  /** v4.4 — mini-plan du bâtiment : pièces, joueur, silhouette et signes lisibles. */
  private renderPresencePlan(): void {
    const el = this.presenceEl;
    const s = this._state;
    if (!el || !s) return;
    const plan = presencePlan(s, s.night, this.roomId);
    const variant = replayVariantOf(s);
    const hideSilhouette = !!variant?.presenceDiscreet && this.roomId !== plan.silhouette;
    el.dataset.discreet = variant?.presenceDiscreet ? '1' : '0';
    el.innerHTML = '';
    el.append(
      h('div', { class: 'presence-plan__head' }, [
        h('span', { text: t('PLAN · PRÉSENCE', 'MAP · PRESENCE') }),
        h('b', { class: plan.emprise >= SILHOUETTE_WIN ? 'max' : '', text: t(`EMPRISE ${Math.min(SILHOUETTE_WIN, plan.emprise)}/${SILHOUETTE_WIN}`, `HOLD ${Math.min(SILHOUETTE_WIN, plan.emprise)}/${SILHOUETTE_WIN}`) }),
      ]),
    );
    const map = h('div', { class: 'presence-plan__map' });
    const glyph: Record<string, string> = { trace: 'T', cold: 'F', light: 'L', sound: 'S' };
    const signLabel: Record<string, string> = { trace: t('Traces mouillées', 'Wet footprints'), cold: t('Froid de cave', 'Cellar cold'), light: t('Lumière éteinte', 'Light gone out'), sound: t('Pas qui s’éloignent', 'Footsteps moving away') };
    for (const [id, pos] of Object.entries(ROOM_PLAN)) {
      const visited = plan.visited.includes(id) || id === 'salle' || id === 'couloir' || id === 'accueil';
      const posLabel = planRoom(id);
      map.appendChild(
        h('span', {
          class: `plan-node${visited ? '' : ' unvisited'}${plan.you === id ? ' here' : ''}`,
          style: `left:${pos.x}%;top:${pos.y}%`,
          title: visited ? posLabel.name : t('Pièce inconnue', 'Unknown room'),
        }, [h('i', { text: visited ? posLabel.short : '?' })]),
      );
      const sign = plan.signs.find((sg) => sg.room === id);
      if (sign && visited) {
        map.appendChild(
          h('span', {
            class: `plan-sign sign-${sign.kind}${sign.read ? ' read' : ''}`,
            style: `left:${pos.x}%;top:${pos.y}%`,
            title: `${signLabel[sign.kind] ?? sign.kind}${sign.read ? t(' (lu)', ' (read)') : t(' (non lu)', ' (unread)')}`,
          }, [h('i', { text: glyph[sign.kind] ?? '•' })]),
        );
      }
      if (plan.silhouette === id && visited && !hideSilhouette) {
        map.appendChild(
          h('span', {
            class: 'plan-sil',
            style: `left:${pos.x}%;top:${pos.y}%`,
            'data-sil-room': id,
            title: t('La silhouette est ici', 'The figure is here'),
          }, [h('i')]),
        );
      }
    }
    el.append(map);
  }

  private buildHud(): void {
    this.goalEl = h('div', { class: 'goal hidden' });
    this.locEl = h('div', { class: 'hud__loc' });
    this.statsEl = h('div', { class: 'hud__stats' });
    this.timerEl = h('div', { class: 'hud__timer mono hidden', 'data-timer': '1', 'aria-label': t('Chronomètre de la nuit et de la partie', 'Night and run stopwatch') });
    this.hintEl = h('div', { class: 'hint-toast hide', role: 'status', 'aria-live': 'polite' });
    this.saveIndEl = h('div', { class: 'save-ind', role: 'status', 'aria-live': 'polite', text: t('SAUVEGARDÉ', 'SAVED') });
    this.anomalyHudEl = h('div', { class: 'anomaly-hud mono hidden', 'data-anomaly-hud': '1', 'aria-live': 'polite' });
    const top = h('div', { class: 'hud__top' }, [this.locEl, this.timerEl, this.anomalyHudEl, this.statsEl]);
    const mkButton = (title: string, sub: string, onClick: () => void): HTMLElement => {
      const b = h('button', { class: 'hud-btn', type: 'button', 'aria-label': `${title} — ${sub}` }, [h('span', { text: title }), h('small', { text: sub })]);
      b.addEventListener('click', onClick);
      return b;
    };
    this.inesBtnEl = mkButton(t('CARNET', 'NOTEBOOK'), t('INÈS', 'INÈS'), () => this.openInesNotebook());
    this.inesBtnEl.classList.add('hidden', 'hud-btn--ines');
    this.inesBtnEl.setAttribute('data-ines-notebook', '1');
    const buttons = h('div', { class: 'hud__buttons' }, [
      mkButton(t('POSTE', 'DESK'), t('TRAVAILLER', 'WORK'), () => this.openDesk(this.objectiveTab())),
      this.inesBtnEl,
      (() => {
        const b = mkButton(t('APPELS', 'CALLS'), t('SORTANTS', 'OUTGOING'), () => void this.openOutgoingPanel());
        b.setAttribute('data-outgoing-hud', '1');
        return b;
      })(),
      mkButton(t('CARNET', 'NOTEBOOK'), t('INDICES', 'CLUES'), () => this.openDesk('carnet')),
      mkButton(t('PLAN', 'MAP'), t('PRÉSENCE', 'PRESENCE'), () => this.openPresencePanel()),
      mkButton(t('PAUSE', 'PAUSE'), t('ÉCHAP', 'ESC'), () => this.togglePause()),
    ]);
    if (isTouch() && !isStandalone()) {
      this.fsBtn = mkButton(t('ÉCRAN', 'SCREEN'), t('PLEIN', 'FULL'), () => void this.toggleFullscreen());
      buttons.appendChild(this.fsBtn);
      this.syncFullscreenButton();
    }
    this.presenceEl = h('div', {
      class: 'presence-plan',
      role: 'button',
      tabindex: '0',
      'aria-label': t('Ouvrir le plan de présence', 'Open the presence map'),
      title: t('Ouvrir le plan de présence', 'Open the presence map'),
    });
    this.presenceEl.addEventListener('click', () => this.openPresencePanel());
    this.presenceEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.openPresencePanel();
      }
    });
    this.hudEl.innerHTML = '';
    this.hudEl.append(top, this.presenceEl, h('div', { class: 'hud__bottom' }, [this.goalEl, buttons]), this.hintEl, this.saveIndEl);
    this.hudEl.addEventListener('pointerdown', (e) => e.stopPropagation());
    // Portrait phones: a one-time hint. It must not cover the game or block touch.
    let rotateSeen = false;
    try {
      rotateSeen = !!localStorage.getItem('tlc.rotateHint');
    } catch {
      /* ignore */
    }
    if (!rotateSeen && window.matchMedia('(pointer: coarse)').matches && window.innerHeight > window.innerWidth) {
      const hint = h('div', { class: 'orientation' }, [
        h('strong', { text: t('Écran étroit', 'Narrow screen') }),
        h('span', { text: t('Le jeu reste jouable. Pour une vue plus large, tournez l’appareil en paysage.', 'The game stays playable. For a wider view, turn the device to landscape.') }),
      ]);
      const ok = button(t('Compris', 'Got it'), 'ghost', () => {
        try {
          localStorage.setItem('tlc.rotateHint', '1');
        } catch {
          /* ignore */
        }
        hint.remove();
      });
      hint.appendChild(ok);
      this.hudEl.appendChild(hint);
    }
  }

  private setHudVisible(visible: boolean): void {
    this.hudEl.classList.toggle('hidden', !visible);
  }

  private showHud(visible: boolean): void {
    this.setHudVisible(visible);
  }

  private showHint(text: string, ms = 2400): void {
    if (!this.hintEl) return;
    this.hintEl.textContent = text;
    this.hintEl.classList.remove('hide');
    this.hint = text;
    window.setTimeout(() => {
      if (this.hint === text) this.hintEl?.classList.add('hide');
    }, ms);
  }

  private showSoftHint(label: string | null): void {
    if (!this.hintEl) return;
    if (!label) {
      this.hintEl.classList.add('hide');
      return;
    }
    this.hintEl.textContent = isTouch() ? t(`${label} — toucher`, `${label} — touch`) : `${label} — E`;
    this.hintEl.classList.remove('hide');
  }

  /** v4.2 — first-use tips, one per profile, only in new-player mode. */
  private helpTip(id: string): void {
    if (!this._state || !this.sessionStarted || this.menuOpen) return;
    if (!shouldShowHelp(this.state.flags, id, this.settings.newPlayer)) return;
    const entry = CONTEXT_HELP[id];
    if (!entry) return;
    this.state.flags[helpKey(id)] = true;
    void this.save(true);
    this.overlayEl.querySelector('.help-tip')?.remove();
    Audio.sfx('open');
    const el = h('div', { class: 'help-tip', role: 'status', 'aria-live': 'polite' }, [
      h('div', { class: 'help-tip__k', text: `${t('AIDE DU POSTE', 'DESK HELP')} — ${tr(entry.title).toUpperCase()}` }),
      h('p', { class: 'help-tip__t', text: tr(entry.text) }),
      h('div', { class: 'help-tip__a' }, [
        id === 'operator' ? button(t('Guide complet', 'Full guide'), 'small', () => { el.remove(); this.showOperatorGuide(); }) : null,
        button(t('Compris', 'Got it'), 'small ghost', () => el.remove()),
      ]),
    ]);
    this.overlayEl.appendChild(el);
    window.setTimeout(() => el.remove(), 15000);
  }

  private maybeNewPlayerHelp(): void {
    if (!this.settings.newPlayer || !this._state || this.state.night !== 1) return;
    window.setTimeout(() => {
      if (!this._state || !this.sessionStarted || this.menuOpen || this.desk || this.prologue || this.cinematic) return;
      this.helpTip('operator');
    }, 2200);
  }

  /** In-universe briefing on what a 911 night operator actually does. */
  showOperatorGuide(): void {
    const existing = this.overlayEl.querySelector('.guide-layer');
    if (existing) {
      existing.remove();
      this.refreshOverlayPointer();
      return;
    }
    if (this._state && this.sessionStarted) {
      this.state.flags[helpKey('guide')] = true;
      void this.save(true);
    }
    const close = () => {
      root.remove();
      this.refreshOverlayPointer();
    };
    const root = h('div', { class: 'modal-layer guide-layer' }, [
      h('div', { class: 'modal guide', role: 'dialog', 'aria-modal': 'true', 'aria-label': OPERATOR_GUIDE.title }, [
        h('div', { class: 'modal__head' }, [
          h('div', {}, [h('h3', { text: OPERATOR_GUIDE.title }), h('div', { class: 'sub', text: OPERATOR_GUIDE.subtitle })]),
        ]),
        h('div', { class: 'modal__body guide__body' }, [
          h('p', { class: 'guide__intro', text: OPERATOR_GUIDE.intro }),
          h('div', { class: 'guide__steps' }, OPERATOR_GUIDE.steps.map((s) =>
            h('div', { class: 'guide__step' }, [h('b', { text: s.k }), h('p', { text: s.t })]),
          )),
          h('div', { class: 'guide__tips' }, OPERATOR_GUIDE.tips.map((t) => h('p', { text: t }))),
        ]),
        h('div', { class: 'modal__foot' }, [button('Retour', 'primary', close)]),
      ]),
    ]);
    root.addEventListener('click', (e) => {
      if (e.target === root) close();
    });
    applyI18n(root);
    this.overlayEl.appendChild(root);
    this.overlayEl.style.pointerEvents = 'auto';
    Audio.sfx('paper');
  }

  private showBoot(): void {
    // v6.2 — retour en arrière rapide : le boot déjà vu ne se rejoue pas.
    if (document.documentElement.classList.contains('from-bfcache')) {
      Audio.init(this.settings);
      this.audioReady = true;
      Audio.applySettings(this.settings);
      Audio.setNight(1);
      Audio.music('menu');
      Audio.ambience_('lobby');
      Audio.setRain(true);
      return;
    }
    const bar = h('i');
    const pct = h('b', { text: '00' });
    const status = h('div', { class: 'boot__status', text: t('INITIALISATION DU CENTRAL', 'INITIALISING THE SWITCHBOARD') });
    const stepNames = [t('LIGNE 0', 'LINE 0'), t('ARCHIVES', 'ARCHIVES'), t('SYNTHÈSE AUDIO', 'AUDIO SYNTHESIS'), t('POSTE 04', 'DESK 04')];
    const stepEls = stepNames.map((name) => h('span', { class: 'boot__step', text: name }));
    const steps = h('div', { class: 'boot__steps' }, stepEls);
    const el = h('div', { class: 'boot', role: 'dialog', 'aria-label': t('Démarrage de THE LAST CALL', 'Starting THE LAST CALL') }, [
      h('div', { class: 'boot__grid', 'aria-hidden': 'true' }),
      h('div', { class: 'boot__inner' }, [
        h('div', { class: 'boot__brand', text: t('SUTURE TÉLÉCOMS — UNITÉ DE NUIT', 'SUTURE TELECOM — NIGHT UNIT') }),
        h('div', { class: 'boot__logo' }, [h('span', { text: 'THE LAST' }), h('span', { text: 'CALL' })]),
        h('div', { class: 'boot__tag', text: t('CENTRE 911 DE BELLGRAVE • POSTE 04 • NUIT', 'BELLGRAVE 911 CENTRE • DESK 04 • NIGHT') }),
        h('div', { class: 'boot__line' }, [h('div', { class: 'boot__bar' }, [bar]), pct]),
        steps,
        status,
        h('div', { class: 'boot__meta' }, [
          h('span', { text: t('v6.2 — LE CONFORT ET LE SON', 'v6.2 — COMFORT AND SOUND') }),
          h('span', { text: t('AUDIO WEB SYNTHÉTISÉ', 'SYNTHESISED WEB AUDIO') }),
          h('span', { text: t('SAUVEGARDE LOCALE', 'LOCAL SAVE') }),
        ]),
        h('div', { class: 'boot__hint', text: t('Touchez ou appuyez sur une touche pour initialiser la ligne 0', 'Touch or press a key to initialise line 0') }),
      ]),
    ]);
    this.bootEl = el;
    this.root.appendChild(el);
    let p = 0;
    const timer = window.setInterval(() => {
      p = Math.min(100, p + 9 + Math.random() * 10);
      bar.style.width = `${p}%`;
      pct.textContent = String(Math.round(p)).padStart(2, '0');
      const active = p < 30 ? 0 : p < 60 ? 1 : p < 85 ? 2 : p < 100 ? 3 : 4;
      stepEls.forEach((s, i) => {
        s.classList.toggle('on', i === active);
        s.classList.toggle('done', i < active);
      });
      status.textContent =
        p >= 100
          ? t('LIGNE 0 PRÊTE', 'LINE 0 READY')
          : p < 30
            ? t('INITIALISATION DU CENTRAL', 'INITIALISING THE SWITCHBOARD')
            : p < 60
              ? t('CHARGEMENT DES ARCHIVES', 'LOADING THE ARCHIVES')
              : p < 85
                ? t('CALIBRAGE DE LA SYNTHÈSE AUDIO', 'CALIBRATING AUDIO SYNTHESIS')
                : t('OUVERTURE DE LA LIGNE 0', 'OPENING LINE 0');
      if (p >= 100) {
        window.clearInterval(timer);
        el.classList.add('ready');
      }
    }, 60);
    const start = () => {
      if (el.classList.contains('out')) return;
      window.clearInterval(timer);
      Audio.init(this.settings);
      this.audioReady = true;
      Audio.applySettings(this.settings);
      Audio.setNight(1);
      Audio.music('menu');
      Audio.ambience_('lobby');
      Audio.setRain(true);
      el.classList.add('out');
      window.setTimeout(() => {
        el.remove();
        this.bootEl = null;
        // v5.0 — le focus clavier arrive sur le premier bouton du menu après l'écran de démarrage.
        this.uiEl.querySelector<HTMLElement>('.menu__actions .btn')?.focus({ preventScroll: true });
      }, 700);
      window.removeEventListener('pointerdown', start);
      window.removeEventListener('keydown', start);
    };
    window.addEventListener('pointerdown', start);
    window.addEventListener('keydown', start);
    window.setTimeout(() => el.classList.add('ready'), 3200);
  }

  private flashSave(): void {
    if (!this.saveIndEl) return;
    this.saveIndEl.classList.add('on');
    window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.saveIndEl?.classList.remove('on'), 1600);
  }

  private showRoomCard(name: string, subtitle: string): void {
    if (!this.hudEl) return;
    this.roomCardEl?.remove();
    const art = roomArtFile(this.roomId, moodFromStress(this._state?.stress ?? 20));
    const el = h('div', {
      class: `room-card${art ? ' room-card--art' : ''}`,
      'aria-hidden': 'true',
      style: art ? `background-image:url("${new URL(art, document.baseURI).href}")` : '',
    }, [
      h('div', { class: 'room-card__k', text: t('LOCALISATION', 'LOCATION') }),
      h('div', { class: 'room-card__n', text: name }),
      h('div', { class: 'room-card__s', text: subtitle }),
    ]);
    this.roomCardEl = el;
    this.hudEl.appendChild(el);
    window.clearTimeout(this.roomCardTimer);
    this.roomCardTimer = window.setTimeout(() => {
      el.classList.add('out');
      window.setTimeout(() => el.remove(), 600);
    }, 2400);
  }

  private bindGlobal(): void {
    const unlock = () => {
      Audio.init(this.settings);
      this.audioReady = true;
      Audio.applySettings(this.settings);
      if (this.menuOpen) {
        Audio.setNight(1);
        Audio.music('menu');
        Audio.ambience_('lobby');
        Audio.setRain(true);
      } else if (this._state) {
        Audio.setNight(this.state.night);
        Audio.music(this.state.night <= 2 ? 'night' : this.state.night <= 4 ? 'tension' : 'void');
        Audio.ambience_(this.state.night >= 4 ? 'deep' : 'night');
      }
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    const syncFs = () => this.syncFullscreenButton();
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      if (this.postlude) return;
      if (this.menuOpen) return;
      if (this.desk) {
        this.closeDesk();
        return;
      }
      if (this.dialogue) {
        this.dialogue.destroy();
        this.dialogue = null;
        this.restoreNightMusic();
        this.refreshOverlayPointer();
        if (!this.desk) this.world?.setVisible(true);
        this.setHudVisible(true);
        return;
      }
      if (this.cinematic) return;
      this.togglePause();
    });
    window.addEventListener('resize', () => this.updateHud());
    const flush = () => {
      if (!this._state || !this.sessionStarted) return;
      // v4.6 — synchronous local mirror first, then best-effort IndexedDB.
      SaveSystem.freeze(this._state);
      saveTiming(this.timing);
    };
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) flush();
    });
    // Chrome Android freezes tabs without always firing pagehide first.
    document.addEventListener('freeze', flush);
    // A light heartbeat bounds loss to a few seconds even on a crash or battery cut.
    this.saveHeartbeat = window.setInterval(() => {
      if (this._state && this.sessionStarted && !this._state.flags.__endingLocked) SaveSystem.saveLocal(this._state);
    }, 8000);
    void this.saveHeartbeat;
  }

  private togglePause(): void {
    if (this.pauseEl) {
      this.pauseEl.remove();
      this.pauseEl = null;
      this.paused = false;
      this.world?.setVisible(true);
      return;
    }
    if (!this._state || this.cinematic) return;
    this.paused = true;
    this.world?.setVisible(false);
    const el = h('div', { class: 'ending pause' });
    const inner = h('div', { class: 'ending__inner' }, [
      h('div', { class: 'ending__eyebrow', text: t('PAUSE', 'PAUSED') }),
      h('h1', { class: 'ending__title', text: t('Le centre 911 attend.', 'The 911 centre is waiting.') }),
      h('div', { class: 'ending__sub', text: `${NIGHT_TITLES[this.state.night]} — ${clockString(this.state.clock)}` }),
      h('div', { class: 'ending__text' }, [
        h('p', { text: t('Vous pouvez reprendre à tout moment. La progression est sauvegardée automatiquement à chaque scène.', 'You can resume at any time. Progress is saved automatically at every scene.') }),
      ]),
      h('div', { class: 'choices', style: 'max-width:440px' }, [
        this.pauseChoice(t('Continuer la partie', 'Continue'), () => this.togglePause()),
        this.pauseChoice(t('Sauvegarder maintenant', 'Save now'), () => void this.save(false)),
        this.pauseChoice(t('Paramètres rapides', 'Quick settings'), () => this.openQuickSettings(inner)),
        this.pauseChoice(t('Quitter vers le menu', 'Quit to menu'), () => {
          void this.save(false).then(() => this.leaveToMenu());
        }),
      ]),
    ]);
    el.appendChild(inner);
    this.overlayEl.appendChild(el);
    this.overlayEl.style.pointerEvents = 'auto';
    this.pauseEl = el;
    Audio.sfx('close');
  }

  private pauseChoice(label: string, onClick: () => void): HTMLElement {
    const b = h('button', { class: 'choice', type: 'button' }, [h('span', { class: 'txt', text: label }), h('span', { class: 'go', text: '→' })]);
    b.addEventListener('click', () => {
      Audio.sfx('click');
      onClick();
    });
    return b;
  }

  private openQuickSettings(parent: HTMLElement): void {
    const panel = h('div', { class: 'modal' });
    const body = h('div', { class: 'modal__body' });
    const sliders: { key: 'master' | 'music' | 'sfx' | 'ambience' | 'voice'; label: string }[] = [
      { key: 'master', label: t('Général', 'Master') },
      { key: 'music', label: t('Musique', 'Music') },
      { key: 'sfx', label: t('Effets', 'Effects') },
      { key: 'ambience', label: t('Ambiance', 'Ambience') },
      { key: 'voice', label: t('Voix', 'Voices') },
    ];
    for (const s of sliders) {
      const input = h('input', { class: 'range', type: 'range', min: '0', max: '100', value: String(Math.round(this.settings[s.key] * 100)) }) as HTMLInputElement;
      input.addEventListener('input', () => {
        this.settings[s.key] = Number(input.value) / 100;
        saveSettings(this.settings);
        this.applySettings(this.settings);
        Audio.applySettings(this.settings);
      });
      body.appendChild(h('label', { class: 'field' }, [h('span', { text: s.label }), input]));
    }
    const quickToggle = (label: string, key: 'muted' | 'reducedAudio') => {
      const cb = h('input', { type: 'checkbox' }) as HTMLInputElement;
      cb.checked = !!this.settings[key];
      cb.addEventListener('change', () => {
        this.settings[key] = cb.checked;
        saveSettings(this.settings);
        this.applySettings(this.settings);
        Audio.applySettings(this.settings);
      });
      body.appendChild(h('label', { class: 'check' }, [cb, h('span', { text: label })]));
    };
    quickToggle(t('Couper tout le son', 'Mute all sound'), 'muted');
    quickToggle(t('Audio réduit (mobile)', 'Reduced audio (mobile)'), 'reducedAudio');
    const crt = h('input', { type: 'checkbox' }) as HTMLInputElement;
    crt.checked = this.settings.crt;
    crt.addEventListener('change', () => {
      this.settings.crt = crt.checked;
      saveSettings(this.settings);
      this.applySettings(this.settings);
    });
    body.appendChild(h('label', { class: 'check' }, [crt, h('span', { text: t('Effets d’écran', 'Screen effects') })]));
    panel.append(
      h('div', { class: 'modal__head' }, [h('div', {}, [h('h3', { text: t('Paramètres rapides', 'Quick settings') }), h('div', { class: 'sub', text: t('Les réglages complets sont dans le menu principal.', 'Full settings are in the main menu.') })])]),
      body,
      h('div', { class: 'modal__foot' }, [button(t('Fermer', 'Close'), 'ghost', () => panel.remove())]),
    );
    parent.appendChild(panel);
  }

  private leaveToMenu(): void {
    this.flushTiming();
    this.sessionStarted = false;
    this._state = null;
    this.desk?.destroy();
    this.desk = null;
    this.dialogue?.destroy();
    this.dialogue = null;
    this.cinematic?.destroy();
    this.cinematic = null;
    this.interlude?.destroy();
    this.interlude = null;
    this.world?.destroy();
    this.world = null;
    this.pauseEl?.remove();
    this.pauseEl = null;
    this.overlayEl.innerHTML = '';
    this.worldEl.innerHTML = '';
    this.worldEl.classList.add('hidden');
    this.setHudVisible(false);
    this.overlayEl.style.pointerEvents = 'none';
    if (this.playTimer) window.clearInterval(this.playTimer);
    if (this.hudTimer) window.clearInterval(this.hudTimer);
    this.horror.stop();
    this.prologue?.destroy();
    this.prologue = null;
    this.signalEl?.remove();
    this.signalEl = null;
    window.cancelAnimationFrame(this.signalRaf);
    Audio.stopAll();
    this.menuOpen = true;
    this.paused = false;
    this.uiEl.style.pointerEvents = 'auto';
    this.menus?.stopMenuAmbience();
    this.backToMenu();
    Audio.music('menu');
    Audio.ambience_('lobby');
  }

  private closeDeskSilently(): void {
    if (!this.desk) return;
    this.desk.destroy();
    this.desk = null;
    this.overlayEl.style.pointerEvents = this.cinematic || this.dialogue ? 'auto' : 'none';
  }

  private closeModalLayers(): void {
    for (const el of [...this.overlayEl.querySelectorAll('.modal-layer')]) el.remove();
    this.refreshOverlayPointer();
  }

  private overlayBusy(): boolean {
    return (
      !!this.desk ||
      !!this.dialogue ||
      !!this.cinematic ||
      !!this.interlude ||
      !!this.overlayEl.querySelector('.modal-layer')
    );
  }

  private flushGoalCheck(): void {
    if (!this.pendingGoalCheck) return;
    this.pendingGoalCheck = false;
    window.setTimeout(() => {
      if (this.overlayBusy()) {
        this.pendingGoalCheck = true;
        return;
      }
      this.runner.checkGoal();
    }, 250);
  }

  private refreshOverlayPointer(): void {
    const any =
      !!this.desk || !!this.dialogue || !!this.cinematic || !!this.interlude || !!this.overlayEl.querySelector('.modal-layer');
    this.overlayEl.style.pointerEvents = any ? 'auto' : 'none';
  }

  private closeAllOverlays(): void {
    this.closeDeskSilently();
    this.dialogue?.destroy();
    this.dialogue = null;
    this.cinematic?.destroy();
    this.cinematic = null;
    this.pauseEl?.remove();
    this.pauseEl = null;
    this.interlude?.destroy();
    this.interlude = null;
    this.overlayEl.innerHTML = '';
  }

  private applySettings(settings: Settings): void {
    setLocale(settings.locale);
    // v5.0 — classes calculées par settingsDomState (testées une à une).
    const dom = settingsDomState(settings);
    document.documentElement.classList.remove('text-l', 'text-xl');
    for (const c of dom.html) document.documentElement.classList.add(c);
    document.body.classList.remove(
      'captions-l',
      'captions-xl',
      'text-s',
      'text-l',
      'text-xl',
      'reduce-motion',
      'reduce-effects',
      'reduce-flashing',
      'high-contrast',
      'dyslexia-font',
      'untimed-mode',
      'sound-subtitles',
      'captions-l',
      'captions-xl',
      'gore-off',
      'reduced-audio',
      'audio-muted',
      'low-quality',
      'auto-quality',
    );
    for (const c of dom.body) document.body.classList.add(c);
    this.fxEl.classList.toggle('off', !settings.crt || settings.reduceEffects);
    if (!settings.soundSubtitles) {
      this.captionsEl.classList.remove('show');
      this.captionsEl.textContent = '';
    }
    if (this._state) {
      this._state.flags.quality = settings.quality;
      // The 3D scene reads quality from state flags: refresh its resolution now.
      this.world?.updateState(this.state);
    }
    Audio.applySettings(settings);
  }

  private readEndings(): string[] {
    try {
      const raw = profileGet('tlc.endings');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  }

  private readAchievements(): string[] {
    try {
      const raw = profileGet('tlc.achievements');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  }


  private checkAchievements(): void {
    if (!this._state) return;
    for (const achievement of ACHIEVEMENTS) {
      if (this.achievements.includes(achievement.id)) continue;
      if (!achievement.check(this.state, this.endings)) continue;
      this.achievements.push(achievement.id);
      try {
        profileSet('tlc.achievements', JSON.stringify(this.achievements));
      } catch {
        /* ignore */
      }
      const aTitle = getLocale() === 'en' ? (achievement.titleEn ?? translateText(achievement.title)) : achievement.title;
      this.toast(t('Succès débloqué', 'Achievement unlocked'), aTitle, 'secret');
      Audio.sfx('chime');
    }
  }

  /** v5.4 — débloque un succès depuis le menu (tableau, appels manqués) avec toast. */
  private unlockAchievement(id: string): void {
    if (this.achievements.includes(id)) return;
    const achievement = ACHIEVEMENTS.find((a) => a.id === id);
    if (!achievement) return;
    this.achievements = [...this.achievements, id];
    try {
      profileSet('tlc.achievements', JSON.stringify(this.achievements));
    } catch {
      /* ignore */
    }
    const aTitle = getLocale() === 'en' ? (achievement.titleEn ?? translateText(achievement.title)) : achievement.title;
    this.toast(t('Succès débloqué', 'Achievement unlocked'), aTitle, 'secret');
    Audio.sfx('chime');
  }

  /** v5.4 — un appel manqué écouté depuis le Dossier ajoute son indice à la sauvegarde active. */
  private handleMissedPlayed(clueId: string | undefined): void {
    this.achievements = this.readAchievements();
    if (!this._state || !clueId) return;
    this.syncMissedClues();
    this.toast(t('Indice ajouté', 'Clue added'), CLUES[clueId]?.title ?? clueId, 'secret');
    void this.save(true);
  }

  /** v5.4 — les indices des appels manqués du profil sont utilisables dans la partie. */
  private syncMissedClues(): void {
    if (!this._state) return;
    let changed = false;
    for (const id of missedCluesForProfile()) {
      if (!this._state.clues.includes(id)) {
        this._state.clues.push(id);
        changed = true;
      }
    }
    if (changed) void this.save(true);
  }

  private endingStats(): { time: string } {
    const sec = this.state.playSeconds;
    const m = Math.floor(sec / 60);
    return { time: `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` };
  }

  private finishEnding(id: string): void {
    const effects: Record<string, Effect> = {
      disconnect: { flags: { ending_quit: true } },
      wrongline: { flags: { ending_report: true } },
      lastmessage: { flags: { ending_free_ilya: true } },
      relay: { flags: { ending_relay: true } },
      firstword: { flags: { ending_truth: true, secret_ending: true } },
      taken: { flags: { ending_silenced: true } },
      vigil: { flags: { ending_vigil: true, presence_observed: true } },
      echo_zero: { flags: { ending_echo_zero: true, ending_last_call: true, secret_ending2: true } },
      rekindle: { flags: { ending_rekindle: true, n7_done: true, standard_relit: true } },
      ines_relais: { flags: { ending_ines_relais: true, secret_ending3: true, ending_vigil: true } },
      ines_echo: { flags: { ending_ines_echo: true, secret_ending4: true } },
      ines_manques: { flags: { ending_ines_manques: true, secret_ending5: true } },
      ines_temoins: { flags: { ending_ines_temoins: true, secret_ending6: true } },
    };
    this.effect(effects[id]);
    this.openEnding(id);
  }

  private async runN4Crisis(onDone: () => void): Promise<void> {
    this.openDesk('appels', 'n4_all_phones');
    const check = window.setInterval(() => {
      if (!this.state.flags['call_done:n4_all_phones']) return;
      window.clearInterval(check);
      onDone();
    }, 1200);
    void check;
  }

  private async runMirror(onDone: () => void): Promise<void> {
    this.openConvo('mirror_n5', () => onDone());
  }

}

// Helpers used by data-driven scenes.
export function nightLabel(n: number): string {
  return t(`Nuit ${n} — ${NIGHT_TITLES[n]} (${NIGHT_DATES[n]})`, `Night ${n} — ${NIGHT_TITLES[n]} (${NIGHT_DATES[n]})`);
}

export function speaker(who: string): string {
  return speakerName(who as never, '');
}

export function cinematicById(id: string): CinematicDef | undefined {
  return CINEMATICS[id];
}

void clamp;
void NIGHTS;
