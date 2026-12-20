import { Audio } from '../core/audio';
import { announce } from '../core/a11y';
import type { CallDef, CallNode, Choice, GameState, Line as ScriptLine, RecordingDef, ReportRecord } from '../core/types';
import { CALLS, COMPARE_PAIRS, DOCS, MAILS, MONITOR_LINES, RECORDINGS, CLUES } from '../data/live';
import { DEDUCTIONS, findDeduction } from '../data/deductions';
import { ringModeForTone } from '../core/audio-model';
import { knownTruths, nextTruth, truthProgress } from '../data/truth';
import { choiceAvailable } from '../core/state';
import { inesCallNote, inesClueView, inesExtraChoices, isInes } from '../core/ines';
import { choiceTag, getLocale, t, tr } from '../core/i18n';
import { clockString, h, isTouch, richText } from '../core/util';
import { button } from './common';
import type { DeskTab, Runtime } from './runtime';

type AppKey = 'dossiers' | 'archives' | 'rh' | 'technique' | 'appelants' | 'appels' | 'messages' | 'rapports';

const APPS: { key: AppKey; label: string }[] = [
  { key: 'dossiers', label: 'Dossiers' },
  { key: 'archives', label: 'Archives' },
  { key: 'rh', label: 'Personnel' },
  { key: 'technique', label: 'Maintenance' },
  { key: 'appelants', label: 'Appelants' },
  { key: 'messages', label: 'Messagerie' },
  { key: 'rapports', label: 'Rapports' },
];

interface CallLine {
  who: string;
  name: string;
  text: string;
  /** Call time, in seconds, when the line arrived. */
  at: number;
  artefact?: boolean;
  fx?: string;
  gore?: boolean;
}

type CallOutcome = 'none' | 'caller' | 'operator' | 'transferred' | 'dropped';

interface CallSession {
  def: CallDef;
  nodeId: string;
  history: CallLine[];
  phase: 'ringing' | 'active' | 'hold' | 'ended';
  startedAt: number;
  held: number;
  choices: Choice[] | null;
  timeoutLeft: number;
  timeoutTotal: number;
  transferred: boolean;
  node: CallNode | null;
  ending: boolean;
  /** Lines are being read one by one. */
  revealing: boolean;
  /** Next line to reveal in the current node. */
  lineCursor: number;
  /** Node to load after a short beat, if the player does not interrupt. */
  pendingNext: string | null;
  /** Seconds left before an abandoned caller hangs up on hold. */
  holdLeft: number;
  /** The impatience warning has been shown for the current hold. */
  holdWarned: boolean;
  /** How the call ended, for the report. */
  outcome: CallOutcome;
  /** Transfer destination key, if the call is transferred. */
  transferTo: string | null;
  /** A transfer is being connected. */
  connecting: boolean;
  /** The call is part of the night's script: it rings again if it is dropped. */
  scripted: boolean;
}

/** Seconds a caller waits on hold before hanging up, and when the warning shows. */
const HOLD_LIMIT = 30;
const HOLD_WARN = 15;
/** Seconds to connect a transfer. */
const TRANSFER_TIME = 1.4;
type TransferTarget = 'pompiers' | 'police' | 'ambulance' | 'kessler' | 'suture';

const TRANSFER_LABEL: Record<string, string> = {
  pompiers: 'Pompiers — répartition incendie',
  police: 'Police — répartition secteur nord',
  ambulance: 'Ambulance — répartition médicale',
  kessler: 'Superviseur de site — R. Kessler',
  suture: 'Cellule technique SUTURE',
};

const TRANSFER_LABEL_EN: Record<string, string> = {
  pompiers: 'Fire brigade — fire dispatch',
  police: 'Police — north sector dispatch',
  ambulance: 'Ambulance — medical dispatch',
  kessler: 'Site supervisor — R. Kessler',
  suture: 'SUTURE technical unit',
};

function transferLabel(key: string | null | undefined): string {
  if (!key) return t('service', 'department');
  return t(TRANSFER_LABEL[key] ?? key, TRANSFER_LABEL_EN[key] ?? key);
}

function transferLabelOr(key: string | null | undefined, fr: string, en: string): string {
  return key && TRANSFER_LABEL[key] ? transferLabel(key) : t(fr, en);
}

const APP_LABELS_EN: Record<AppKey, string> = {
  dossiers: 'Files', archives: 'Archives', rh: 'Personnel', technique: 'Maintenance',
  appelants: 'Callers', appels: 'Calls', messages: 'Messages', rapports: 'Reports',
};

const REPORT_CAT_EN: Record<string, string> = {
  'Urgence médicale': 'Medical emergency',
  'Incendie / secours': 'Fire / rescue',
  'Sécurité / police': 'Security / police',
  'Détresse psychologique': 'Psychological distress',
  'Non-urgence / renseignement': 'Non-emergency / information',
  'Anomalie technique': 'Technical anomaly',
  Autre: 'Other',
};
function reportCat(cat: string): string { const en = REPORT_CAT_EN[cat]; return en ? t(cat, en) : tr(cat); }

const INES_NOTE_TITLES_EN: Record<string, string> = {
  'L’enfant qui compte': 'The counting child',
  'La place vide': 'The empty seat',
  'La bobine 6': 'Reel 6',
  'Le couloir de 2011': 'The 2011 corridor',
  'La chaise de veille': 'The watch chair',
  'La promesse du poste 04': 'The desk 04 promise',
  'L’enfant ne demande pas de l’aide. Il vérifie que quelqu’un répond encore.': 'The child is not asking for help. He checks that someone still answers.',
  'Quand une voix se tait, l’autre remplit le silence. Ce n’est pas une erreur de ligne.': 'When one voice falls silent, the other fills the gap. It is not a line error.',
  'Ce n’est pas seulement un enregistrement du passé. Quelqu’un écoute avec nous.': 'It is not only a recording of the past. Someone is listening with us.',
  'Les murs se souviennent mieux que les rapports. La fumée a suivi un couloir précis.': 'Walls remember better than reports. The smoke followed one exact corridor.',
  'Elle ouvre les portes comme on vérifie une ronde. Elle compte les pièces, pas les morts.': 'She opens doors like a night round. She counts rooms, not the dead.',
  'Si quelqu’un doit répondre, il n’a pas à répondre seul. Je reste à côté du combiné.': 'If someone has to answer, they should not answer alone. I stay beside the handset.',
  'l’enfant compte les marches, pas les secondes': 'the child counts the steps, not the seconds',
  'la ligne 2 garde la place de quelqu’un': 'line 2 keeps someone’s seat',
  'la bande parle de celui qui écoute': 'the tape speaks about the one who listens',
  'l’incendie a commencé derrière la porte, pas dans la cuisine': 'the fire started behind the door, not in the kitchen',
  'la silhouette ne cherche pas un corps, elle cherche une relève': 'the figure is not looking for a body, she is looking for a relief',
  'une promesse tenue se dit à deux voix': 'a kept promise is spoken in two voices',
};
function localizeNoteText(text: string): string {
  if (getLocale() !== 'en') return text;
  const ines = /^Carnet d’Inès — (.+?) : (.+)$/.exec(text);
  if (ines) return `Inès’s notebook — ${INES_NOTE_TITLES_EN[ines[1]] ?? ines[1]}: ${INES_NOTE_TITLES_EN[ines[2]] ?? ines[2]}`;
  const guided = /^Choix éclairé par le carnet d’Inès : (.+?)\.$/.exec(text);
  if (guided) return `Choice guided by Inès’s notebook: ${INES_NOTE_TITLES_EN[guided[1]] ?? guided[1]}.`;
  return tr(text);
}
function goalHintText(hint: string): string {
  const known: Record<string, string> = { 'Traiter l’appel en cours': 'Handle the current call' };
  return t(hint, known[hint] ?? tr(hint));
}

export class DeskScreen {
  el: HTMLElement;
  private tab: DeskTab;
  private main: HTMLElement;
  private tabsEl: HTMLElement;
  private clockEl: HTMLElement;
  private stressEl: HTMLElement;
  private tick: number | null = null;
  private session: CallSession | null = null;
  private callTimer: number | null = null;
  private timeoutTimer: number | null = null;
  private callLineTimer: number | null = null;
  private callLineToken = 0;
  private ambientTimer: number | null = null;
  private holdTimer: number | null = null;
  private transferTimer: number | null = null;
  private pendingAmbient: string | null = null;
  private holdbar: HTMLElement;
  private elapsed = 0;
  private scriptCallPending: string | null = null;
  private computerApp: AppKey = 'dossiers';
  private selectedDoc: string | null = null;
  private selectedRec: string | null = null;
  private compareRec: string | null = null;
  private recReveal = 0;
  private recTimer: number | null = null;
  private selectedLine: string | null = null;
  private lineReveal = 0;
  private lineTimer: number | null = null;
  private search = '';
  /** v5.1 — recherche, filtre par type et nouveautés du carnet. */
  private carnetQuery = '';
  private carnetFilter: 'all' | 'clues' | 'deductions' | 'notes' | 'docs' = 'all';
  private carnetNew = new Set<string>();
  private log: string[] = [];
  private destroyed = false;
  /** v4.6 — portrait phones see a clear, dismissible "turn the phone" notice above calls. */
  private rotateHintDismissed = false;

  constructor(
    private rt: Runtime,
    initialTab: DeskTab = 'appels',
    forcedCall?: string,
  ) {
    this.tab = initialTab;
    try {
      this.rotateHintDismissed = localStorage.getItem('tlc.rotateCallHint') === '1';
    } catch {
      this.rotateHintDismissed = false;
    }
    this.scriptCallPending = forcedCall ?? this.rt.activeScriptedCall();
    this.el = h('div', { class: 'desk', role: 'region', 'aria-label': t('Poste 911 — centre de Bellgrave', '911 desk — Bellgrave centre') });
    this.clockEl = h('span', { class: 'chip' }, [h('span', { class: 'dot amber' }), h('b', { text: clockString(this.rt.state.clock) })]);
    this.stressEl = h('span', { class: 'chip opt' }, [h('span', { text: t('ÉTAT', 'STATUS') }), h('b', { text: '—' })]);
    const header = h('header', { class: 'desk__header' }, [
      h('div', { class: 'desk__id' }, [
        h('span', { class: 'no', text: t('POSTE 04 · CENTRE 911', 'DESK 04 · BELLGRAVE 911') }),
        h('span', { class: 'who', text: getLocale() === 'en' ? `${this.rt.state.playerName.toUpperCase()} — NIGHT 911 OPERATOR` : `${this.rt.state.playerName.toUpperCase()} — OPÉRATEUR 911 DE NUIT` }),
      ]),
      h('div', { class: 'desk__stats' }, [
        h('span', { class: 'chip' }, [h('span', { text: t('NUIT', 'NIGHT') }), h('b', { text: String(this.rt.state.night).padStart(2, '0') })]),
        this.clockEl,
        this.stressEl,
        button(t('Quitter', 'Quit'), 'ghost small', () => this.rt.closeDesk()),
      ]),
    ]);
    this.tabsEl = h('nav', { class: 'desk__tabs' });
    this.main = h('main', { class: 'desk__main' });
    this.holdbar = h('div', { class: 'holdbar hidden' });
    this.el.append(header, this.tabsEl, this.main, this.holdbar);
    window.addEventListener('keydown', this.onKey);
    this.renderTabs();
    this.render();
    this.startClock();
    // A story call arrives as a real ring. The player must pick it up.
    if (this.scriptCallPending) this.startRinging(this.scriptCallPending, true);
    else {
      this.ensureAmbient();
      this.scheduleAmbientRing();
    }
  }

  mount(parent: HTMLElement): void {
    parent.appendChild(this.el);
  }

  destroy(): void {
    this.destroyed = true;
    window.removeEventListener('keydown', this.onKey);
    if (this.tick) window.clearInterval(this.tick);
    if (this.callTimer) window.clearInterval(this.callTimer);
    if (this.timeoutTimer) window.clearInterval(this.timeoutTimer);
    if (this.holdTimer) window.clearInterval(this.holdTimer);
    if (this.transferTimer) window.clearTimeout(this.transferTimer);
    this.holdTimer = null;
    this.transferTimer = null;
    if (this.recTimer) window.clearInterval(this.recTimer);
    if (this.lineTimer) window.clearInterval(this.lineTimer);
    this.clearCallLineTimer();
    if (this.ambientTimer) window.clearTimeout(this.ambientTimer);
    this.ambientTimer = null;
    Audio.stopRing();
    Audio.stopHold();
    Audio.stopLineNoise();
    this.el.remove();
  }

  private startClock(): void {
    this.tick = window.setInterval(() => {
      if (this.destroyed) return;
      this.clockEl.innerHTML = '';
      this.clockEl.append(h('span', { class: 'dot amber' }), h('b', { text: clockString(this.rt.state.clock) }));
      const stress = this.rt.state.stress;
      const label = stress >= 75 ? t('DÉCROCHÉ', 'BREAKING') : stress >= 50 ? t('FRAGILE', 'FRAGILE') : stress >= 25 ? t('TENDU', 'TENSE') : t('STABLE', 'STABLE');
      this.stressEl.innerHTML = '';
      this.stressEl.append(h('span', { text: t('ÉTAT', 'STATUS') }), h('b', { class: stress > 60 ? 'red' : '', text: label }));
    }, 1000);
  }

  private updateClock(minutes: number): void {
    this.rt.state.clock += minutes;
    this.rt.save(true);
  }

  /** Keyboard control of the 911 console: Enter picks up, Space reads the next line, 1–9 (top row or numpad) answers. */
  private onKey = (e: KeyboardEvent): void => {
    if (this.destroyed) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (this.el.querySelector('.modal-layer')) return;
    const s = this.session;
    if (!s || this.tab !== 'appels') return;
    if (s.phase === 'ringing' && e.key === 'Enter') {
      e.preventDefault();
      this.answerCall(s.def.id);
      return;
    }
    if (s.phase !== 'active') return;
    if (e.key === ' ' && s.revealing) {
      if (t?.closest('button, a')) return;
      e.preventDefault();
      this.advanceLine();
      return;
    }
    // Read the printed digit first, then the physical key. The physical key
    // covers layouts where digits need Shift (AZERTY) and the numpad.
    const digit = /^[1-9]$/.test(e.key) ? e.key : /^(?:Digit|Numpad)[1-9]$/.test(e.code) ? e.code.slice(-1) : '';
    if (s.choices && !s.connecting && digit) {
      const choice = s.choices[Number(digit) - 1];
      if (choice) {
        e.preventDefault();
        this.pickChoice(choice);
      }
    }
  };

  // ── tabs ─────────────────────────────────────────────────────────────────

  private renderTabs(): void {
    const tabs: { key: DeskTab; label: string; n: string }[] = [
      { key: 'appels', label: t('Appels 911', '911 Calls'), n: '01' },
      { key: 'lignes', label: t('Lignes', 'Lines'), n: '02' },
      { key: 'archives', label: t('Archives', 'Archives'), n: '03' },
      { key: 'ordinateur', label: t('Système', 'System'), n: '04' },
      { key: 'carnet', label: t('Carnet', 'Notebook'), n: '05' },
    ];
    this.tabsEl.innerHTML = '';
    for (const t of tabs) {
      const b = h('button', { class: `tab ${this.tab === t.key ? 'on' : ''}`, type: 'button' }, [
        h('span', { class: 'n', text: t.n }),
        h('span', { text: t.label }),
      ]);
      if (t.key === 'appels' && this.session && (this.session.phase === 'ringing' || this.tab !== 'appels')) {
        b.appendChild(h('span', { class: `badge ${this.session.phase === 'ringing' ? '' : 'hold'}`, text: '!' }));
      }
      if (t.key === 'appels' && !this.session && this.hasPendingCalls()) {
        b.appendChild(h('span', { class: 'badge', text: '1' }));
      }
      b.addEventListener('click', () => this.switchTab(t.key));
      this.tabsEl.appendChild(b);
    }
  }

  private switchTab(tab: DeskTab): void {
    if (tab === this.tab) return;
    Audio.sfx('switch');
    // Leaving the phone with a caller on the line puts the call on hold.
    if (this.tab === 'appels' && this.session?.phase === 'active' && !this.session.connecting) this.enterHold(true);
    this.tab = tab;
    if (tab === 'appels') {
      this.scheduleAmbientRing();
    } else if (this.ambientTimer) {
      window.clearTimeout(this.ambientTimer);
      this.ambientTimer = null;
    }
    this.renderTabs();
    this.render();
    this.updateHoldBar();
  }

  private render(): void {
    this.main.innerHTML = '';
    const panel = h('section', { class: `desk-panel on` });
    this.main.appendChild(panel);
    switch (this.tab) {
      case 'appels':
        this.renderCalls(panel);
        break;
      case 'lignes':
        this.renderLines(panel);
        break;
      case 'archives':
        this.renderArchives(panel);
        break;
      case 'ordinateur':
        this.renderComputer(panel);
        break;
      case 'carnet':
        this.renderJournal(panel);
        break;
    }
  }

  // ── calls ────────────────────────────────────────────────────────────────

  private hasPendingCalls(): boolean {
    return !!this.scriptCallPending || !!this.ensureAmbient();
  }

  /** Pick one optional call and keep it stable until it is answered or dropped. */
  private ensureAmbient(): string | null {
    if (this.scriptCallPending) return null;
    if (this.pendingAmbient && this.rt.state.flags[`call_done:${this.pendingAmbient}`]) this.pendingAmbient = null;
    if (!this.pendingAmbient && !this.session) this.pendingAmbient = this.rt.nextAmbientCall();
    return this.pendingAmbient;
  }

  /** An optional call may ring after a silence. It never interrupts a story call. */
  private scheduleAmbientRing(): void {
    if (this.destroyed || this.session || this.scriptCallPending || this.tab !== 'appels') return;
    const id = this.ensureAmbient();
    if (!id) return;
    if (this.ambientTimer) window.clearTimeout(this.ambientTimer);
    this.ambientTimer = window.setTimeout(() => {
      this.ambientTimer = null;
      if (this.destroyed || this.session || this.scriptCallPending || this.tab !== 'appels') return;
      this.startRinging(id);
    }, 9000 + Math.random() * 6000);
  }

  private newSession(def: CallDef, phase: CallSession['phase'], scripted: boolean): CallSession {
    return {
      def,
      nodeId: def.start,
      history: [],
      phase,
      startedAt: Date.now(),
      held: 0,
      choices: null,
      timeoutLeft: 0,
      timeoutTotal: 0,
      transferred: false,
      node: null,
      ending: false,
      revealing: false,
      lineCursor: 0,
      pendingNext: null,
      holdLeft: 0,
      holdWarned: false,
      outcome: 'none',
      transferTo: null,
      connecting: false,
      scripted,
    };
  }

  private answerCall(id: string): void {
    const rawDef = CALLS[id];
    if (!rawDef) return;
    // v5.3 — Inès entend chaque appel autrement : une note de carnet ouvre le dialogue.
    const def = isInes(this.rt.state)
      ? {
          ...rawDef,
          nodes: rawDef.nodes.map((n, i) =>
            i === 0
              ? { ...n, lines: [{ who: 'narrateur' as const, text: `${getLocale() === 'en' ? '[Inès’s notebook]' : '[Carnet d’Inès]'} ${inesCallNote(id, this.rt.state.night, getLocale() === 'en')}` }, ...n.lines] }
              : n,
          ),
        }
      : rawDef;
    if (this.session && (this.session.phase === 'active' || this.session.phase === 'hold')) return;
    if (this.ambientTimer) {
      window.clearTimeout(this.ambientTimer);
      this.ambientTimer = null;
    }
    const wasPending = this.scriptCallPending === id || this.rt.activeScriptedCall() === id;
    if (this.scriptCallPending === id) this.scriptCallPending = null;
    if (this.pendingAmbient === id) this.pendingAmbient = null;
    Audio.stopRing();
    Audio.sfx('pickup');
    if (this.rt.state.flags[`call_degraded:${id}`]) Audio.sfx('static');
    Audio.startLineNoise(ringModeForTone(def.tone));
    this.rt.help('call');
    this.stopHold();
    this.clearCallLineTimer();
    if (this.timeoutTimer) window.clearInterval(this.timeoutTimer);
    this.timeoutTimer = null;
    if (this.callTimer) window.clearInterval(this.callTimer);
    this.session = this.newSession(def, 'active', wasPending);
    this.elapsed = 0;
    this.log = [];
    this.callTimer = window.setInterval(() => {
      if (this.session && (this.session.phase === 'active' || this.session.phase === 'hold')) {
        this.elapsed++;
        const timerEl = this.el.querySelector('.call__timer');
        if (timerEl) timerEl.textContent = this.formatTime(this.elapsed);
      }
    }, 1000);
    this.renderTabs();
    this.loadNode(def.start);
  }

  private formatTime(sec: number): string {
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
  }

  private startRinging(id: string, scripted = false): void {
    const def = CALLS[id];
    if (!def) return;
    if (this.session && this.session.phase !== 'ended' && this.session.phase !== 'ringing') return;
    if (this.ambientTimer) {
      window.clearTimeout(this.ambientTimer);
      this.ambientTimer = null;
    }
    this.stopHold();
    if (this.callTimer) window.clearInterval(this.callTimer);
    this.callTimer = null;
    if (this.timeoutTimer) window.clearInterval(this.timeoutTimer);
    this.timeoutTimer = null;
    this.clearCallLineTimer();
    if (this.transferTimer) window.clearTimeout(this.transferTimer);
    this.transferTimer = null;
    const isScripted = scripted || this.rt.activeScriptedCall() === id;
    if (isScripted) this.scriptCallPending = id;
    this.elapsed = 0;
    this.session = this.newSession(def, 'ringing', isScripted);
    Audio.startRing(ringModeForTone(def.tone));
    // v5.0 — annonce lecteur d'écran de l'appel entrant (zone assertive).
    announce(getLocale() === 'en' ? `Incoming call: ${def.from}. ${def.label ?? ''}`.trim() : `Appel entrant : ${def.from}. ${def.label ?? ''}`.trim(), true);
    if (this.rt.state.flags[`call_degraded:${id}`]) Audio.sfx('static');
    Audio.consoleBeep('line');
    this.rt.help('ring');
    this.renderTabs();
    this.render();
    this.updateHoldBar();
  }

  private refuseCall(): void {
    const s = this.session;
    if (!s || s.phase !== 'ringing') return;
    Audio.stopRing();
    Audio.sfx('hangup');
    const scripted = s.scripted;
    if (!scripted) this.pendingAmbient = null;
    this.session = null;
    this.renderTabs();
    this.render();
    this.updateHoldBar();
    if (scripted) {
      // A refused story call stays in the queue and rings again after a silence.
      window.setTimeout(() => {
        if (this.destroyed || this.session || !this.scriptCallPending) return;
        this.startRinging(this.scriptCallPending, true);
      }, 11000);
    } else {
      this.scheduleAmbientRing();
    }
  }

  private renderCalls(panel: HTMLElement): void {
    this.renderRotateNotice(panel);
    if (this.session?.phase === 'ringing') {
      this.renderRinging(panel);
      return;
    }
    const wrap = h('div', { class: 'callwrap' });
    const left = h('div', { class: 'call' });
    if (this.session) {
      this.renderActiveCall(left);
    } else {
      this.renderIdle(left);
    }
    wrap.appendChild(left);
    wrap.appendChild(this.queuePanel());
    panel.appendChild(wrap);
  }

  /** v4.6 — landscape gives a much wider call; portrait phones get a clear, light notice. */
  private renderRotateNotice(panel: HTMLElement): void {
    if (this.rotateHintDismissed) return;
    if (!isTouch() || window.innerHeight <= window.innerWidth) return;
    const strip = h('div', { class: 'desk-rotate', role: 'note', 'data-rotate-hint': '1' }, [
      h('span', { text: t('Tournez le téléphone : le paysage agrandit l’appel.', 'Turn the phone sideways: landscape gives the call more room.') }),
      button(t('Compris', 'Got it'), 'ghost small', () => {
        this.rotateHintDismissed = true;
        try {
          localStorage.setItem('tlc.rotateCallHint', '1');
        } catch {
          /* ignore */
        }
        strip.remove();
      }),
    ]);
    panel.appendChild(strip);
  }

  private renderRinging(panel: HTMLElement): void {
    const s = this.session!;
    const def = s.def;
    const wrap = h('div', { class: 'callwrap' });
    const left = h('div', { class: 'call call--ringing' }, [
      this.callHead(s),
      this.callSteps(s),
      h('div', { class: 'callwait' }, [
        h('div', { class: 'ringpulse' }, [h('i'), h('i'), h('span', { class: 'ringpulse__core', text: t('LIGNE 1 · 911', 'LINE 1 · 911') })]),
        h('div', { class: 'mono red', text: t('APPEL 911 ENTRANT', 'INCOMING 911 CALL') }),
        h('div', { class: 'big', text: def.from }),
        h('div', { class: 'call__num', text: `${def.number}${def.label ? ` — ${def.label}` : ''}` }),
        def.briefing
          ? h('div', { class: 'call__brief' }, [
              h('span', { class: 'mono small', text: t('CONSIGNE DU POSTE', 'DESK INSTRUCTIONS') }),
              h('span', { text: def.briefing }),
            ])
          : null,
        h('div', { class: 'ring-actions' }, [
          h('button', { class: 'ringbtn', type: 'button', text: t('DÉCROCHER', 'PICK UP'), 'aria-label': t(`Décrocher l’appel de ${def.from}`, `Answer the call from ${def.from}`) }),
          button(t('Refuser', 'Decline'), 'ghost small', () => this.refuseCall()),
        ]),
        h('div', { class: 'call__hint', text: t('Entrée : décrocher', 'Enter: pick up') }),
        this.scriptCallPending === def.id
          ? h('div', { class: 'mono small', style: 'color:#5c6a66', text: t('APPEL 911 ATTENDU — DÉCROCHEZ POUR CONTINUER', '911 CALL WAITING — PICK UP TO CONTINUE') })
          : null,
      ]),
    ]);
    const ringBtn = left.querySelector('.ringbtn') as HTMLButtonElement;
    ringBtn.addEventListener('click', () => {
      Audio.sfx('click');
      this.answerCall(def.id);
    });
    wrap.append(left, this.queuePanel());
    panel.appendChild(wrap);
  }

  private queuePanel(): HTMLElement {
    const q = h('aside', { class: 'queue' });
    const list = h('div', { class: 'queue__list' });
    const s = this.session;
    if (s) {
      const status = s.phase === 'ringing' ? t('SONNE', 'RINGING') : s.phase === 'hold' ? t('EN ATTENTE', 'ON HOLD') : s.phase === 'ended' ? t('À CLÔTURER', 'TO CLOSE') : t('EN LIGNE', 'ON THE LINE');
      list.appendChild(
        h('div', { class: `qitem ${s.phase === 'ringing' ? 'ringing' : 'on'}` }, [
          h('div', { class: 'qn' }, [h('span', { class: 'ring', text: '●' }), h('span', { text: s.def.from })]),
          h('div', { class: 'qm' }, [h('span', { text: s.def.number }), h('span', { text: status })]),
        ]),
      );
    }
    if (this.scriptCallPending && this.scriptCallPending !== s?.def.id) {
      const def = CALLS[this.scriptCallPending];
      if (def) {
        const item = h('button', { class: 'qitem', type: 'button' }, [
          h('div', { class: 'qn' }, [h('span', { class: 'ring', text: '●' }), h('span', { text: def.from })]),
          h('div', { class: 'qm' }, [h('span', { text: def.number }), h('span', { text: t('EN ATTENTE', 'ON HOLD') })]),
        ]);
        item.addEventListener('click', () => {
          Audio.sfx('pickup');
          this.answerCall(def.id);
        });
        list.appendChild(item);
      }
    }
    const ambient = this.scriptCallPending ? null : this.ensureAmbient();
    if (ambient && !s) {
      const def = CALLS[ambient];
      if (def) {
        const item = h('button', { class: 'qitem', type: 'button' }, [
          h('div', { class: 'qn' }, [h('span', { class: 'ring', text: '●' }), h('span', { text: def.from })]),
          h('div', { class: 'qm' }, [h('span', { text: def.number }), h('span', { text: t('LIGNE 2', 'LINE 2') })]),
        ]);
        item.addEventListener('click', () => {
          Audio.sfx('pickup');
          this.answerCall(def.id);
        });
        list.appendChild(item);
      }
    }
    if (!list.childElementCount) {
      list.appendChild(
        h('div', { class: 'queue__empty', text: t('Aucun appel 911 en attente. La console est calme. Profitez-en pour consulter les lignes ou vos dossiers.', 'No 911 call waiting. The console is quiet. Use the time to check the lines or your files.') }),
      );
    }
    const count = list.querySelectorAll('.qitem').length;
    q.appendChild(
      h('div', { class: 'queue__head' }, [
        h('span', { text: t('File des appels 911', '911 call queue') }),
        h('span', { class: 'mono small', text: count ? t(`${count} actif${count > 1 ? 's' : ''}`, `${count} active`) : '0' }),
      ]),
    );
    q.appendChild(list);
    return q;
  }

  private renderIdle(left: HTMLElement): void {
    const ambient = this.scriptCallPending ? null : this.ensureAmbient();
    left.appendChild(
      h('div', { class: 'call__head' }, [
        h('div', { class: 'call__who' }, [
          h('div', { class: 'call__tags' }, [h('span', { class: 'call__linepill', text: t('LIGNE 1 · 911 · LIBRE', 'LINE 1 · 911 · FREE') })]),
          h('div', { class: 'call__name', text: t('Poste 04 — opérateur 911 disponible', 'Desk 04 — 911 operator available') }),
          h('div', { class: 'call__num', text: t('AUCUN APPEL 911 EN COURS', 'NO 911 CALL IN PROGRESS') }),
        ]),
        h('div', { class: 'call__status' }, [
          h('div', { class: 'call__timer', text: '--:--' }),
          h('div', { class: 'call__sub' }, [h('i', { class: 'sdot' }), t('PRÊT', 'READY')]),
        ]),
      ]),
    );
    const wait = h('div', { class: 'callwait' }, [
      h('div', { class: 'call__dial', 'aria-hidden': 'true' }, [h('strong', { text: '911' }), h('span', { text: t('URGENCES', 'EMERGENCY') })]),
      h('div', { class: 'mono', text: t('CENTRE 911 DE BELLGRAVE', 'BELLGRAVE 911 CENTER') }),
      h('div', { class: 'big', text: t('Le téléphone 911 ne sonne pas.', 'The 911 phone is not ringing.') }),
      h('div', { class: 'small dim', text: t('Un appel 911 de l’histoire sonne tout seul. La ligne 2 peut sonner après un silence. Entre deux appels, consultez les lignes, les archives ou le système.', 'A story 911 call rings on its own. Line 2 may ring after a silence. Between calls, check the lines, the archives or the system.') }),
    ]);
    if (ambient) {
      const def = CALLS[ambient];
      wait.appendChild(button(t('Prendre l’appel 911 suivant', 'Take the next 911 call'), 'primary', () => this.startRinging(ambient)));
      wait.appendChild(h('div', { class: 'call__hint', text: `${t('Ligne 2', 'Line 2')} — ${def?.from ?? ''}${def?.number ? ` · ${def.number}` : ''}` }));
    }
    if (this.scriptCallPending) {
      const def = CALLS[this.scriptCallPending];
      wait.appendChild(button(t('Répondre à l’appel 911 en attente', 'Answer the waiting 911 call'), 'primary', () => this.startRinging(this.scriptCallPending!, true)));
      wait.appendChild(h('div', { class: 'call__hint', text: `${t('Ligne 1', 'Line 1')} — ${def?.from ?? ''}` }));
    }
    left.appendChild(wait);
  }

  private callHead(s: CallSession): HTMLElement {
    const def = s.def;
    const state =
      s.phase === 'ringing'
        ? t('SONNERIE', 'RINGING')
        : s.phase === 'hold'
          ? t('EN ATTENTE', 'ON HOLD')
          : s.phase === 'ended'
            ? t('TERMINÉ', 'ENDED')
            : s.connecting
              ? t('TRANSFERT', 'TRANSFERRING')
              : s.revealing
                ? t('ÉCOUTE', 'LISTENING')
                : s.choices
                  ? t('À VOUS', 'YOUR TURN')
                  : t('EN LIGNE', 'ON THE LINE');
    const flat = s.phase === 'ringing' || s.phase === 'hold' || s.phase === 'ended';
    const head = h('div', { class: `call__head ${s.phase}` }, [
      h('div', { class: 'call__who' }, [
        h('div', { class: 'call__tags' }, [
          h('span', { class: 'call__linepill', text: s.phase === 'ringing' ? t('LIGNE 1 · APPEL 911 ENTRANT', 'LINE 1 · INCOMING 911 CALL') : t('LIGNE 1 · 911', 'LINE 1 · 911') }),
        ]),
        h('div', { class: 'call__name', text: def.from }),
        h('div', { class: 'call__num', text: `${def.number}${def.label ? ` — ${def.label}` : ''}` }),
      ]),
      h('div', { class: 'call__status' }, [
        h('div', { class: `wave ${flat ? 'flat' : ''}` }, Array.from({ length: 7 }, (_, i) => h('i', { style: `animation-delay:${i * 0.1}s` }))),
        h('div', { class: 'call__timer', text: s.phase === 'ringing' ? '--:--' : this.formatTime(this.elapsed) }),
        h('div', { class: `call__sub ${s.phase === 'ringing' ? 'red' : ''}` }, [h('i', { class: `sdot ${s.phase}` }), state]),
      ]),
    ]);
    // v4.4 — conséquence de la silhouette : la ligne est dégradée (visible et sonore).
    if (this.rt.state.flags[`call_degraded:${def.id}`]) {
      head.classList.add('degraded');
      head.appendChild(
        h('div', { class: 'call-degraded', role: 'status' }, [
          h('b', { text: t('LIGNE DÉGRADÉE', 'DEGRADED LINE') }),
          h('span', { text: t('La silhouette est passée près de cette ligne : la voix est hachée, le son grésille.', 'The figure passed close to this line: the voice breaks up and the sound crackles.') }),
        ]),
      );
    }
    return head;
  }

  /** 911 procedure bar: shows where the operator is in the call. */
  private callSteps(s: CallSession): HTMLElement {
    const steps = [t('Décrocher', 'Pick up'), t('Écouter', 'Listen'), t('Répondre', 'Reply'), t('Transférer', 'Transfer'), t('Clôturer', 'Close')];
    let current = 1;
    if (s.phase === 'ringing') current = 0;
    else if (s.phase === 'ended' || s.transferred) current = 4;
    else if (s.connecting) current = 3;
    else if (s.phase === 'active' && s.choices) current = 2;
    const bar = h('ol', { class: 'call__steps', 'aria-label': t('Procédure 911', '911 procedure') });
    steps.forEach((label, i) => {
      bar.appendChild(h('li', { class: i < current ? 'done' : i === current ? 'on' : '' }, [h('b', { text: String(i + 1) }), h('span', { text: label })]));
    });
    return h('div', { class: 'call__stepbar' }, [h('span', { class: 'call__stepbar-tag', text: t('PROCÉDURE 911', '911 PROCEDURE') }), bar]);
  }

  private renderHold(s: CallSession): HTMLElement {
    const untimed = !!this.rt.settings.untimedMode;
    const low = !untimed && s.holdLeft <= HOLD_WARN;
    const pct = untimed ? 100 : Math.max(0, Math.min(100, (s.holdLeft / HOLD_LIMIT) * 100));
    return h('div', { class: `callwait holdwait ${low ? 'low' : ''}` }, [
      h('div', { class: 'mono amber', text: t('LIGNE 1 · 911 — EN ATTENTE', 'LINE 1 · 911 — ON HOLD') }),
      h('div', { class: 'big', text: s.def.from }),
      h('div', { class: 'holdwait__time', 'data-hold-time': '1', text: untimed ? '∞' : this.formatTime(s.holdLeft) }),
      h('div', { class: `patience ${low ? 'low' : ''}`, 'data-hold-patience': '1' }, [h('i', { 'data-hold-bar': '1', style: `width:${pct}%` })]),
      h('div', {
        class: 'small dim holdwait__msg',
        'data-hold-msg': '1',
        text: untimed
          ? t('Mode sans minutage : le correspondant attend sans limite. Vous pouvez consulter les dossiers, les archives ou le système.', 'Untimed mode: the caller waits with no limit. You can check files, archives or the system.')
          : s.holdWarned
            ? t('Le correspondant s’impatiente. Reprenez la ligne.', 'The caller is getting impatient. Take the line back.')
            : t('Le correspondant patiente. Vous pouvez consulter les dossiers, les archives ou le système : la ligne 911 reste en attente.', 'The caller is waiting. You can check files, archives or the system: the 911 line stays on hold.'),
      }),
      button(t('Reprendre l’appel', 'Resume call'), 'primary', () => this.resumeHold()),
      h('div', { class: 'call__hint', text: untimed ? t('Aucune limite d’attente (mode sans minutage).', 'No hold limit (untimed mode).') : t(`Passé ${HOLD_LIMIT} s d’attente, le correspondant raccroche.`, `After ${HOLD_LIMIT} s on hold, the caller hangs up.`) }),
    ]);
  }

  private renderActiveCall(left: HTMLElement): void {
    const s = this.session!;
    const def = s.def;
    left.appendChild(this.callHead(s));
    left.appendChild(this.callSteps(s));

    if (s.phase === 'hold') {
      left.appendChild(this.renderHold(s));
    } else {
      if (def.briefing && s.nodeId === def.start && !s.history.length) {
        left.appendChild(
          h('div', { class: 'call__brief-bar' }, [h('span', { class: 'mono small', text: t('CONSIGNE', 'INSTRUCTIONS') }), h('span', { text: def.briefing })]),
        );
      }
      const body = h('div', { class: 'call__body' });
      for (const l of s.history) {
        const cls = l.who === 'vous' ? 'you' : l.who === 'systeme' ? 'systeme' : l.who === 'voix' ? 'voix' : l.artefact ? 'artefact' : '';
        const fx = l.fx ? `fx-line fx-${l.fx}` : '';
        const gore = l.gore ? (this.rt.settings.gore ? 'gore-line' : 'gore-off-line') : '';
        body.appendChild(
          h('div', { class: `tline ${cls} ${fx} ${gore}` }, [
            h('div', { class: 'who' }, [
              h('span', { text: l.name === 'SYSTÈME' ? t('SYSTÈME', 'SYSTEM') : l.name || (l.who === 'narrateur' ? t('RÉCIT', 'NARRATION') : '') }),
              h('span', { class: 'at', text: this.formatTime(l.at) }),
            ]),
            h('div', { class: 'txt', text: l.text }),
          ]),
        );
      }
      if (!s.history.length) body.appendChild(h('div', { class: 'call__empty', text: t('Ligne ouverte. Personne ne parle encore.', 'Line open. Nobody is speaking yet.') }));
      left.appendChild(body);
      if (s.revealing) {
        const nextLine = s.node?.lines[s.lineCursor];
        const speakingName = nextLine ? this.namesFor(def.from)[nextLine.who] || t('RÉCIT', 'NARRATION') : def.from;
        const whoLabel = nextLine?.who === 'vous' ? t('VOUS', 'YOU') : nextLine?.who === 'systeme' ? t('SYSTÈME', 'SYSTEM') : nextLine?.who === 'narrateur' ? t('RÉCIT', 'NARRATION') : speakingName;
        const speakingText =
          nextLine?.who === 'vous'
            ? t('Vous parlez. Le correspondant écoute.', 'You speak. The caller listens.')
            : nextLine?.who === 'systeme'
              ? t('Le système intervient.', 'The system cuts in.')
              : t('La voix est en cours…', 'The voice is speaking…');
        left.appendChild(
          h('div', { class: 'call__speaking' }, [
            h('div', { class: 'speak__main' }, [
              h('div', { class: 'who', text: whoLabel }),
              h('div', { class: 'wave' }, Array.from({ length: 9 }, (_, i) => h('i', { style: `animation-delay:${i * 0.08}s` }))),
              h('div', { class: 'txt', text: speakingText }),
            ]),
            h('div', { class: 'speak__acts' }, [
              button(t('Ligne suivante', 'Next line'), 'small', () => this.advanceLine(), { title: t('Espace', 'Space') }),
              button(t('Tout afficher', 'Show all'), 'ghost small', () => this.flushLines()),
            ]),
          ]),
        );
      }
      const choicesEl = h('div', { class: 'call__choices', role: 'group', 'aria-label': t('Choix de réponse', 'Response choices') });
      if (s.connecting) {
        choicesEl.appendChild(
          h('div', { class: 'anomaly-note' }, [
            h('strong', { text: t('Transfert en cours. ', 'Transfer in progress. ') }),
            h('span', { text: t(`Connexion avec ${transferLabelOr(s.transferTo, 'le destinataire', 'the recipient')}…`, `Connecting to ${transferLabelOr(s.transferTo, 'le destinataire', 'the recipient')}…`) }),
          ]),
        );
      } else if (s.choices && s.phase === 'active') {
        this.renderChoices(choicesEl, s);
      } else if (s.phase === 'ended') {
        choicesEl.appendChild(
          h('div', { class: 'call__endnote' }, [
            h('div', { class: 'mono amber', text: t('COMMUNICATION TERMINÉE', 'CALL ENDED') }),
            h('div', {
              class: 'small dim',
              text:
                s.outcome === 'operator'
                  ? t('Vous avez raccroché.', 'You hung up.')
                  : s.outcome === 'transferred'
                    ? t(`Appel transféré — ${transferLabelOr(s.transferTo, 'service', 'department')}.`, `Call transferred — ${transferLabelOr(s.transferTo, 'service', 'department')}.`)
                    : t('Le correspondant a raccroché. Clôturez l’appel pour enregistrer la fiche 911.', 'The caller hung up. Close the call to file the 911 report.'),
            }),
          ]),
        );
        choicesEl.appendChild(button(t('Clôturer l’appel', 'Close call'), 'primary wide', () => this.finishCall()));
      }
      if (choicesEl.childElementCount) left.appendChild(choicesEl);
    }

    const actions = h('div', { class: 'call__actions' });
    if (s.phase === 'hold') {
      actions.appendChild(button(t('Raccrocher', 'Hang up'), 'small danger', () => this.confirmHangup()));
    } else if (s.phase === 'active' && !s.connecting) {
      actions.appendChild(button(t('Attente', 'Hold'), 'small', () => this.holdCall(), { title: t('Mettre l’appel 911 en attente', 'Put the 911 call on hold') }));
      actions.appendChild(button(t('Transférer', 'Transfer'), 'small', () => this.transferCall(), { title: t('Transférer aux secours', 'Transfer to emergency services') }));
      actions.appendChild(button(t('Raccrocher', 'Hang up'), 'small danger', () => this.confirmHangup()));
    }
    if (actions.childElementCount) left.appendChild(actions);

    // Re-apply the timer value on rerender.
    window.setTimeout(() => {
      const t = left.querySelector('.call__timer');
      if (t) t.textContent = this.formatTime(this.elapsed);
    }, 0);
  }

  private renderChoices(container: HTMLElement, s: CallSession): void {
    container.innerHTML = '';
    // v5.0 — mode sans minutage : les appels attendent le joueur, sans compte à rebours.
    const untimed = !!this.rt.settings.untimedMode;
    container.appendChild(
      h('div', { class: 'call__prompt' }, [
        h('span', { class: 'mono amber', text: t('À VOUS DE RÉPONDRE', 'YOUR TURN TO ANSWER') }),
        untimed
          ? h('span', { class: 'mono small untimed-badge', 'data-untimed': '1', text: t('SANS MINUTAGE — PRENEZ VOTRE TEMPS', 'UNTIMED — TAKE YOUR TIME') })
          : s.timeoutLeft > 0
            ? h('span', { class: 'mono small', 'data-timeout-left': '1', text: `${s.timeoutLeft} s` })
            : null,
      ]),
    );
    s.choices?.forEach((c, i) => {
      const b = h('button', { class: 'choice', type: 'button' }, [
        h('span', { class: 'key', text: String(i + 1) }),
        h('span', { class: `tag tag--${c.tag ?? 'dire'}`, text: choiceTag(c.tag) || t('dire', 'say') }),
        h('span', { class: 'txt', text: c.label }),
        h('span', { class: 'go', text: '→' }),
      ]);
      b.addEventListener('click', () => this.pickChoice(c));
      container.appendChild(b);
    });
    if (s.timeoutLeft > 0 && !untimed) {
      const pct = s.timeoutTotal > 0 ? Math.min(100, Math.max(0, (s.timeoutLeft / s.timeoutTotal) * 100)) : 0;
      container.appendChild(
        h('div', { class: `call__timeout ${s.timeoutLeft <= 5 ? 'low' : ''}` }, [
          h('span', { class: 'mono small', text: t('RÉPONSE ATTENDUE', 'ANSWER REQUIRED') }),
          h('div', { class: 'bar' }, [h('i', { style: `width:${pct}%` })]),
        ]),
      );
    }
  }

  private loadNode(id: string): void {
    if (this.destroyed) return;
    const s = this.session;
    if (!s) return;
    const node = s.def.nodes.find((n) => n.id === id);
    if (!node) {
      s.phase = 'ended';
      s.revealing = false;
      if (s.outcome === 'none') s.outcome = 'caller';
      this.render();
      return;
    }
    this.clearCallLineTimer();
    if (this.timeoutTimer) window.clearInterval(this.timeoutTimer);
    this.timeoutTimer = null;
    this.callLineToken += 1;
    s.nodeId = id;
    s.node = node;
    s.choices = null;
    s.phase = 'active';
    s.revealing = true;
    s.lineCursor = 0;
    s.timeoutLeft = 0;
    s.timeoutTotal = 0;
    s.pendingNext = null;
    s.connecting = false;
    this.rt.effect(node.effect);
    this.render();
    this.scrollCallBody();
    if (!node.lines.length) {
      this.finishNodeLines(node);
      return;
    }
    this.playNextLine(node);
  }

  private namesFor(callerName: string): Record<string, string> {
    return {
      vous: isInes(this.rt.state) ? 'Inès' : 'Léo',
      appelant: callerName,
      inconnu: t('NUMÉRO INCONNU', 'UNKNOWN NUMBER'),
      systeme: t('SYSTÈME', 'SYSTEM'),
      superviseur: 'Kessler',
      kessler: 'Kessler',
      ilya: 'I. VOSS',
      ines: 'Inès',
      sonia: 'Sonia',
      voix: t('VOIX', 'VOICE'),
      operateur: t('OPÉRATEUR', 'OPERATOR'),
      narrateur: '',
      radio: t('RADIO', 'RADIO'),
    };
  }

  /** Add the next line of the node to the transcript. */
  private pushLine(node: CallNode, names: Record<string, string>): void {
    const s = this.session;
    if (!s || s.lineCursor >= node.lines.length) return;
    const line = node.lines[s.lineCursor++];
    s.history.push({
      who: line.who,
      name: names[line.who] ?? '',
      text: line.text,
      at: this.elapsed,
      artefact: line.artefact,
      fx: line.fx,
      gore: line.gore,
    });
    this.log.push(`${names[line.who] ?? line.who}: ${line.text}`);
    Audio.blip(line.who);
  }

  /** Reveal the current node one line at a time, like a real conversation. */
  private playNextLine(node: CallNode): void {
    const s = this.session;
    if (!s || s.node !== node || s.phase !== 'active') return;
    if (s.lineCursor >= node.lines.length) {
      s.revealing = false;
      this.finishNodeLines(node);
      return;
    }
    const line = node.lines[s.lineCursor];
    // v4.4 — la peur accélère aussi le rythme des répliques téléphoniques.
    const textSpeed = this.rt.typeSpeed(this.rt.settings.textSpeed || 1);
    const factor = Math.max(0.45, 1 / textSpeed);
    const delay = Math.round((260 + Math.min(1100, line.text.length * 6) + (line.pause ?? 0)) * factor);
    const token = this.callLineToken;
    this.callLineTimer = window.setTimeout(() => {
      if (this.destroyed || this.session !== s || this.callLineToken !== token || s.node !== node || s.phase !== 'active') return;
      this.callLineTimer = null;
      this.pushLine(node, this.namesFor(s.def.from));
      this.render();
      this.scrollCallBody();
      if (s.lineCursor >= node.lines.length) {
        s.revealing = false;
        this.finishNodeLines(node);
      } else {
        this.playNextLine(node);
      }
    }, delay);
  }

  /** Show the pending line now instead of waiting for its delay. */
  private advanceLine(): void {
    const s = this.session;
    const node = s?.node;
    if (!s || !node || !s.revealing || s.phase !== 'active') return;
    this.clearCallLineTimer();
    this.callLineToken += 1;
    this.pushLine(node, this.namesFor(s.def.from));
    this.render();
    this.scrollCallBody();
    if (s.lineCursor >= node.lines.length) {
      s.revealing = false;
      this.finishNodeLines(node);
    } else {
      this.playNextLine(node);
    }
  }

  /** Show every remaining line of the node at once. */
  private flushLines(): void {
    const s = this.session;
    const node = s?.node;
    if (!s || !node || !s.revealing) return;
    this.clearCallLineTimer();
    this.callLineToken += 1;
    const names = this.namesFor(s.def.from);
    while (s.lineCursor < node.lines.length) this.pushLine(node, names);
    s.revealing = false;
    this.render();
    this.scrollCallBody();
    this.finishNodeLines(node);
  }

  private finishNodeLines(node: CallNode): void {
    const s = this.session;
    if (!s || s.node !== node) return;
    s.revealing = false;
    s.pendingNext = null;
    if (node.end) {
      s.phase = 'ended';
      s.ending = true;
      if (s.outcome === 'none') s.outcome = 'caller';
      this.render();
      return;
    }
    const available = [
      ...(node.choices?.filter((c) => choiceAvailable(c, this.rt.state)) ?? []),
      ...inesExtraChoices(this.rt.state, s.def.id, node.id),
    ];
    if (available.length) {
      s.choices = available;
      s.phase = 'active';
      this.beginTimeout(node);
      this.render();
      this.scrollCallBody();
      return;
    }
    if (node.next) {
      s.phase = 'active';
      s.pendingNext = node.next;
      this.render();
      this.schedulePendingNext();
      return;
    }
    s.phase = 'ended';
    s.ending = true;
    if (s.outcome === 'none') s.outcome = 'caller';
    this.render();
  }

  private clearCallLineTimer(): void {
    if (this.callLineTimer) window.clearTimeout(this.callLineTimer);
    this.callLineTimer = null;
  }

  /** Load the next node after a short beat, unless the player interrupts. */
  private schedulePendingNext(): void {
    const s = this.session;
    const next = s?.pendingNext;
    if (!s || !next) return;
    this.clearCallLineTimer();
    const token = this.callLineToken;
    this.callLineTimer = window.setTimeout(() => {
      this.callLineTimer = null;
      if (this.destroyed || this.session !== s || this.callLineToken !== token) return;
      if (s.phase !== 'active') return;
      s.pendingNext = null;
      this.loadNode(next);
    }, 650);
  }

  private scrollCallBody(): void {
    window.setTimeout(() => {
      if (this.destroyed) return;
      // Desktop: the transcript scrolls inside the call. Phones: the single
      // panel scroll (no nested scrollbar) follows the newest line.
      const body = this.el.querySelector('.call__body') as HTMLElement | null;
      const panel = this.el.querySelector('.desk-panel') as HTMLElement | null;
      if (panel && panel.scrollHeight > panel.clientHeight + 4) panel.scrollTop = panel.scrollHeight;
      if (body && body.scrollHeight > body.clientHeight + 4) body.scrollTop = body.scrollHeight;
    }, 30);
  }

  private beginTimeout(node: CallNode, resume = false): void {
    if (this.timeoutTimer) window.clearInterval(this.timeoutTimer);
    this.timeoutTimer = null;
    const s = this.session;
    if (!s) return;
    if (!node.timeout || this.rt.settings.untimedMode) {
      s.timeoutLeft = 0;
      s.timeoutTotal = 0;
      return;
    }
    if (!resume || s.timeoutLeft <= 0) {
      s.timeoutLeft = node.timeout;
      s.timeoutTotal = node.timeout;
    }
    this.timeoutTimer = window.setInterval(() => {
      if (!this.session || this.session !== s || s.phase !== 'active' || s.connecting) return;
      s.timeoutLeft -= 1;
      if (s.timeoutLeft <= 0) {
        if (this.timeoutTimer) window.clearInterval(this.timeoutTimer);
        this.timeoutTimer = null;
        Audio.sfx('error');
        s.history.push({ who: 'systeme', name: t('SYSTÈME', 'SYSTEM'), text: t('Le correspondant attendait une réponse.', 'The caller was waiting for an answer.'), at: this.elapsed });
        this.log.push(`${t('SYSTÈME', 'SYSTEM')}: ${t('Le correspondant attendait une réponse.', 'The caller was waiting for an answer.')}`);
        this.rt.effect({ stress: 3 });
        const next = node.timeoutNext;
        if (next) this.loadNode(next);
        else {
          s.choices = null;
          s.phase = 'ended';
          s.ending = true;
          if (s.outcome === 'none') s.outcome = 'caller';
          this.render();
        }
      } else {
        this.updateTimeoutUi(s);
      }
    }, 1000);
  }

  private updateTimeoutUi(s: CallSession): void {
    const pct = s.timeoutTotal > 0 ? (s.timeoutLeft / s.timeoutTotal) * 100 : 0;
    const bar = this.el.querySelector('.call__choices .bar i') as HTMLElement | null;
    if (bar) bar.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    const left = this.el.querySelector('[data-timeout-left]');
    if (left) left.textContent = `${Math.max(0, s.timeoutLeft)} s`;
    const wrap = this.el.querySelector('.call__choices .call__timeout');
    if (wrap) wrap.classList.toggle('low', s.timeoutLeft <= 5);
  }

  private pickChoice(choice: Choice): void {
    const s = this.session;
    if (!s || !s.node || s.phase !== 'active' || s.connecting) return;
    if (this.timeoutTimer) window.clearInterval(this.timeoutTimer);
    this.timeoutTimer = null;
    this.clearCallLineTimer();
    s.pendingNext = null;
    s.revealing = false;
    s.timeoutLeft = 0;
    s.timeoutTotal = 0;
    Audio.sfx('click');
    const speaker = isInes(this.rt.state) ? 'Inès' : 'Léo';
    s.history.push({ who: 'vous', name: speaker, text: choice.label, at: this.elapsed });
    this.log.push(`${speaker}: ${choice.label}`);
    s.choices = null;
    this.rt.effect(choice.effect);
    // v5.3 — Inès note ce que le joueur lui dit (premier choix de la nuit).
    this.rt.noteInesFromChoice?.();
    const next = choice.next ?? s.node.next;
    if (choice.effect?.flags) {
      for (const k of Object.keys(choice.effect.flags)) this.rt.state.flags[`choice:${k}`] = true;
    }
    if (next) this.loadNode(next);
    else {
      s.phase = 'ended';
      s.ending = true;
      if (s.outcome === 'none') s.outcome = 'caller';
      this.render();
    }
  }

  private holdCall(): void {
    const s = this.session;
    if (!s || s.phase !== 'active' || s.connecting) return;
    this.enterHold(false);
  }

  /** Put the caller on hold: the countdown pauses, patience drains, the player can browse. */
  private enterHold(silent: boolean): void {
    const s = this.session;
    if (!s || s.phase !== 'active' || s.connecting) return;
    if (s.revealing) this.flushLines();
    if (s.phase !== 'active' || !this.session) return;
    this.clearCallLineTimer();
    if (this.timeoutTimer) window.clearInterval(this.timeoutTimer);
    this.timeoutTimer = null;
    s.phase = 'hold';
    s.held = Date.now();
    s.holdLeft = HOLD_LIMIT;
    s.holdWarned = false;
    Audio.sfx('hold');
    Audio.startHold();
    if (this.holdTimer) window.clearInterval(this.holdTimer);
    if (!this.rt.settings.untimedMode) this.holdTimer = window.setInterval(() => this.tickHold(), 1000);
    if (!silent) {
      this.renderTabs();
      this.render();
    }
    this.updateHoldBar();
  }

  private stopHold(): void {
    if (this.holdTimer) window.clearInterval(this.holdTimer);
    this.holdTimer = null;
    Audio.stopHold();
  }

  private tickHold(): void {
    const s = this.session;
    if (!s || s.phase !== 'hold') {
      this.stopHold();
      return;
    }
    if (this.rt.settings.untimedMode) return;
    s.holdLeft = Math.max(0, s.holdLeft - 1);
    if (s.holdLeft <= HOLD_WARN && !s.holdWarned) {
      s.holdWarned = true;
      Audio.sfx('error');
    }
    this.updateHoldUi();
    if (s.holdLeft <= 0) this.dropByHold();
  }

  private updateHoldUi(): void {
    const s = this.session;
    if (!s) return;
    const pct = Math.max(0, Math.min(100, (s.holdLeft / HOLD_LIMIT) * 100));
    const low = s.holdLeft <= HOLD_WARN;
    this.el.querySelectorAll<HTMLElement>('[data-hold-time]').forEach((el) => (el.textContent = this.formatTime(s.holdLeft)));
    this.el.querySelectorAll<HTMLElement>('[data-hold-bar]').forEach((el) => (el.style.width = `${pct}%`));
    this.el.querySelectorAll<HTMLElement>('.patience').forEach((el) => el.classList.toggle('low', low));
    this.el.querySelectorAll<HTMLElement>('.holdwait, .holdbar__dot').forEach((el) => el.classList.toggle('low', low));
    const msg = s.holdWarned
      ? t('Le correspondant s’impatiente. Reprenez la ligne.', 'The caller is getting impatient. Take the line back.')
      : t('Le correspondant patiente. Vous pouvez consulter les dossiers, les archives ou le système : la ligne 911 reste en attente.', 'The caller is waiting. You can check files, archives or the system: the 911 line stays on hold.');
    this.el.querySelectorAll<HTMLElement>('[data-hold-msg]').forEach((el) => (el.textContent = msg));
  }

  /** The caller waited too long: the line drops. A story call rings back. */
  private dropByHold(): void {
    const s = this.session;
    if (!s || s.phase !== 'hold') return;
    this.stopHold();
    Audio.sfx('hangup');
    const def = s.def;
    const scripted = s.scripted && !this.rt.state.flags[`call_done:${def.id}`];
    if (scripted) this.scriptCallPending = def.id;
    else this.pendingAmbient = null;
    this.rt.effect({ flags: { [`hungup_${def.id}`]: true }, stress: 3 });
    if (this.callTimer) window.clearInterval(this.callTimer);
    this.callTimer = null;
    this.session = null;
    this.elapsed = 0;
    this.rt.toast(t('Ligne coupée', 'Line dropped'), t(`${def.from} a raccroché après ${HOLD_LIMIT} s d’attente.`, `${def.from} hung up after ${HOLD_LIMIT} s on hold.`), 'warning');
    this.renderTabs();
    this.render();
    this.updateHoldBar();
    if (scripted) {
      // The story call stays in the queue and rings again after a short silence.
      window.setTimeout(() => {
        if (this.destroyed || this.session) return;
        this.startRinging(def.id, true);
      }, 4500);
    } else {
      this.scheduleAmbientRing();
    }
  }

  private resumeHold(): void {
    const s = this.session;
    if (!s || s.phase !== 'hold') return;
    this.stopHold();
    s.phase = 'active';
    Audio.sfx('lineon');
    this.renderTabs();
    this.render();
    this.updateHoldBar();
    this.resumeTimers();
  }

  /** Restart whatever was paused by hold, a modal or a transfer. */
  private resumeTimers(): void {
    const s = this.session;
    if (!s || s.phase !== 'active' || s.connecting) return;
    if (s.revealing && s.node) this.playNextLine(s.node);
    else if (s.pendingNext) this.schedulePendingNext();
    else if (s.choices && s.node) this.beginTimeout(s.node, true);
  }

  private updateHoldBar(): void {
    const s = this.session;
    const show = !!s && s.phase === 'hold' && this.tab !== 'appels';
    this.holdbar.classList.toggle('hidden', !show);
    if (!show || !s || s.phase !== 'hold') return;
    const untimed = !!this.rt.settings.untimedMode;
    const low = !untimed && s.holdLeft <= HOLD_WARN;
    const pct = untimed ? 100 : Math.max(0, Math.min(100, (s.holdLeft / HOLD_LIMIT) * 100));
    this.holdbar.innerHTML = '';
    this.holdbar.append(
      h('div', { class: `holdbar__dot ${low ? 'low' : ''}` }),
      h('div', { class: 'holdbar__txt' }, [
        h('div', { class: 'mono small amber', text: t('LIGNE 1 · 911 — EN ATTENTE', 'LINE 1 · 911 — ON HOLD') }),
        h('div', { class: 'holdbar__who', text: s.def.from }),
        h('div', { class: `patience ${low ? 'low' : ''}` }, [h('i', { 'data-hold-bar': '1', style: `width:${pct}%` })]),
      ]),
      h('div', { class: 'holdbar__time mono', 'data-hold-time': '1', text: untimed ? '∞' : this.formatTime(s.holdLeft) }),
      button(t('Reprendre', 'Resume'), 'small primary', () => {
        this.tab = 'appels';
        this.resumeHold();
      }),
    );
  }

  private transferCall(): void {
    const s = this.session;
    if (!s || s.phase !== 'active' || s.connecting) return;
    if (s.revealing) this.flushLines();
    if (s.phase !== 'active' || !this.session) return;
    this.clearCallLineTimer();
    if (this.timeoutTimer) window.clearInterval(this.timeoutTimer);
    this.timeoutTimer = null;
    const cancel = () => {
      this.closeModal();
      this.resumeTimers();
    };
    this.modal(
      t('Transférer l’appel 911', 'Transfer 911 call'),
      `${s.def.from} — ${s.def.number}`,
      h('div', {}, [
        h('p', { class: 'small dim', text: t('Choisissez le service. Le transfert retire l’appel 911 de votre ligne et clôt la communication sur le poste 04.', 'Choose the department. Transferring removes the 911 call from your line and closes the call at desk 04.') }),
        h('div', { class: 'xfer' }, [
          this.modalChoice(t('Pompiers — répartition incendie', 'Fire brigade — fire dispatch'), t('Incendie, fumée, odeur de gaz, accident', 'Fire, smoke, smell of gas, accident'), () => this.doTransfer('pompiers')),
          this.modalChoice(t('Police — répartition secteur nord', 'Police — north sector dispatch'), t('Danger, agression, personne disparue', 'Danger, assault, missing person'), () => this.doTransfer('police')),
          this.modalChoice(t('Ambulance — répartition médicale', 'Ambulance — medical dispatch'), t('Blessé, malaise, détresse vitale', 'Injury, fainting, life-threatening distress'), () => this.doTransfer('ambulance')),
          this.modalChoice(t('Superviseur de site — R. Kessler', 'Site supervisor — R. Kessler'), t('Incidents internes, consignes, hiérarchie', 'Internal incidents, instructions, chain of command'), () => this.doTransfer('kessler')),
          this.modalChoice(t('Cellule technique SUTURE', 'SUTURE technical unit'), t('Anomalies, ligne 0, défauts de la console 911', 'Anomalies, line 0, faults in the 911 console'), () => this.doTransfer('suture')),
        ]),
      ]),
      button(t('Annuler', 'Cancel'), 'ghost', cancel),
      cancel,
    );
  }

  private modalChoice(label: string, sub: string, onClick: () => void): HTMLElement {
    const b = h('button', { class: 'choice', type: 'button' }, [
      h('span', { class: 'txt', text: label }),
      h('span', { class: 'sub', text: sub }),
      h('span', { class: 'go', text: '→' }),
    ]);
    b.addEventListener('click', () => {
      Audio.sfx('click');
      this.closeModal();
      onClick();
    });
    return b;
  }

  private doTransfer(target: TransferTarget): void {
    const s = this.session;
    if (!s || s.phase !== 'active') return;
    const label = transferLabel(target);
    s.connecting = true;
    s.choices = null;
    s.revealing = false;
    s.pendingNext = null;
    s.timeoutLeft = 0;
    s.timeoutTotal = 0;
    s.transferTo = target;
    s.history.push({ who: 'systeme', name: t('SYSTÈME', 'SYSTEM'), text: t(`Transfert en cours — ${label}…`, `Transfer in progress — ${label}…`), at: this.elapsed });
    this.log.push(`${t('SYSTÈME', 'SYSTEM')}: ${t(`Transfert en cours — ${label}.`, `Transfer in progress — ${label}.`)}`);
    Audio.sfx('ringback');
    this.render();
    this.scrollCallBody();
    const token = this.callLineToken;
    if (this.transferTimer) window.clearTimeout(this.transferTimer);
    this.transferTimer = window.setTimeout(() => {
      this.transferTimer = null;
      if (this.destroyed || this.session !== s || this.callLineToken !== token || !s.connecting) return;
      s.connecting = false;
      s.transferred = true;
      s.outcome = 'transferred';
      s.phase = 'ended';
      s.ending = true;
      s.history.push({ who: 'systeme', name: t('SYSTÈME', 'SYSTEM'), text: t(`Appel transféré — ${label}.`, `Call transferred — ${label}.`), at: this.elapsed });
      this.log.push(`${t('SYSTÈME', 'SYSTEM')}: ${t(`Appel transféré — ${label}.`, `Call transferred — ${label}.`)}`);
      this.rt.effect({ flags: { [`transfer_${s.def.id}`]: true, [`transfer_${target}`]: true }, stress: -1 });
      this.renderTabs();
      this.render();
      this.scrollCallBody();
    }, Math.round(TRANSFER_TIME * 1000));
  }

  private confirmHangup(): void {
    const s = this.session;
    if (!s || s.phase === 'ringing' || s.connecting) return;
    this.clearCallLineTimer();
    if (this.timeoutTimer) window.clearInterval(this.timeoutTimer);
    this.timeoutTimer = null;
    if (this.holdTimer) {
      window.clearInterval(this.holdTimer);
      this.holdTimer = null;
    }
    const cancel = () => {
      this.closeModal();
      if (this.session?.phase === 'hold') {
        if (this.holdTimer) window.clearInterval(this.holdTimer);
        this.holdTimer = window.setInterval(() => this.tickHold(), 1000);
      } else {
        this.resumeTimers();
      }
    };
    this.modal(
      t('Raccrocher ?', 'Hang up?'),
      `${s.def.from} — ${s.def.number}`,
      h('div', {}, [
        h('p', {
          class: 'small dim',
          text: s.ending
            ? t('La communication est terminée. Clôturez l’appel pour enregistrer la fiche 911.', 'The call has ended. Close the call to file the 911 report.')
            : t('La communication sera interrompue. L’appel sera enregistré comme raccroché par l’opérateur 911 et la suite de l’échange sera perdue.', 'The call will be cut off. It will be recorded as hung up by the 911 operator and the rest of the exchange will be lost.'),
        }),
        h('div', { class: 'rep-summary' }, [
          h('div', {}, [h('span', { class: 'mono small', text: t('DURÉE', 'DURATION') }), h('strong', { text: this.formatTime(this.elapsed) })]),
          h('div', {}, [h('span', { class: 'mono small', text: t('LIGNE', 'LINE') }), h('strong', { text: s.phase === 'hold' ? t('En attente', 'On hold') : t('En ligne', 'On the line') })]),
        ]),
      ]),
      h('div', { class: 'btn-row', style: 'margin-top:10px' }, [
        button(t('Raccrocher', 'Hang up'), 'danger', () => {
          this.closeModal();
          this.hangup();
        }),
        button(t('Annuler', 'Cancel'), 'ghost', cancel),
      ]),
      cancel,
    );
  }

  private hangup(): void {
    const s = this.session;
    if (!s || s.phase === 'ringing') return;
    this.clearCallLineTimer();
    this.stopHold();
    if (this.timeoutTimer) window.clearInterval(this.timeoutTimer);
    this.timeoutTimer = null;
    if (this.transferTimer) window.clearTimeout(this.transferTimer);
    this.transferTimer = null;
    s.pendingNext = null;
    s.revealing = false;
    s.connecting = false;
    Audio.sfx('hangup');
    this.rt.effect({ flags: { [`hungup_${s.def.id}`]: true }, stress: 2 });
    s.outcome = 'operator';
    if (!s.ending) {
      s.history.push({ who: 'systeme', name: t('SYSTÈME', 'SYSTEM'), text: t('Vous raccrochez. La communication est coupée.', 'You hang up. The call is cut off.'), at: this.elapsed });
      this.log.push(`${t('SYSTÈME', 'SYSTEM')}: ${t('Vous raccrochez.', 'You hang up.')}`);
      this.finishCall();
    } else {
      s.phase = 'ended';
      this.render();
    }
  }

  private finishCall(): void {
    const s = this.session;
    if (!s) return;
    if (this.callTimer) window.clearInterval(this.callTimer);
    this.callTimer = null;
    if (this.timeoutTimer) window.clearInterval(this.timeoutTimer);
    this.timeoutTimer = null;
    this.clearCallLineTimer();
    this.stopHold();
    if (this.transferTimer) window.clearTimeout(this.transferTimer);
    this.transferTimer = null;
    s.pendingNext = null;
    s.revealing = false;
    const def = s.def;
    const minutes = 3 + Math.floor(Math.random() * 5);
    this.rt.state.flags[`call_done:${def.id}`] = true;
    this.rt.state.flags[`call_duration:${def.id}`] = this.elapsed;
    this.updateClock(minutes);
    this.rt.effect({ stress: def.tone === 'urgent' ? 2 : def.tone === 'impossible' ? 6 : 1 });
    this.pendingAmbient = null;
    let finished = false;
    const after = () => {
      if (finished) return;
      finished = true;
      this.session = null;
      this.elapsed = 0;
      this.rt.onCallFinished(def, true);
      this.rt.save(true);
      if (this.destroyed) return;
      this.renderTabs();
      this.render();
      this.updateHoldBar();
      this.scheduleAmbientRing();
    };
    if (def.requiresReport && !this.rt.state.reports.some((r) => r.callId === def.id)) {
      this.openReport(after);
    } else {
      this.rt.toast(t('Appel 911 clôturé', '911 call closed'), `${def.from} — ${clockString(this.rt.state.clock)}`);
      after();
    }
  }

  private openReport(after?: () => void): void {
    Audio.sfx('drawer');
    const s = this.session;
    const def = s?.def;
    if (!def) {
      after?.();
      return;
    }
    const existing = this.rt.state.reports.find((r) => r.callId === def.id);
    if (existing) {
      after?.();
      return;
    }
    const cats = ['Urgence médicale', 'Incendie / secours', 'Sécurité / police', 'Détresse psychologique', 'Non-urgence / renseignement', 'Anomalie technique', 'Autre'];
    const hint = def.reportHint ?? '';
    const odd = def.tone === 'odd' || def.tone === 'impossible';
    const medical = /médical|malaise|bless|détresse vitale|ambulance/i.test(hint);
    const fire = /gaz|incendie|explosion|fumée|secours|accident/i.test(hint);
    const police = /sécurité|police|agression|dispar|danger/i.test(hint);
    let category = odd
      ? 'Anomalie technique'
      : medical
        ? 'Urgence médicale'
        : fire
          ? 'Incendie / secours'
          : def.tone === 'urgent' || police
            ? 'Sécurité / police'
            : 'Non-urgence / renseignement';
    const catRow = h('div', { class: 'rep-cats', role: 'group', 'aria-label': t('Catégorie du rapport', 'Report category') });
    const catButtons: HTMLButtonElement[] = [];
    const selectCat = (c: string) => {
      category = c;
      catButtons.forEach((b) => b.classList.toggle('on', b.dataset.cat === c));
    };
    for (const c of cats) {
      const b = h('button', { class: `rep-cat ${c === category ? 'on' : ''}`, type: 'button', 'data-cat': c, text: reportCat(c) });
      b.addEventListener('click', () => {
        Audio.sfx('click');
        selectCat(c);
      });
      catButtons.push(b);
      catRow.appendChild(b);
    }
    const anomaly = h('input', { type: 'checkbox' }) as HTMLInputElement;
    const note = h('textarea', { placeholder: t('Note factuelle : heure, nature de l’urgence, adresse, action prise.', 'Factual note: time, nature of the emergency, address, action taken.') }) as HTMLTextAreaElement;
    const transferred = h('input', { type: 'checkbox' }) as HTMLInputElement;
    transferred.checked = !!this.session?.transferred;
    const outcomeTxt =
      s?.outcome === 'transferred'
        ? t(`Transféré — ${transferLabelOr(s.transferTo, 'service', 'department')}`, `Transferred — ${transferLabelOr(s.transferTo, 'service', 'department')}`)
        : s?.outcome === 'operator'
          ? t('Raccroché par l’opérateur 911', 'Hung up by the 911 operator')
          : s?.outcome === 'dropped'
            ? t('Correspondant raccroché', 'Caller hung up')
            : t('Terminé', 'Ended');
    const summary = h('div', { class: 'rep-summary' }, [
      h('div', {}, [
        h('span', { class: 'mono small', text: t('APPEL 911', '911 CALL') }),
        h('strong', { text: def.from }),
        h('div', { class: 'small faint', text: `${def.number} — ${def.label ?? t('APPEL 911', '911 CALL')}` }),
      ]),
      h('div', {}, [
        h('span', { class: 'mono small', text: t('DURÉE', 'DURATION') }),
        h('strong', { text: this.formatTime(this.elapsed) }),
        h('div', { class: 'small faint', text: outcomeTxt }),
      ]),
    ]);
    const body = h('div', {}, [
      summary,
      hint
        ? h('div', { class: 'anomaly-note' }, [h('strong', { text: t('Fiche de prise d’appel 911. ', '911 call intake form. ') }), h('span', { text: hint })])
        : null,
      h('div', { class: 'field' }, [h('label', { text: t('Catégorie', 'Category') }), catRow]),
      h('label', { class: 'check' }, [anomaly, h('span', { text: t('Signaler une anomalie (incohérence, voix, numéro impossible)', 'Report an anomaly (inconsistency, voice, impossible number)') })]),
      h('label', { class: 'check' }, [transferred, h('span', { text: t('Appel transféré à un service (secours, superviseur, technique)', 'Call transferred to a department (emergency services, supervisor, technical)') })]),
      h('div', { class: 'field', style: 'margin-top:8px' }, [h('label', { text: t('Note d’appel', 'Call note') }), note]),
      h('p', {
        class: 'small faint',
        style: 'margin:-6px 0 8px;line-height:1.45',
        text: t('Un rapport incomplet peut être « corrigé » automatiquement par le système. Rédigez ce que vous avez réellement entendu.', 'An incomplete report may be “corrected” automatically by the system. Write down what you actually heard.'),
      }),
      h('p', { class: 'mono small', style: 'margin-top:8px;color:#5c6a66', text: t('Fiche 911 — AT-44-08 / SUTURE', '911 report — AT-44-08 / SUTURE') }),
    ]);
    this.modal(
      t('Fiche 911 — rapport d’appel', '911 report — call report'),
      `${def.from} — ${def.number}`,
      body,
      h('div', { class: 'btn-row', style: 'margin-top:12px' }, [
        button(t('Transmettre', 'Submit'), 'primary', () => {
          const rec: ReportRecord = {
            id: `R${Date.now().toString(36)}`,
            callId: def.id,
            night: this.rt.state.night,
            clock: clockString(this.rt.state.clock),
            category,
            anomaly: anomaly.checked,
            transferred: transferred.checked,
            note: note.value.trim() || (anomaly.checked ? t('Anomalie signalée sans commentaire.', 'Anomaly reported without comment.') : t('Rapport standard, sans observation.', 'Standard report, no observation.')),
          };
          this.rt.state.reports.push(rec);
          if (anomaly.checked && odd) this.rt.state.flags.report_true = Number(this.rt.state.flags.report_true ?? 0) + 1;
          if (anomaly.checked && !odd) this.rt.state.flags.false_alarm = Number(this.rt.state.flags.false_alarm ?? 0) + 1;
          if (!anomaly.checked && odd) this.rt.state.flags.hidden_anomaly = Number(this.rt.state.flags.hidden_anomaly ?? 0) + 1;
          if (note.value.trim().length > 25) this.rt.state.flags.careful_reporter = Number(this.rt.state.flags.careful_reporter ?? 0) + 1;
          if (odd || def.id === 'n1_c08') this.rt.state.flags.line0_reported = true;
          this.rt.effect({ flags: { [`reported:${def.id}`]: true }, stress: -2 });
          this.rt.save(true);
          this.closeModal();
          Audio.consoleBeep('ok');
          this.rt.toast(t('Fiche 911 transmise', '911 report submitted'), t(`AT-44-08 / ${rec.clock} — archivée.`, `AT-44-08 / ${rec.clock} — archived.`));
          after?.();
        }),
        button(t('Plus tard', 'Later'), 'ghost', () => {
          this.closeModal();
          after?.();
        }),
      ]),
      () => after?.(),
    );
    note.focus();
  }

  private modal(title: string, subtitle: string, body: HTMLElement, footer?: HTMLElement, onDismiss?: () => void): HTMLElement {
    this.closeModal();
    const foot = h('div', { class: 'modal__foot' });
    if (footer) foot.appendChild(footer);
    const modal = h('div', { class: 'modal' }, [
      h('div', { class: 'modal__head' }, [h('div', {}, [h('h3', { text: title }), h('div', { class: 'sub', text: subtitle })])]),
      h('div', { class: 'modal__body' }, [body]),
      foot,
    ]);
    const layer = h('div', { class: 'modal-layer', 'data-modal': '1' }, [modal]);
    layer.addEventListener('click', (e) => {
      if (e.target === layer) {
        this.closeModal();
        onDismiss?.();
      }
    });
    this.el.appendChild(layer);
    return layer;
  }

  private closeModal(): void {
    this.el.querySelectorAll('.modal-layer').forEach((m) => m.remove());
  }

  // ── lines ────────────────────────────────────────────────────────────────

  private renderLines(panel: HTMLElement): void {
    const state = this.rt.state;
    const lines = MONITOR_LINES.filter((l) => l.night <= state.night && (!l.requires || state.flags[l.requires]));
    panel.appendChild(
      h('div', { style: 'max-width:1100px;margin:0 auto 14px;display:flex;justify-content:space-between;gap:12px;align-items:flex-end;flex-wrap:wrap' }, [
        h('div', {}, [
          h('div', { class: 'mono', text: t('BANC DE SURVEILLANCE', 'MONITORING DESK') }),
          h('div', { class: 'small dim', text: t('Écoute discrète des lignes actives. Certaines conversations ne sont pas destinées à être entendues.', 'Quiet listening on active lines. Some conversations are not meant to be heard.') }),
        ]),
        h('div', { style: 'display:flex;gap:10px;align-items:center;flex-wrap:wrap' }, [
          h('div', { class: 'stamp', text: t(`${lines.length} LIGNES ACTIVES`, `${lines.length} ACTIVE LINES`) }),
          button(state.night >= 2 ? t('BALAYER LES FRÉQUENCES', 'SCAN FREQUENCIES') : t('BALAYAGE VERROUILLÉ', 'SCAN LOCKED'), state.night >= 2 ? 'ghost small' : 'ghost small', () => {
            if (state.night < 2) {
              this.rt.toast(t('Balayage verrouillé', 'Scan locked'), t('Le banc d’écoute sera accessible à la deuxième nuit.', 'The listening desk becomes available on the second night.'), 'warning');
              return;
            }
            if (state.flags.signal_found) {
              this.rt.toast(t('Signal déjà capté', 'Signal already captured'), t('La ligne qui respire est notée dans le carnet.', 'The breathing line is written in your notebook.'), 'info');
              return;
            }
            this.rt.openSignal();
          }),
        ]),
      ]),
    );
    const grid = h('div', { class: 'lines-grid' });
    for (const l of lines) {
      const heard = !!state.flags[`heard_line:${l.id}`];
      const selected = this.selectedLine === l.id;
      const card = h('button', { class: `linecard ${selected ? 'on' : ''}`, type: 'button' }, [
        h('div', { class: 'lh' }, [
          h('span', { class: 'ln', text: l.label }),
          h('span', { class: 'wave' }, Array.from({ length: 6 }, (_, i) => h('i', { style: `animation-delay:${i * 0.13}s` }))),
        ]),
        h('div', { class: 'ld', text: l.note }),
        h('div', { class: 'mono small', style: 'color:#5c6a66', text: heard ? t('ÉCOUTÉE', 'LISTENED') : t('EN DIRECT', 'LIVE') }),
      ]);
      card.addEventListener('click', () => {
        Audio.sfx('click');
        this.selectedLine = l.id;
        this.render();
      });
      grid.appendChild(card);
    }
    panel.appendChild(grid);
    if (!this.selectedLine) return;
    const def = MONITOR_LINES.find((l) => l.id === this.selectedLine);
    if (!def) return;
    const state2 = this.rt.state;
    const heard = !!state2.flags[`heard_line:${def.id}`];
    const monitor = h('div', { class: 'monitor' });
    monitor.appendChild(
      h('div', { class: 'monitor__head' }, [
        h('div', {}, [h('div', { class: 'mono', text: def.label }), h('div', { class: 'small faint', text: def.note })]),
        h('div', { class: 'wave' }, Array.from({ length: 10 }, (_, i) => h('i', { style: `animation-delay:${i * 0.08}s` }))),
      ]),
    );
    const body = h('div', { class: 'monitor__body' });
    monitor.appendChild(body);
    const foot = h('div', { class: 'monitor__foot' });
    monitor.appendChild(foot);
    panel.appendChild(monitor);
    const revealAll = () => {
      body.innerHTML = '';
      def.transcript.forEach((line) => {
        const cls = line.who === 'systeme' ? 'systeme' : line.who === 'voix' ? 'voix' : '';
        body.appendChild(
          h('div', { class: `tline ${cls}` }, [
            h('div', { class: 'who', text: line.who === 'systeme' ? t('SYSTÈME', 'SYSTEM') : line.who === 'vous' ? t('VOUS', 'YOU') : t('INTERLOCUTEUR', 'SPEAKER') }),
            h('div', { class: 'txt', text: line.text }),
          ]),
        );
        Audio.blip(line.who);
      });
      const state3 = this.rt.state;
      if (!state3.lines.includes(def.id)) state3.lines.push(def.id);
      if (!heard) {
        state3.flags[`heard_line:${def.id}`] = true;
        this.rt.effect({ clue: def.clue, stress: def.clue ? 3 : 0 });
        this.rt.toast(t('Écoute terminée', 'Listening finished'), def.clue ? t('Une information a été ajoutée à votre carnet.', 'A piece of information was added to your notebook.') : t('Rien de notable.', 'Nothing notable.'), def.clue ? 'clue' : 'info');
        this.rt.save(true);
      }
      this.rt.onGoalMaybeDone();
    };
    if (heard) {
      revealAll();
      foot.appendChild(h('span', { class: 'mono small', text: t('ÉCOUTE ARCHIVÉE', 'LISTENING ARCHIVED') }));
    } else {
      const start = button(t('Écouter la ligne', 'Listen to the line'), 'primary', () => {
        if (this.lineTimer) window.clearInterval(this.lineTimer);
        body.innerHTML = '';
        this.lineReveal = 0;
        start.disabled = true;
        this.lineTimer = window.setInterval(() => {
          if (this.lineReveal >= def.transcript.length) {
            if (this.lineTimer) window.clearInterval(this.lineTimer);
            revealAll();
            return;
          }
          const line = def.transcript[this.lineReveal++];
          body.appendChild(
            h('div', { class: `tline ${line.who === 'systeme' ? 'systeme' : ''}` }, [
              h('div', { class: 'who', text: line.who === 'systeme' ? t('SYSTÈME', 'SYSTEM') : t('INTERLOCUTEUR', 'SPEAKER') }),
              h('div', { class: 'txt', text: line.text }),
            ]),
          );
          Audio.blip(line.who);
          body.scrollTop = body.scrollHeight;
        }, 1500);
      });
      foot.appendChild(start);
      foot.appendChild(h('span', { class: 'mono small', style: 'align-self:center;color:#5c6a66', text: t('SIGNAL EN DIRECT', 'LIVE SIGNAL') }));
    }
    foot.appendChild(button(t('Voir les archives', 'Open archives'), 'ghost small', () => this.switchTab('archives')));
  }

  // ── archives ─────────────────────────────────────────────────────────────

  private renderArchives(panel: HTMLElement): void {
    const state = this.rt.state;
    const recs = Object.values(RECORDINGS)
      .filter((r) => r.night <= state.night && (!r.requires || state.flags[r.requires]))
      .sort((a, b) => (a.date < b.date ? 1 : -1));
    const wrap = h('div', { class: 'archwrap' });
    const list = h('div', { class: 'reclist' });
    list.appendChild(
      h('div', { class: 'queue__head' }, [h('span', { text: t('Bandes disponibles', 'Available tapes') }), h('span', { class: 'mono small', text: String(recs.length) })]),
    );
    for (const r of recs) {
      const heard = !!state.flags[`heard_rec:${r.id}`];
      const sel = this.selectedRec === r.id;
      const row = h('button', { class: `rec ${sel ? 'on' : ''}`, type: 'button' }, [
        h('div', { class: 'rt', text: r.title }),
        h('div', { class: 'rm', text: `${r.date} • ${r.duration} • ${r.source}` }),
        h('div', { class: 'lock', text: heard ? t('ÉCOUTÉE', 'LISTENED') : t('NON ÉCOUTÉE', 'UNPLAYED') }),
      ]);
      row.addEventListener('click', () => {
        Audio.sfx('click');
        this.selectedRec = r.id;
        this.compareRec = null;
        this.render();
      });
      list.appendChild(row);
    }
    if (!recs.length) list.appendChild(h('div', { class: 'queue__empty', text: t('Aucune bande indexée pour cette nuit.', 'No tape indexed for this night.') }));
    wrap.appendChild(list);

    const play = h('div', { class: 'playwrap' });
    if (!this.selectedRec) {
      play.appendChild(
        h('div', { class: 'callwait' }, [
          h('div', { class: 'mono', text: t('ARCHIVES VOCALES', 'VOICE ARCHIVES') }),
          h('div', { class: 'big', text: t('Sélectionnez une bande.', 'Select a tape.') }),
          h('div', { class: 'small dim', text: t('Les enregistrements peuvent être comparés. Les voix ne sont pas toujours celles du locuteur.', 'Recordings can be compared. Voices are not always the speaker’s own.') }),
        ]),
      );
    } else {
      const def = RECORDINGS[this.selectedRec];
      if (!def) {
        play.appendChild(h('div', { class: 'callwait' }, [h('div', { class: 'big', text: t('Bande corrompue.', 'Corrupted tape.') })]));
      } else {
        this.renderPlayer(play, def);
      }
    }
    wrap.appendChild(play);
    panel.appendChild(wrap);
  }

  private renderPlayer(parent: HTMLElement, def: RecordingDef): void {
    const state = this.rt.state;
    parent.appendChild(
      h('div', { class: 'playhead' }, [
        h('div', { class: 'mono small', text: `${def.date} • ${def.time} • ${def.source}` }),
        h('div', { class: 'display', style: 'font-size:1.25rem;margin-top:2px', text: def.title }),
        def.note ? h('div', { class: 'small faint', style: 'margin-top:4px', text: def.note }) : null,
      ]),
    );
    const barFill = h('i', {});
    const timeEl = h('span', { class: 'time', text: '00:00' });
    const player = h('div', { class: 'player' }, [button(t('Lire', 'Play'), 'small', () => startPlayback()), h('div', { class: 'bar' }, [barFill]), timeEl]);
    parent.appendChild(player);
    const list = h('div', { class: 'reclines' });
    parent.appendChild(list);
    const foot = h('div', { class: 'monitor__foot' });
    parent.appendChild(foot);

    const heardBefore = !!state.flags[`heard_rec:${def.id}`];
    def.lines.forEach((l) => {
      list.appendChild(this.recLine(l.t, l.who, l.text, heardBefore));
    });
    if (heardBefore) this.applyRecordingClue(def);
    const startPlayback = () => {
      if (this.recTimer) window.clearInterval(this.recTimer);
      const rows = Array.from(list.querySelectorAll('.recline'));
      rows.forEach((r) => r.classList.remove('heard'));
      let i = 0;
      barFill.style.width = '0%';
      this.recTimer = window.setInterval(() => {
        if (i >= rows.length) {
          if (this.recTimer) window.clearInterval(this.recTimer);
          barFill.style.width = '100%';
          this.applyRecordingClue(def);
          this.rt.onGoalMaybeDone();
          return;
        }
        rows[i].classList.add('heard');
        const pct = ((i + 1) / rows.length) * 100;
        barFill.style.width = `${pct}%`;
        timeEl.textContent = def.lines[i]?.t ?? '';
        Audio.blip(def.lines[i]?.who === 'vous' ? 'vous' : 'appelant');
        const row = rows[i] as HTMLElement | undefined;
        if (row && typeof row.scrollIntoView === 'function') row.scrollIntoView({ block: 'nearest' });
        i++;
      }, 1300);
    };
    if (!heardBefore) foot.appendChild(button(t('Lire la bande', 'Play tape'), 'primary', () => startPlayback()));
    else foot.appendChild(h('span', { class: 'mono small', style: 'align-self:center', text: t('BANDE DÉJÀ ÉCOUTÉE', 'TAPE ALREADY PLAYED') }));
    foot.appendChild(button(t('Comparer', 'Compare'), 'ghost small', () => this.openCompare(def.id)));
    if (heardBefore && def.clue) foot.appendChild(h('span', { class: 'tag teal', text: t('INDICE', 'CLUE') }));
  }

  private recLine(t: string, who: string, text: string, heard: boolean): HTMLElement {
    return h('div', { class: `recline ${heard ? 'heard' : ''}` }, [
      h('div', { class: 't', text: t }),
      h('div', {}, [h('div', { class: 'w', text: who }), h('div', { class: 'x', text })]),
    ]);
  }

  private applyRecordingClue(def: RecordingDef): void {
    const state = this.rt.state;
    if (state.flags[`heard_rec:${def.id}`]) return;
    state.flags[`heard_rec:${def.id}`] = true;
    if (!state.recordings.includes(def.id)) state.recordings.push(def.id);
    this.rt.effect({ clue: def.clue, stress: def.clue ? 3 : 1 });
    if (def.clue) this.rt.toast(t('Indice découvert', 'Clue discovered'), def.title, 'clue');
    this.rt.save(true);
  }

  private openDeduction(): void {
    const state = this.rt.state;
    const owned = state.clues.map((id) => CLUES[id]).filter(Boolean);
    if (owned.length < 2) {
      this.rt.toast(t('Recoupement impossible', 'Cannot cross-check'), t('Il faut au moins deux indices dans le carnet.', 'You need at least two clues in the notebook.'), 'warning');
      return;
    }
    const selectA = h('select', { class: 'field', 'aria-label': t('Premier indice', 'First clue') }) as HTMLSelectElement;
    const selectB = h('select', { class: 'field', 'aria-label': t('Second indice', 'Second clue') }) as HTMLSelectElement;
    for (const clue of owned) {
      selectA.appendChild(h('option', { value: clue.id, text: clue.title }) as HTMLOptionElement);
      selectB.appendChild(h('option', { value: clue.id, text: clue.title }) as HTMLOptionElement);
    }
    selectB.selectedIndex = 1;
    this.modal(
      t('Recouper deux indices', 'Cross-check two clues'),
      t('Croisez deux informations du carnet', 'Cross two pieces of information from the notebook'),
      h('div', {}, [
        h('p', {
          class: 'small dim',
          text: t('Un recoupement ne crée pas un nouvel indice. Il montre ce que deux informations disent ensemble. Certaines combinaisons ne donnent rien.', 'A cross-check does not create a new clue. It shows what two pieces of information say together. Some combinations yield nothing.'),
        }),
        h('label', { class: 'field' }, [h('span', { text: t('Premier indice', 'First clue') }), selectA]),
        h('label', { class: 'field' }, [h('span', { text: t('Second indice', 'Second clue') }), selectB]),
      ]),
      h('div', { class: 'btn-row', style: 'margin-top:10px' }, [
        button(t('Recouper', 'Cross-check'), 'primary', () => {
          const deduction = findDeduction(selectA.value, selectB.value, state);
          this.closeModal();
          if (!deduction) {
            this.rt.toast(t('Aucun lien net', 'No clear link'), t('Ces deux informations ne se répondent pas encore.', 'These two pieces of information do not answer each other yet.'), 'info');
            return;
          }
          const key = `deduction:${deduction.id}`;
          if (state.flags[key]) {
            this.modal(
              deduction.title,
              t('Recoupement déjà établi', 'Cross-check already made'),
              h('p', { class: 'small', text: deduction.text }),
              h('div', { class: 'btn-row' }, [button(t('Fermer', 'Close'), 'ghost', () => this.closeModal())]),
            );
            return;
          }
          this.rt.effect({
            flags: { [key]: true },
            note: getLocale() === 'en' ? `Deduction — ${deduction.title}: ${deduction.text}` : `Déduction — ${deduction.title} : ${deduction.text}`,
            stress: deduction.stress ?? 2,
          });
          this.rt.toast(t('Recoupement établi', 'Cross-check made'), deduction.title, 'clue');
          this.rt.save(true);
          this.render();
        }),
        button(t('Annuler', 'Cancel'), 'ghost', () => this.closeModal()),
      ]),
    );
  }

  private openCompare(baseId: string): void {
    const state = this.rt.state;
    const others = Object.values(RECORDINGS).filter(
      (r) => r.id !== baseId && r.night <= state.night && (!r.requires || state.flags[r.requires]) && !!state.flags[`heard_rec:${r.id}`],
    );
    if (!others.length) {
      this.rt.toast(t('Comparaison impossible', 'Cannot compare'), t('Il faut avoir écouté au moins une autre bande.', 'You must have played at least one other tape.'), 'warning');
      return;
    }
    const select = h('select', { class: 'field', 'aria-label': t('Seconde bande', 'Second tape') }) as HTMLSelectElement;
    for (const r of others) select.appendChild(h('option', { value: r.id, text: `${r.date} — ${r.title}` }) as HTMLOptionElement);
    this.modal(
      t('Comparer deux enregistrements', 'Compare two recordings'),
      t('Écart temporel et différences de transcription', 'Time gap and transcription differences'),
      h('div', {}, [
        h('p', { class: 'small dim', text: t('Choisissez la seconde bande. La comparaison se fait sur les transcriptions automatiques, pas sur l’audio.', 'Choose the second tape. The comparison uses automatic transcripts, not audio.') }),
        h('label', { class: 'field' }, [h('span', { text: t('Seconde bande', 'Second tape') }), select]),
      ]),
      h('div', { class: 'btn-row', style: 'margin-top:10px' }, [
        button(t('Comparer', 'Compare'), 'primary', () => {
          this.closeModal();
          this.showDiff(baseId, select.value);
        }),
        button(t('Annuler', 'Cancel'), 'ghost', () => this.closeModal()),
      ]),
    );
  }

  private showDiff(aId: string, bId: string): void {
    const a = RECORDINGS[aId];
    const b = RECORDINGS[bId];
    if (!a || !b) return;
    const pairs = COMPARE_PAIRS.find((p) => (p.a === aId && p.b === bId) || (p.a === bId && p.b === aId));
    const diff = h('div', { class: 'compare' });
    const left = h('div', {});
    const right = h('div', {});
    const max = Math.max(a.lines.length, b.lines.length);
    for (let i = 0; i < max; i++) {
      const la = a.lines[i];
      const lb = b.lines[i];
      const same = la?.text === lb?.text;
      left.appendChild(h('div', { class: 'recline heard', style: same ? '' : 'background:rgba(194,87,76,.08)' }, [
        h('div', { class: 't', text: la?.t ?? '' }),
        h('div', { class: 'x', text: la?.text ?? '—' }),
      ]));
      right.appendChild(h('div', { class: 'recline heard', style: same ? '' : 'background:rgba(194,87,76,.08)' }, [
        h('div', { class: 't', text: lb?.t ?? '' }),
        h('div', { class: 'x', text: lb?.text ?? '—' }),
      ]));
    }
    diff.append(left, right);
    this.modal(
      t('Comparaison de bandes', 'Tape comparison'),
      `${a.date} — ${a.title} / ${b.date} — ${b.title}`,
      h('div', {}, [
        h('div', { class: 'mono small', style: 'margin-bottom:8px', text: `${a.duration} vs ${b.duration}` }),
        diff,
        pairs ? h('p', { class: 'small dim', style: 'margin-top:10px', text: pairs.note }) : null,
      ]),
      h('div', {}, []),
    );
    if (pairs?.clue) {
      this.rt.effect({ clue: pairs.clue, stress: 4 });
      this.rt.toast(t('Indice découvert', 'Clue discovered'), pairs.note, 'clue');
      this.rt.save(true);
    }
    this.rt.onGoalMaybeDone();
  }

  // ── computer ─────────────────────────────────────────────────────────────

  private renderComputer(panel: HTMLElement): void {
    const os = h('div', { class: 'os' });
    os.appendChild(
      h('div', { class: 'os__bar' }, [
        h('span', { class: 'dotr' }),
        h('span', { text: t('SUTURE — TERMINAL DE POSTE', 'SUTURE — DESK TERMINAL') }),
        h('span', { class: 'spacer' }),
        h('span', { text: `${t('POSTE 04', 'DESK 04')} / ${clockString(this.rt.state.clock)}` }),
      ]),
    );
    const apps = h('div', { class: 'apps' });
    APPS.forEach((a, i) => {
      const b = h('button', { class: `app ${this.computerApp === a.key ? 'on' : ''}`, type: 'button' }, [
        h('span', { class: 'n', text: String(i + 1).padStart(2, '0') }),
        h('span', { text: t(a.label, APP_LABELS_EN[a.key]) }),
      ]);
      b.addEventListener('click', () => {
        Audio.sfx('click');
        this.computerApp = a.key;
        this.selectedDoc = null;
        this.render();
      });
      apps.appendChild(b);
    });
    const main = h('div', { class: 'os__main' });
    os.append(h('div', { class: 'os__body' }, [apps, main]));
    panel.appendChild(os);
    switch (this.computerApp) {
      case 'dossiers':
      case 'archives':
      case 'rh':
      case 'technique':
        this.renderDocs(main, this.computerApp);
        break;
      case 'appelants':
        this.renderCallers(main);
        break;
      case 'appels':
        this.renderCallHistory(main);
        break;
      case 'messages':
        this.renderMails(main);
        break;
      case 'rapports':
        this.renderReports(main);
        break;
    }
  }

  private renderDocs(main: HTMLElement, folder: string): void {
    const state = this.rt.state;
    if (this.selectedDoc) {
      const doc = DOCS[this.selectedDoc];
      if (doc && state.flags[`doc_lost:${doc.id}`]) {
        main.appendChild(
          h('div', { class: 'queue__empty', text: t('Ce document a disparu des archives. La silhouette est passée par là.', 'This document has vanished from the archives. The figure came through here.') }),
        );
        const back = h('button', { class: 'mono small doc-back', type: 'button', text: t('← RETOUR AU DOSSIER', '← BACK TO FILE') });
        back.addEventListener('click', () => {
          this.selectedDoc = null;
          this.render();
        });
        main.appendChild(back);
        return;
      }
      if (doc) {
        const back = h('button', { class: 'mono small doc-back', type: 'button', text: t('← RETOUR AU DOSSIER', '← BACK TO FILE') });
        back.addEventListener('click', () => {
          this.selectedDoc = null;
          this.render();
        });
        main.appendChild(h('div', { class: 'oshead' }, [back, h('span', { class: 'mono small', text: folder.toUpperCase() })]));
        const view = h('div', { class: 'docview' }, [h('h2', { text: doc.title }), h('div', { class: 'dmeta', text: `${doc.date ?? ''} • ${doc.folder.toUpperCase()}` })]);
        const body = h('div', {});
        body.innerHTML = richText(doc.body);
        view.appendChild(body);
        main.appendChild(view);
        this.rt.readDoc(doc.id);
        return;
      }
      main.appendChild(h('div', { class: 'oshead' }, [h('h3', { text: t('Retour', 'Back') }), h('span', { class: 'mono small', text: folder })]));
      return;
    }
    main.appendChild(
      h('div', { class: 'oshead' }, [
        h('h3', { text: folder === 'dossiers' ? t('Dossiers d’exploitation', 'Operating files') : folder === 'archives' ? t('Archives numérisées', 'Digitised archives') : folder === 'rh' ? t('Ressources humaines', 'Human resources') : t('Maintenance / technique', 'Maintenance / technical') }),
        h('span', { class: 'mono small', text: t(`NIVEAU D’ACCÈS ${folder === 'rh' ? '2' : folder === 'technique' ? '3' : '1'}`, `ACCESS LEVEL ${folder === 'rh' ? '2' : folder === 'technique' ? '3' : '1'}`) }),
      ]),
    );
    const files = h('div', { class: 'files' });
    const docs = Object.values(DOCS).filter((d) => {
      if (d.folder !== folder) return false;
      if (d.night > state.night) return false;
      if (d.requires && !state.flags[d.requires]) return false;
      if (state.flags[`doc_lost:${d.id}`]) return false;
      return true;
    });
    if (!docs.length) files.appendChild(h('div', { class: 'queue__empty', text: t('Aucun document disponible à ce niveau d’accès.', 'No document available at this access level.') }));
    for (const d of docs) {
      const read = !!state.flags[`doc_read:${d.id}`];
      const f = h('button', { class: 'file', type: 'button' }, [
        h('span', { class: 'ico', text: d.secret ? '†' : 'DOC' }),
        h('span', {}, [h('span', { text: d.title }), h('small', { text: `${read ? t('LU', 'READ') : t('NON LU', 'UNREAD')}${d.secret ? ` • ${t('RESTREINT', 'RESTRICTED')}` : ''}` })]),
      ]);
      f.addEventListener('click', () => {
        Audio.sfx('paper');
        this.selectedDoc = d.id;
        this.render();
      });
      files.appendChild(f);
    }
    main.appendChild(files);
  }

  private renderCallers(main: HTMLElement): void {
    main.appendChild(h('div', { class: 'oshead' }, [h('h3', { text: t('Base appelants 911', '911 caller database') }), h('span', { class: 'mono small', text: t('EXTRAIT LOCAL', 'LOCAL EXTRACT') })]));
    const input = h('input', { placeholder: t('Rechercher un nom, un numéro, une adresse…', 'Search a name, number or address…'), value: this.search }) as HTMLInputElement;
    const search = h('div', { class: 'search' }, [input]);
    input.addEventListener('input', () => {
      this.search = input.value;
      this.renderCallersList(list);
    });
    main.appendChild(search);
    const list = h('div', { class: 'people' });
    main.appendChild(list);
    this.renderCallersList(list);
  }

  private renderCallersList(list: HTMLElement): void {
    const state = this.rt.state;
    list.innerHTML = '';
    const done = Object.keys(state.flags)
      .filter((k) => k.startsWith('call_done:'))
      .map((k) => CALLS[k.replace('call_done:', '')])
      .filter((c): c is CallDef => !!c);
    const seen = new Set<string>();
    const q = this.search.toLowerCase();
    for (const c of done) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      if (q && !`${c.from} ${c.number} ${c.label ?? ''}`.toLowerCase().includes(q)) continue;
      const row = h('div', { class: 'person' }, [
        h('div', {}, [
          h('div', { class: 'pn', text: c.from }),
          h('div', { class: 'pr', text: `${c.number} — ${c.label ?? t('APPEL 911', '911 CALL')}` }),
          h('div', { class: 'small faint', style: 'margin-top:4px', text: this.callerNote(c.id) }),
        ]),
        h('span', { class: 'st active', text: t('FICHE', 'REPORT') }),
      ]);
      list.appendChild(row);
    }
    if (!list.childElementCount) list.appendChild(h('div', { class: 'queue__empty', text: t('Aucun appelant enregistré. Les fiches se créent à la clôture des appels.', 'No caller recorded. Reports are created when calls close.') }));
  }

  private callerNote(callId: string): string {
    const reports = this.rt.state.reports.filter((r) => r.callId === callId);
    if (!reports.length) return t('Pas de rapport associé.', 'No linked report.');
    return reports.map((r) => `${r.clock} — ${reportCat(r.category)}${r.anomaly ? ` • ${t('ANOMALIE', 'ANOMALY')}` : ''}`).join(' / ');
  }

  private renderCallHistory(main: HTMLElement): void {
    main.appendChild(h('div', { class: 'oshead' }, [h('h3', { text: t('Historique des appels 911', '911 call history') }), h('span', { class: 'mono small', text: `${t('NUIT', 'NIGHT')} ${this.rt.state.night}` })]));
    const done = Object.keys(this.rt.state.flags)
      .filter((k) => k.startsWith('call_done:'))
      .map((k) => k.replace('call_done:', ''));
    const table = h('table', { class: 'reports-table' }, [
      h('thead', {}, [h('tr', {}, [h('th', { text: t('Heure', 'Time') }), h('th', { text: t('Appelant', 'Caller') }), h('th', { text: t('Durée', 'Duration') }), h('th', { text: t('Fiche 911', '911 report') })])]),
    ]);
    const tbody = h('tbody', {});
    for (const id of done) {
      const c = CALLS[id];
      if (!c) continue;
      const rep = this.rt.state.reports.find((r) => r.callId === id);
      const dur = Number(this.rt.state.flags[`call_duration:${id}`] ?? 0);
      tbody.appendChild(
        h('tr', {}, [
          h('td', { text: rep?.clock ?? '—' }),
          h('td', { text: c.from }),
          h('td', { text: dur ? this.formatTime(dur) : '—' }),
          h('td', { text: rep ? (rep.anomaly ? t('ANOMALIE', 'ANOMALY') : t('STANDARD', 'STANDARD')) : t('NON REQUIS', 'NOT REQUIRED') }),
        ]),
      );
    }
    if (!tbody.childElementCount) tbody.appendChild(h('tr', {}, [h('td', { colspan: '4', class: 'faint small', text: t('Aucun appel traité.', 'No call handled.') })]));
    table.appendChild(tbody);
    main.appendChild(table);
  }

  private renderMails(main: HTMLElement): void {
    main.appendChild(h('div', { class: 'oshead' }, [h('h3', { text: t('Messagerie interne', 'Internal messages') }), h('span', { class: 'mono small', text: 'SUTURE / BELLGRAVE' })]));
    const mails = Object.values(MAILS).filter((m) => m.night <= this.rt.state.night && (!m.requires || this.rt.state.flags[m.requires]));
    const list = h('div', { class: 'mails' });
    for (const m of mails) {
      const read = !!this.rt.state.flags[`mail_read:${m.id}`];
      const row = h('button', { class: `mail ${!read ? 'convo' : ''}`, type: 'button' }, [
        h('span', { class: 'from', text: m.from }),
        h('span', { class: 'subj', text: m.subject }),
        h('span', { class: 'date', text: m.date }),
      ]);
      row.addEventListener('click', () => {
        Audio.sfx('paper');
        this.openMail(m);
      });
      list.appendChild(row);
    }
    if (!mails.length) list.appendChild(h('div', { class: 'queue__empty', text: t('Aucun message.', 'No messages.') }));
    main.appendChild(list);
  }

  private openMail(mail: (typeof MAILS)[string]): void {
    this.rt.state.flags[`mail_read:${mail.id}`] = true;
    const body = h('div', { class: 'docview' }, [
      h('h2', { text: mail.subject }),
      h('div', { class: 'dmeta', text: `${t('DE', 'FROM')} ${mail.from.toUpperCase()} • ${t('À', 'TO')} ${mail.to.toUpperCase()} • ${mail.date}` }),
    ]);
    const content = h('div', {});
    content.innerHTML = richText(mail.body);
    body.appendChild(content);
    this.modal(mail.subject, `${mail.from} — ${mail.date}`, body, button(t('Fermer', 'Close'), 'ghost', () => this.closeModal()));
    this.rt.effect({ clue: mail.clue });
    this.rt.onGoalMaybeDone();
  }

  private renderReports(main: HTMLElement): void {
    main.appendChild(h('div', { class: 'oshead' }, [h('h3', { text: t('Fiches 911 transmises', 'Submitted 911 reports') }), h('span', { class: 'mono small', text: t(`${this.rt.state.reports.length} ENTRÉES`, `${this.rt.state.reports.length} ENTRIES`) })]));
    const table = h('table', { class: 'reports-table' }, [
      h('thead', {}, [
        h('tr', {}, [h('th', { text: t('Réf.', 'Ref.') }), h('th', { text: t('Heure', 'Time') }), h('th', { text: t('Catégorie', 'Category') }), h('th', { text: t('Note', 'Note') }), h('th', { text: t('État', 'Status') })]),
      ]),
    ]);
    const tbody = h('tbody', {});
    for (const r of this.rt.state.reports) {
      const edited = r.systemEdit && this.rt.state.night >= 5;
      tbody.appendChild(
        h('tr', {}, [
          h('td', { class: 'mono small', text: r.id }),
          h('td', { text: r.clock }),
          h('td', { text: reportCat(r.category) }),
          h('td', {}, [h('span', { text: localizeNoteText(r.note) }), edited ? h('span', { class: 'sysedit', text: `${t('CORRIGÉ PAR LE SYSTÈME', 'CORRECTED BY THE SYSTEM')} : ${r.systemEdit === 'Classé — conformité de continuité. Aucune suite.' ? t('Classé — conformité de continuité. Aucune suite.', 'Closed — continuity compliance. No further action.') : r.systemEdit}` }) : null]),
          h('td', {}, [h('span', { class: `tag ${r.anomaly ? 'amber' : ''}`, text: r.anomaly ? t('ANOMALIE', 'ANOMALY') : t('STANDARD', 'STANDARD') })]),
        ]),
      );
    }
    if (!tbody.childElementCount) tbody.appendChild(h('tr', {}, [h('td', { colspan: '5', class: 'small faint', text: t('Aucun rapport.', 'No reports.') })]));
    table.appendChild(tbody);
    main.appendChild(table);
    main.appendChild(
      h('p', { class: 'small faint', style: 'margin-top:12px', text: t('Les rapports sont conservés localement sur le poste. Une copie est transmise chaque matin à la cellule de continuité.', 'Reports are stored locally at the desk. A copy is sent every morning to the continuity unit.') }),
    );
  }

  // ── journal ──────────────────────────────────────────────────────────────

  private renderJournal(panel: HTMLElement): void {
    const state = this.rt.state;
    const journal = h('div', { class: 'journal carnet-v51' });
    const left = h('div', {});
    left.appendChild(
      h('div', { class: 'panel-title' }, [
        h('span', { text: t('Carnet de nuit', 'Night notebook') }),
        ...(isInes(state)
          ? [button(t('Carnet d’Inès', 'Inès’s notebook'), 'small ghost ines-open-btn', () => this.rt.openInesNotebook?.())]
          : []),
        h('span', { class: 'stamp', text: `${t('NUIT', 'NIGHT')} ${state.night}` }),
      ]),
    );
    if (state.goal) {
      left.appendChild(
        h('div', { class: 'objlist' }, [
          h('div', { class: 'obj' }, [h('span', { class: 'b' }), h('span', { text: goalHintText(state.goal.hint) })]),
        ]),
      );
    }

    // v5.1 — marques de nouveauté : un élément jamais consulté dans le carnet reste « NOUVEAU »
    // pendant toute la session d'ouverture du poste, puis son drapeau est enregistré.
    let dirtySeen = false;
    const markNew = (key: string): boolean => {
      if (this.carnetNew.has(key)) return true;
      if (!state.flags[`carnet_seen:${key}`]) {
        this.carnetNew.add(key);
        state.flags[`carnet_seen:${key}`] = true;
        dirtySeen = true;
        return true;
      }
      return false;
    };
    const norm = (value: string): string => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const matches = (haystack: string): boolean => {
      const q = norm(this.carnetQuery.trim());
      return !q || norm(haystack).includes(q);
    };

    const truths = knownTruths(state);
    const progress = truthProgress(state);
    const pending = nextTruth(state);
    const dossier = h('div', { class: 'dossier' }, [
      h('div', { class: 'panel-title', style: 'margin-top:10px' }, [
        h('span', { text: t('Dossier — la vérité', 'Case file — the truth') }),
        h('span', { class: 'mono small', text: `${progress.found} / ${progress.total}` }),
      ]),
      h('div', { class: 'dossier__bar' }, [h('i', { style: `width:${Math.round((progress.found / progress.total) * 100)}%` })]),
      pending
        ? h('div', { class: 'dossier__next' }, [
            h('span', { class: 'mono small', text: t('QUESTION OUVERTE', 'OPEN QUESTION') }),
            h('strong', { text: pending.question }),
            h('p', { class: 'small dim', text: t('Cherchez dans le monde, les archives et les appels. La réponse s’écrira ici.', 'Search the world, the archives and the calls. The answer will be written here.') }),
          ])
        : h('p', { class: 'small dim', text: t('Toutes les questions connues ont une réponse. Il reste à décider quoi en faire.', 'Every known question has an answer. What to do with it is still up to you.') }),
    ]);
    for (const truth of truths) {
      const details = h('details', { class: `dossier__item ${truth.optional ? 'secret' : ''}` }, [
        h('summary', {}, [h('span', { text: truth.question }), truth.optional ? h('em', { text: t('FACULTATIF', 'OPTIONAL') }) : null]),
        h('p', { text: truth.answer }),
      ]);
      dossier.appendChild(details);
    }
    left.appendChild(dossier);

    const clues = state.clues.map((id) => CLUES[id]).filter(Boolean);
    const foundDeductions = DEDUCTIONS.filter((d) => state.flags[`deduction:${d.id}`]);
    const docsRead = state.docs.map((id) => DOCS[id]).filter(Boolean);
    for (const c of clues) markNew(`clue:${c.id}`);
    for (const d of foundDeductions) markNew(`ded:${d.id}`);
    docsRead.forEach((doc, i) => markNew(`doc:${doc.id}`));
    state.notes.forEach((n, i) => markNew(`note:${i}:${n.length}`));
    if (dirtySeen) void this.rt.save(true);

    const filters: { key: 'all' | 'clues' | 'deductions' | 'notes' | 'docs'; label: string }[] = [
      { key: 'all', label: t('Tout', 'All') },
      { key: 'clues', label: t('Indices', 'Clues') },
      { key: 'deductions', label: t('Recoupements', 'Cross-checks') },
      { key: 'notes', label: t('Notes', 'Notes') },
      { key: 'docs', label: t('Documents', 'Documents') },
    ];
    const countEl = h('span', { class: 'carnet__count mono small', 'aria-live': 'polite' });
    const searchInput = h('input', {
      type: 'search',
      class: 'carnet__input',
      placeholder: t('Rechercher un indice, un document, une note…', 'Search a clue, document or note…'),
      'aria-label': t('Rechercher dans le carnet', 'Search the notebook'),
      autocomplete: 'off',
      spellcheck: 'false',
      value: this.carnetQuery,
    }) as HTMLInputElement;
    const chips = h('div', { class: 'carnet__filters', role: 'group', 'aria-label': t('Filtrer le carnet par type', 'Filter the notebook by type') });
    const filterBtns: HTMLButtonElement[] = [];
    const updateChips = (): void => {
      filterBtns.forEach((b) => {
        const on = b.dataset.filter === this.carnetFilter;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };
    for (const f of filters) {
      const chip = h('button', {
        class: 'carnet__chip',
        type: 'button',
        text: f.label,
        'data-filter': f.key,
        'aria-pressed': this.carnetFilter === f.key ? 'true' : 'false',
      }) as HTMLButtonElement;
      chip.addEventListener('click', () => {
        this.carnetFilter = f.key;
        updateChips();
        renderBody();
        Audio.sfx('click');
      });
      filterBtns.push(chip);
      chips.appendChild(chip);
    }
    const tools = h('div', { class: 'carnet__tools' }, [
      h('div', { class: 'carnet__search' }, [searchInput]),
      chips,
      countEl,
    ]);
    left.appendChild(tools);
    const body = h('div', { class: 'carnet__body' });
    left.appendChild(body);

    const addSection = (title: string, count: string, node: HTMLElement): void => {
      const section = h('section', { class: 'carnet__section' }, [
        h('div', { class: 'panel-title', style: 'margin-top:16px' }, [h('span', { text: title }), h('span', { class: 'mono small', text: count })]),
        node,
      ]);
      body.appendChild(section);
    };
    const newBadge = (isNew: boolean): HTMLElement | null => (isNew ? h('span', { class: 'carnet__new', text: t('NOUVEAU', 'NEW') }) : null);

    const renderBody = (): void => {
      body.innerHTML = '';
      const f = this.carnetFilter;
      let hits = 0;
      if (f === 'all' || f === 'clues') {
        const inesView = isInes(state);
        const viewOf = (c: (typeof clues)[number]): { title: string; text: string } => (inesView ? inesClueView(c, getLocale() === 'en') : { title: c.title, text: c.text });
        const visible = clues.filter((c) => {
          const v = viewOf(c);
          return matches(`${v.title} ${v.text}`);
        });
        hits += visible.length;
        const list = h('div', { class: 'clues' });
        visible.forEach((c, i) => {
          const isNew = this.carnetNew.has(`clue:${c.id}`);
          const view = viewOf(c);
          list.appendChild(
            h('div', { class: `clue ${c.optional ? 'secret' : ''}${isNew ? ' is-new' : ''}${inesView ? ' clue--ines' : ''}`, 'data-clue': c.id, 'data-ines-reading': inesView ? '1' : '' }, [
              h('div', { class: 'n', text: String(clues.indexOf(c) + 1).padStart(2, '0') }),
              h('div', {}, [
                h('strong', {}, [h('span', { text: view.title }), newBadge(isNew) || '']),
                h('div', { style: 'margin-top:2px;white-space:pre-line', text: view.text }),
                c.optional ? h('small', { text: t('INDICE FACULTATIF — UTILE POUR UNE AUTRE FIN', 'OPTIONAL CLUE — USEFUL FOR ANOTHER ENDING') }) : null,
              ]),
            ]),
          );
          void i;
        });
        if (!visible.length) list.appendChild(h('div', { class: 'queue__empty', text: clues.length ? t('Aucun indice ne correspond à votre recherche.', 'No clue matches your search.') : t('Aucun indice pour l’instant. Écoutez, comparez, lisez.', 'No clues yet. Listen, compare, read.') }));
        addSection(t('Indices', 'Clues'), `${visible.length} / ${clues.length}`, list);
      }
      if (f === 'all' || f === 'deductions') {
        const visible = foundDeductions.filter((d) => matches(`${d.title} ${d.text}`));
        hits += visible.length;
        const deductions = h('div', { class: 'deductions' });
        deductions.appendChild(button(t('Recouper deux indices', 'Cross-check two clues'), 'ghost small', () => this.openDeduction()));
        for (const d of visible) {
          const isNew = this.carnetNew.has(`ded:${d.id}`);
          deductions.appendChild(
            h('div', { class: `deduction${isNew ? ' is-new' : ''}`, 'data-deduction': d.id }, [
              h('strong', {}, [h('span', { text: d.title }), newBadge(isNew) || '']),
              h('p', { text: d.text }),
            ]),
          );
        }
        if (!visible.length) {
          deductions.appendChild(
            h('div', { class: 'queue__empty', text: foundDeductions.length ? t('Aucun recoupement ne correspond à votre recherche.', 'No cross-check matches your search.') : t('Croisez deux indices pour faire apparaître ce qu’ils cachent.', 'Cross two clues to reveal what they hide.') }),
          );
        }
        addSection(t('Recoupements', 'Cross-checks'), `${visible.length} / ${foundDeductions.length}`, deductions);
      }
      if (f === 'all' || f === 'notes') {
        const indexed = state.notes.map((text, idx) => ({ text, shown: localizeNoteText(text), idx })).filter((n) => matches(n.shown));
        hits += indexed.length;
        const notes = h('div', { class: 'notes-list' });
        for (const n of indexed) {
          const isNew = this.carnetNew.has(`note:${n.idx}:${n.text.length}`);
          notes.appendChild(
            h('div', { class: `note${isNew ? ' is-new' : ''}` }, [newBadge(isNew) || '', h('span', { text: n.shown })]),
          );
        }
        if (!indexed.length) notes.appendChild(h('div', { class: 'queue__empty', text: state.notes.length ? t('Aucune note ne correspond à votre recherche.', 'No note matches your search.') : t('Aucune note personnelle.', 'No personal notes.') }));
        addSection(t('Notes', 'Notes'), `${indexed.length} / ${state.notes.length}`, notes);
      }
      if (f === 'all' || f === 'docs') {
        const visible = docsRead.filter((doc) => matches(`${doc.title} ${doc.body}`));
        hits += visible.length;
        const docs = h('div', { class: 'carnet__docs' });
        for (const doc of visible) {
          const isNew = this.carnetNew.has(`doc:${doc.id}`);
          const content = h('div', { class: 'carnet__doc-body' });
          content.innerHTML = richText(doc.body);
          docs.appendChild(
            h('details', { class: `dossier__item carnet__doc${isNew ? ' is-new' : ''}`, 'data-doc': doc.id }, [
              h('summary', {}, [h('span', { text: doc.title }), newBadge(isNew) || '']),
              content,
            ]),
          );
        }
        if (!visible.length) docs.appendChild(h('div', { class: 'queue__empty', text: docsRead.length ? t('Aucun document ne correspond à votre recherche.', 'No document matches your search.') : t('Aucun document lu pour l’instant.', 'No document read yet.') }));
        addSection(t('Documents lus', 'Read documents'), `${visible.length} / ${docsRead.length}`, docs);
      }
      countEl.textContent = t(`${hits} résultat${hits > 1 ? 's' : ''}`, `${hits} result${hits > 1 ? 's' : ''}`);
    };
    searchInput.addEventListener('input', () => {
      this.carnetQuery = searchInput.value;
      renderBody();
    });
    renderBody();
    updateChips();

    const right = h('div', {});
    right.appendChild(h('div', { class: 'panel-title' }, [h('span', { text: t('État du poste', 'Desk status') })]));
    right.appendChild(
      h('div', { class: 'panel' }, [
        h('div', { class: 'mono small', style: 'display:flex;justify-content:space-between' }, [h('span', { text: t('TENSION', 'STRESS') }), h('span', { text: `${Math.round(state.stress)} / 100` })]),
        h('div', { class: 'meter', style: 'margin:8px 0 16px' }, Array.from({ length: 10 }, (_, i) => h('i', { class: state.stress > i * 10 ? 'on' : '' }))),
        h('div', { class: 'mono small', style: 'display:flex;justify-content:space-between' }, [h('span', { text: 'INÈS' }), h('span', { text: this.relLabel(state.relations.ines) })]),
        h('div', { class: 'mono small', style: 'display:flex;justify-content:space-between;margin-top:4px' }, [h('span', { text: 'SONIA' }), h('span', { text: this.relLabel(state.relations.sonia) })]),
        h('div', { class: 'mono small', style: 'display:flex;justify-content:space-between;margin-top:4px' }, [h('span', { text: 'KESSLER' }), h('span', { text: this.relLabel(state.relations.kessler) })]),
      ]),
    );
    right.appendChild(h('div', { class: 'panel-title', style: 'margin-top:18px' }, [h('span', { text: t('Notes', 'Notes') })]));
    const notes = h('div', { class: 'notes-list' });
    for (const n of state.notes) notes.appendChild(h('div', { class: 'note', text: localizeNoteText(n) }));
    if (!state.notes.length) notes.appendChild(h('div', { class: 'queue__empty', text: t('Aucune note personnelle.', 'No personal notes.') }));
    right.appendChild(notes);
    right.appendChild(h('div', { class: 'panel-title', style: 'margin-top:18px' }, [h('span', { text: t('Fiches 911', '911 reports') })]));
    right.appendChild(
      h('div', { class: 'small dim' }, [
        h('div', { text: `${t('Anomalies signalées', 'Anomalies reported')} : ${Number(state.flags.report_true ?? 0)}` }),
        h('div', { text: `${t('Anomalies omises', 'Anomalies missed')} : ${Number(state.flags.hidden_anomaly ?? 0)}` }),
        h('div', { text: `${t('Fausses alertes', 'False alarms')} : ${Number(state.flags.false_alarm ?? 0)}` }),
      ]),
    );
    journal.appendChild(left);
    journal.appendChild(right);
    panel.appendChild(journal);
  }

  private relLabel(v: number): string {
    if (v >= 2) return t('CONFIANCE', 'TRUST');
    if (v <= -2) return t('HOSTILE', 'HOSTILE');
    return t('NEUTRE', 'NEUTRAL');
  }

  switchTo(tab: DeskTab, app?: string): void {
    if (app) this.computerApp = app as AppKey;
    if (this.tab !== tab) Audio.sfx('drawer');
    this.tab = tab;
    this.renderTabs();
    this.render();
  }
}

export type { GameState };

function scriptLine(_: ScriptLine): void {
  void _;
}
