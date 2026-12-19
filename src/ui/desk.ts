import { Audio } from '../core/audio';
import { announce } from '../core/a11y';
import type { CallDef, CallNode, Choice, GameState, Line as ScriptLine, RecordingDef, ReportRecord } from '../core/types';
import { CALLS, COMPARE_PAIRS, DOCS, MAILS, MONITOR_LINES, RECORDINGS, CLUES } from '../data/live';
import { DEDUCTIONS, findDeduction } from '../data/deductions';
import { ringModeForTone } from '../core/audio-model';
import { knownTruths, nextTruth, truthProgress } from '../data/truth';
import { choiceAvailable } from '../core/state';
import { inesCallNote, inesClueView, inesExtraChoices, isInes } from '../core/ines';
import { getLocale } from '../core/i18n';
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
    this.el = h('div', { class: 'desk', role: 'region', 'aria-label': 'Poste 911 — centre de Bellgrave' });
    this.clockEl = h('span', { class: 'chip' }, [h('span', { class: 'dot amber' }), h('b', { text: clockString(this.rt.state.clock) })]);
    this.stressEl = h('span', { class: 'chip opt' }, [h('span', { text: 'ÉTAT' }), h('b', { text: '—' })]);
    const header = h('header', { class: 'desk__header' }, [
      h('div', { class: 'desk__id' }, [
        h('span', { class: 'no', text: 'POSTE 04 · CENTRE 911' }),
        h('span', { class: 'who', text: `${this.rt.state.playerName.toUpperCase()} — OPÉRATEUR 911 DE NUIT` }),
      ]),
      h('div', { class: 'desk__stats' }, [
        h('span', { class: 'chip' }, [h('span', { text: 'NUIT' }), h('b', { text: String(this.rt.state.night).padStart(2, '0') })]),
        this.clockEl,
        this.stressEl,
        button('Quitter', 'ghost small', () => this.rt.closeDesk()),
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
      const label = stress >= 75 ? 'DÉCROCHÉ' : stress >= 50 ? 'FRAGILE' : stress >= 25 ? 'TENDU' : 'STABLE';
      this.stressEl.innerHTML = '';
      this.stressEl.append(h('span', { text: 'ÉTAT' }), h('b', { class: stress > 60 ? 'red' : '', text: label }));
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
      { key: 'appels', label: 'Appels 911', n: '01' },
      { key: 'lignes', label: 'Lignes', n: '02' },
      { key: 'archives', label: 'Archives', n: '03' },
      { key: 'ordinateur', label: 'Système', n: '04' },
      { key: 'carnet', label: 'Carnet', n: '05' },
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
              ? { ...n, lines: [{ who: 'narrateur' as const, text: `[Carnet d’Inès] ${inesCallNote(id, this.rt.state.night, getLocale() === 'en')}` }, ...n.lines] }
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
    announce(`Appel entrant : ${def.from}. ${def.label ?? ''}`.trim(), true);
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
      h('span', { text: 'Tournez le téléphone : le paysage agrandit l’appel.' }),
      button('Compris', 'ghost small', () => {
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
        h('div', { class: 'ringpulse' }, [h('i'), h('i'), h('span', { class: 'ringpulse__core', text: 'LIGNE 1 · 911' })]),
        h('div', { class: 'mono red', text: 'APPEL 911 ENTRANT' }),
        h('div', { class: 'big', text: def.from }),
        h('div', { class: 'call__num', text: `${def.number}${def.label ? ` — ${def.label}` : ''}` }),
        def.briefing
          ? h('div', { class: 'call__brief' }, [
              h('span', { class: 'mono small', text: 'CONSIGNE DU POSTE' }),
              h('span', { text: def.briefing }),
            ])
          : null,
        h('div', { class: 'ring-actions' }, [
          h('button', { class: 'ringbtn', type: 'button', text: 'DÉCROCHER', 'aria-label': `Décrocher l’appel de ${def.from}` }),
          button('Refuser', 'ghost small', () => this.refuseCall()),
        ]),
        h('div', { class: 'call__hint', text: 'Entrée : décrocher' }),
        this.scriptCallPending === def.id
          ? h('div', { class: 'mono small', style: 'color:#5c6a66', text: 'APPEL 911 ATTENDU — DÉCROCHEZ POUR CONTINUER' })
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
      const status = s.phase === 'ringing' ? 'SONNE' : s.phase === 'hold' ? 'EN ATTENTE' : s.phase === 'ended' ? 'À CLÔTURER' : 'EN LIGNE';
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
          h('div', { class: 'qm' }, [h('span', { text: def.number }), h('span', { text: 'EN ATTENTE' })]),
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
          h('div', { class: 'qm' }, [h('span', { text: def.number }), h('span', { text: 'LIGNE 2' })]),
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
        h('div', { class: 'queue__empty', text: 'Aucun appel 911 en attente. La console est calme. Profitez-en pour consulter les lignes ou vos dossiers.' }),
      );
    }
    const count = list.querySelectorAll('.qitem').length;
    q.appendChild(
      h('div', { class: 'queue__head' }, [
        h('span', { text: 'File des appels 911' }),
        h('span', { class: 'mono small', text: count ? `${count} actif${count > 1 ? 's' : ''}` : '0' }),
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
          h('div', { class: 'call__tags' }, [h('span', { class: 'call__linepill', text: 'LIGNE 1 · 911 · LIBRE' })]),
          h('div', { class: 'call__name', text: 'Poste 04 — opérateur 911 disponible' }),
          h('div', { class: 'call__num', text: 'AUCUN APPEL 911 EN COURS' }),
        ]),
        h('div', { class: 'call__status' }, [
          h('div', { class: 'call__timer', text: '--:--' }),
          h('div', { class: 'call__sub' }, [h('i', { class: 'sdot' }), 'PRÊT']),
        ]),
      ]),
    );
    const wait = h('div', { class: 'callwait' }, [
      h('div', { class: 'call__dial', 'aria-hidden': 'true' }, [h('strong', { text: '911' }), h('span', { text: 'URGENCES' })]),
      h('div', { class: 'mono', text: 'CENTRE 911 DE BELLGRAVE' }),
      h('div', { class: 'big', text: 'Le téléphone 911 ne sonne pas.' }),
      h('div', { class: 'small dim', text: 'Un appel 911 de l’histoire sonne tout seul. La ligne 2 peut sonner après un silence. Entre deux appels, consultez les lignes, les archives ou le système.' }),
    ]);
    if (ambient) {
      const def = CALLS[ambient];
      wait.appendChild(button('Prendre l’appel 911 suivant', 'primary', () => this.startRinging(ambient)));
      wait.appendChild(h('div', { class: 'call__hint', text: `Ligne 2 — ${def?.from ?? ''}${def?.number ? ` · ${def.number}` : ''}` }));
    }
    if (this.scriptCallPending) {
      const def = CALLS[this.scriptCallPending];
      wait.appendChild(button('Répondre à l’appel 911 en attente', 'primary', () => this.startRinging(this.scriptCallPending!, true)));
      wait.appendChild(h('div', { class: 'call__hint', text: `Ligne 1 — ${def?.from ?? ''}` }));
    }
    left.appendChild(wait);
  }

  private callHead(s: CallSession): HTMLElement {
    const def = s.def;
    const state =
      s.phase === 'ringing'
        ? 'SONNERIE'
        : s.phase === 'hold'
          ? 'EN ATTENTE'
          : s.phase === 'ended'
            ? 'TERMINÉ'
            : s.connecting
              ? 'TRANSFERT'
              : s.revealing
                ? 'ÉCOUTE'
                : s.choices
                  ? 'À VOUS'
                  : 'EN LIGNE';
    const flat = s.phase === 'ringing' || s.phase === 'hold' || s.phase === 'ended';
    const head = h('div', { class: `call__head ${s.phase}` }, [
      h('div', { class: 'call__who' }, [
        h('div', { class: 'call__tags' }, [
          h('span', { class: 'call__linepill', text: s.phase === 'ringing' ? 'LIGNE 1 · APPEL 911 ENTRANT' : 'LIGNE 1 · 911' }),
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
          h('b', { text: 'LIGNE DÉGRADÉE' }),
          h('span', { text: 'La silhouette est passée près de cette ligne : la voix est hachée, le son grésille.' }),
        ]),
      );
    }
    return head;
  }

  /** 911 procedure bar: shows where the operator is in the call. */
  private callSteps(s: CallSession): HTMLElement {
    const steps = ['Décrocher', 'Écouter', 'Répondre', 'Transférer', 'Clôturer'];
    let current = 1;
    if (s.phase === 'ringing') current = 0;
    else if (s.phase === 'ended' || s.transferred) current = 4;
    else if (s.connecting) current = 3;
    else if (s.phase === 'active' && s.choices) current = 2;
    const bar = h('ol', { class: 'call__steps', 'aria-label': 'Procédure 911' });
    steps.forEach((label, i) => {
      bar.appendChild(h('li', { class: i < current ? 'done' : i === current ? 'on' : '' }, [h('b', { text: String(i + 1) }), h('span', { text: label })]));
    });
    return h('div', { class: 'call__stepbar' }, [h('span', { class: 'call__stepbar-tag', text: 'PROCÉDURE 911' }), bar]);
  }

  private renderHold(s: CallSession): HTMLElement {
    const untimed = !!this.rt.settings.untimedMode;
    const low = !untimed && s.holdLeft <= HOLD_WARN;
    const pct = untimed ? 100 : Math.max(0, Math.min(100, (s.holdLeft / HOLD_LIMIT) * 100));
    return h('div', { class: `callwait holdwait ${low ? 'low' : ''}` }, [
      h('div', { class: 'mono amber', text: 'LIGNE 1 · 911 — EN ATTENTE' }),
      h('div', { class: 'big', text: s.def.from }),
      h('div', { class: 'holdwait__time', 'data-hold-time': '1', text: untimed ? '∞' : this.formatTime(s.holdLeft) }),
      h('div', { class: `patience ${low ? 'low' : ''}`, 'data-hold-patience': '1' }, [h('i', { 'data-hold-bar': '1', style: `width:${pct}%` })]),
      h('div', {
        class: 'small dim holdwait__msg',
        'data-hold-msg': '1',
        text: untimed
          ? 'Mode sans minutage : le correspondant attend sans limite. Vous pouvez consulter les dossiers, les archives ou le système.'
          : s.holdWarned
            ? 'Le correspondant s’impatiente. Reprenez la ligne.'
            : 'Le correspondant patiente. Vous pouvez consulter les dossiers, les archives ou le système : la ligne 911 reste en attente.',
      }),
      button('Reprendre l’appel', 'primary', () => this.resumeHold()),
      h('div', { class: 'call__hint', text: untimed ? 'Aucune limite d’attente (mode sans minutage).' : `Passé ${HOLD_LIMIT} s d’attente, le correspondant raccroche.` }),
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
          h('div', { class: 'call__brief-bar' }, [h('span', { class: 'mono small', text: 'CONSIGNE' }), h('span', { text: def.briefing })]),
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
              h('span', { text: l.name || (l.who === 'narrateur' ? 'RÉCIT' : '') }),
              h('span', { class: 'at', text: this.formatTime(l.at) }),
            ]),
            h('div', { class: 'txt', text: l.text }),
          ]),
        );
      }
      if (!s.history.length) body.appendChild(h('div', { class: 'call__empty', text: 'Ligne ouverte. Personne ne parle encore.' }));
      left.appendChild(body);
      if (s.revealing) {
        const nextLine = s.node?.lines[s.lineCursor];
        const speakingName = nextLine ? this.namesFor(def.from)[nextLine.who] || 'RÉCIT' : def.from;
        const whoLabel = nextLine?.who === 'vous' ? 'VOUS' : nextLine?.who === 'systeme' ? 'SYSTÈME' : nextLine?.who === 'narrateur' ? 'RÉCIT' : speakingName;
        const speakingText =
          nextLine?.who === 'vous'
            ? 'Vous parlez. Le correspondant écoute.'
            : nextLine?.who === 'systeme'
              ? 'Le système intervient.'
              : 'La voix est en cours…';
        left.appendChild(
          h('div', { class: 'call__speaking' }, [
            h('div', { class: 'speak__main' }, [
              h('div', { class: 'who', text: whoLabel }),
              h('div', { class: 'wave' }, Array.from({ length: 9 }, (_, i) => h('i', { style: `animation-delay:${i * 0.08}s` }))),
              h('div', { class: 'txt', text: speakingText }),
            ]),
            h('div', { class: 'speak__acts' }, [
              button('Ligne suivante', 'small', () => this.advanceLine(), { title: 'Espace' }),
              button('Tout afficher', 'ghost small', () => this.flushLines()),
            ]),
          ]),
        );
      }
      const choicesEl = h('div', { class: 'call__choices', role: 'group', 'aria-label': 'Choix de réponse' });
      if (s.connecting) {
        choicesEl.appendChild(
          h('div', { class: 'anomaly-note' }, [
            h('strong', { text: 'Transfert en cours. ' }),
            h('span', { text: `Connexion avec ${TRANSFER_LABEL[s.transferTo ?? ''] ?? 'le destinataire'}…` }),
          ]),
        );
      } else if (s.choices && s.phase === 'active') {
        this.renderChoices(choicesEl, s);
      } else if (s.phase === 'ended') {
        choicesEl.appendChild(
          h('div', { class: 'call__endnote' }, [
            h('div', { class: 'mono amber', text: 'COMMUNICATION TERMINÉE' }),
            h('div', {
              class: 'small dim',
              text:
                s.outcome === 'operator'
                  ? 'Vous avez raccroché.'
                  : s.outcome === 'transferred'
                    ? `Appel transféré — ${TRANSFER_LABEL[s.transferTo ?? ''] ?? 'service'}.`
                    : 'Le correspondant a raccroché. Clôturez l’appel pour enregistrer la fiche 911.',
            }),
          ]),
        );
        choicesEl.appendChild(button('Clôturer l’appel', 'primary wide', () => this.finishCall()));
      }
      if (choicesEl.childElementCount) left.appendChild(choicesEl);
    }

    const actions = h('div', { class: 'call__actions' });
    if (s.phase === 'hold') {
      actions.appendChild(button('Raccrocher', 'small danger', () => this.confirmHangup()));
    } else if (s.phase === 'active' && !s.connecting) {
      actions.appendChild(button('Attente', 'small', () => this.holdCall(), { title: 'Mettre l’appel 911 en attente' }));
      actions.appendChild(button('Transférer', 'small', () => this.transferCall(), { title: 'Transférer aux secours' }));
      actions.appendChild(button('Raccrocher', 'small danger', () => this.confirmHangup()));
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
        h('span', { class: 'mono amber', text: 'À VOUS DE RÉPONDRE' }),
        untimed
          ? h('span', { class: 'mono small untimed-badge', 'data-untimed': '1', text: 'SANS MINUTAGE — PRENEZ VOTRE TEMPS' })
          : s.timeoutLeft > 0
            ? h('span', { class: 'mono small', 'data-timeout-left': '1', text: `${s.timeoutLeft} s` })
            : null,
      ]),
    );
    s.choices?.forEach((c, i) => {
      const b = h('button', { class: 'choice', type: 'button' }, [
        h('span', { class: 'key', text: String(i + 1) }),
        h('span', { class: `tag tag--${c.tag ?? 'dire'}`, text: c.tag ?? 'dire' }),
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
          h('span', { class: 'mono small', text: 'RÉPONSE ATTENDUE' }),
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
      inconnu: 'NUMÉRO INCONNU',
      systeme: 'SYSTÈME',
      superviseur: 'Kessler',
      kessler: 'Kessler',
      ilya: 'I. VOSS',
      ines: 'Inès',
      sonia: 'Sonia',
      voix: 'VOIX',
      operateur: 'OPÉRATEUR',
      narrateur: '',
      radio: 'RADIO',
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
        s.history.push({ who: 'systeme', name: 'SYSTÈME', text: 'Le correspondant attendait une réponse.', at: this.elapsed });
        this.log.push('SYSTÈME: Le correspondant attendait une réponse.');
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
      ? 'Le correspondant s’impatiente. Reprenez la ligne.'
      : 'Le correspondant patiente. Vous pouvez consulter les dossiers, les archives ou le système : la ligne 911 reste en attente.';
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
    this.rt.toast('Ligne coupée', `${def.from} a raccroché après ${HOLD_LIMIT} s d’attente.`, 'warning');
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
        h('div', { class: 'mono small amber', text: 'LIGNE 1 · 911 — EN ATTENTE' }),
        h('div', { class: 'holdbar__who', text: s.def.from }),
        h('div', { class: `patience ${low ? 'low' : ''}` }, [h('i', { 'data-hold-bar': '1', style: `width:${pct}%` })]),
      ]),
      h('div', { class: 'holdbar__time mono', 'data-hold-time': '1', text: untimed ? '∞' : this.formatTime(s.holdLeft) }),
      button('Reprendre', 'small primary', () => {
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
      'Transférer l’appel 911',
      `${s.def.from} — ${s.def.number}`,
      h('div', {}, [
        h('p', { class: 'small dim', text: 'Choisissez le service. Le transfert retire l’appel 911 de votre ligne et clôt la communication sur le poste 04.' }),
        h('div', { class: 'xfer' }, [
          this.modalChoice('Pompiers — répartition incendie', 'Incendie, fumée, odeur de gaz, accident', () => this.doTransfer('pompiers')),
          this.modalChoice('Police — répartition secteur nord', 'Danger, agression, personne disparue', () => this.doTransfer('police')),
          this.modalChoice('Ambulance — répartition médicale', 'Blessé, malaise, détresse vitale', () => this.doTransfer('ambulance')),
          this.modalChoice('Superviseur de site — R. Kessler', 'Incidents internes, consignes, hiérarchie', () => this.doTransfer('kessler')),
          this.modalChoice('Cellule technique SUTURE', 'Anomalies, ligne 0, défauts de la console 911', () => this.doTransfer('suture')),
        ]),
      ]),
      button('Annuler', 'ghost', cancel),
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
    const label = TRANSFER_LABEL[target];
    s.connecting = true;
    s.choices = null;
    s.revealing = false;
    s.pendingNext = null;
    s.timeoutLeft = 0;
    s.timeoutTotal = 0;
    s.transferTo = target;
    s.history.push({ who: 'systeme', name: 'SYSTÈME', text: `Transfert en cours — ${label}…`, at: this.elapsed });
    this.log.push(`SYSTÈME: Transfert en cours — ${label}.`);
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
      s.history.push({ who: 'systeme', name: 'SYSTÈME', text: `Appel transféré — ${label}.`, at: this.elapsed });
      this.log.push(`SYSTÈME: Appel transféré — ${label}.`);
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
      'Raccrocher ?',
      `${s.def.from} — ${s.def.number}`,
      h('div', {}, [
        h('p', {
          class: 'small dim',
          text: s.ending
            ? 'La communication est terminée. Clôturez l’appel pour enregistrer la fiche 911.'
            : 'La communication sera interrompue. L’appel sera enregistré comme raccroché par l’opérateur 911 et la suite de l’échange sera perdue.',
        }),
        h('div', { class: 'rep-summary' }, [
          h('div', {}, [h('span', { class: 'mono small', text: 'DURÉE' }), h('strong', { text: this.formatTime(this.elapsed) })]),
          h('div', {}, [h('span', { class: 'mono small', text: 'LIGNE' }), h('strong', { text: s.phase === 'hold' ? 'En attente' : 'En ligne' })]),
        ]),
      ]),
      h('div', { class: 'btn-row', style: 'margin-top:10px' }, [
        button('Raccrocher', 'danger', () => {
          this.closeModal();
          this.hangup();
        }),
        button('Annuler', 'ghost', cancel),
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
      s.history.push({ who: 'systeme', name: 'SYSTÈME', text: 'Vous raccrochez. La communication est coupée.', at: this.elapsed });
      this.log.push('SYSTÈME: Vous raccrochez.');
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
      this.rt.toast('Appel 911 clôturé', `${def.from} — ${clockString(this.rt.state.clock)}`);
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
    const catRow = h('div', { class: 'rep-cats', role: 'group', 'aria-label': 'Catégorie du rapport' });
    const catButtons: HTMLButtonElement[] = [];
    const selectCat = (c: string) => {
      category = c;
      catButtons.forEach((b) => b.classList.toggle('on', b.dataset.cat === c));
    };
    for (const c of cats) {
      const b = h('button', { class: `rep-cat ${c === category ? 'on' : ''}`, type: 'button', 'data-cat': c, text: c });
      b.addEventListener('click', () => {
        Audio.sfx('click');
        selectCat(c);
      });
      catButtons.push(b);
      catRow.appendChild(b);
    }
    const anomaly = h('input', { type: 'checkbox' }) as HTMLInputElement;
    const note = h('textarea', { placeholder: 'Note factuelle : heure, nature de l’urgence, adresse, action prise.' }) as HTMLTextAreaElement;
    const transferred = h('input', { type: 'checkbox' }) as HTMLInputElement;
    transferred.checked = !!this.session?.transferred;
    const outcomeTxt =
      s?.outcome === 'transferred'
        ? `Transféré — ${TRANSFER_LABEL[s.transferTo ?? ''] ?? 'service'}`
        : s?.outcome === 'operator'
          ? 'Raccroché par l’opérateur 911'
          : s?.outcome === 'dropped'
            ? 'Correspondant raccroché'
            : 'Terminé';
    const summary = h('div', { class: 'rep-summary' }, [
      h('div', {}, [
        h('span', { class: 'mono small', text: 'APPEL 911' }),
        h('strong', { text: def.from }),
        h('div', { class: 'small faint', text: `${def.number} — ${def.label ?? 'APPEL 911'}` }),
      ]),
      h('div', {}, [
        h('span', { class: 'mono small', text: 'DURÉE' }),
        h('strong', { text: this.formatTime(this.elapsed) }),
        h('div', { class: 'small faint', text: outcomeTxt }),
      ]),
    ]);
    const body = h('div', {}, [
      summary,
      hint
        ? h('div', { class: 'anomaly-note' }, [h('strong', { text: 'Fiche de prise d’appel 911. ' }), h('span', { text: hint })])
        : null,
      h('div', { class: 'field' }, [h('label', { text: 'Catégorie' }), catRow]),
      h('label', { class: 'check' }, [anomaly, h('span', { text: 'Signaler une anomalie (incohérence, voix, numéro impossible)' })]),
      h('label', { class: 'check' }, [transferred, h('span', { text: 'Appel transféré à un service (secours, superviseur, technique)' })]),
      h('div', { class: 'field', style: 'margin-top:8px' }, [h('label', { text: 'Note d’appel' }), note]),
      h('p', {
        class: 'small faint',
        style: 'margin:-6px 0 8px;line-height:1.45',
        text: 'Un rapport incomplet peut être « corrigé » automatiquement par le système. Rédigez ce que vous avez réellement entendu.',
      }),
      h('p', { class: 'mono small', style: 'margin-top:8px;color:#5c6a66', text: 'Fiche 911 — AT-44-08 / SUTURE' }),
    ]);
    this.modal(
      'Fiche 911 — rapport d’appel',
      `${def.from} — ${def.number}`,
      body,
      h('div', { class: 'btn-row', style: 'margin-top:12px' }, [
        button('Transmettre', 'primary', () => {
          const rec: ReportRecord = {
            id: `R${Date.now().toString(36)}`,
            callId: def.id,
            night: this.rt.state.night,
            clock: clockString(this.rt.state.clock),
            category,
            anomaly: anomaly.checked,
            transferred: transferred.checked,
            note: note.value.trim() || (anomaly.checked ? 'Anomalie signalée sans commentaire.' : 'Rapport standard, sans observation.'),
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
          this.rt.toast('Fiche 911 transmise', `AT-44-08 / ${rec.clock} — archivée.`);
          after?.();
        }),
        button('Plus tard', 'ghost', () => {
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
          h('div', { class: 'mono', text: 'BANC DE SURVEILLANCE' }),
          h('div', { class: 'small dim', text: 'Écoute discrète des lignes actives. Certaines conversations ne sont pas destinées à être entendues.' }),
        ]),
        h('div', { style: 'display:flex;gap:10px;align-items:center;flex-wrap:wrap' }, [
          h('div', { class: 'stamp', text: `${lines.length} LIGNES ACTIVES` }),
          button(state.night >= 2 ? 'BALAYER LES FRÉQUENCES' : 'BALAYAGE VERROUILLÉ', state.night >= 2 ? 'ghost small' : 'ghost small', () => {
            if (state.night < 2) {
              this.rt.toast('Balayage verrouillé', 'Le banc d’écoute sera accessible à la deuxième nuit.', 'warning');
              return;
            }
            if (state.flags.signal_found) {
              this.rt.toast('Signal déjà capté', 'La ligne qui respire est notée dans le carnet.', 'info');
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
        h('div', { class: 'mono small', style: 'color:#5c6a66', text: heard ? 'ÉCOUTÉE' : 'EN DIRECT' }),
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
            h('div', { class: 'who', text: line.who === 'systeme' ? 'SYSTÈME' : line.who === 'vous' ? 'VOUS' : 'INTERLOCUTEUR' }),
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
        this.rt.toast('Écoute terminée', def.clue ? 'Une information a été ajoutée à votre carnet.' : 'Rien de notable.', def.clue ? 'clue' : 'info');
        this.rt.save(true);
      }
      this.rt.onGoalMaybeDone();
    };
    if (heard) {
      revealAll();
      foot.appendChild(h('span', { class: 'mono small', text: 'ÉCOUTE ARCHIVÉE' }));
    } else {
      const start = button('Écouter la ligne', 'primary', () => {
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
              h('div', { class: 'who', text: line.who === 'systeme' ? 'SYSTÈME' : 'INTERLOCUTEUR' }),
              h('div', { class: 'txt', text: line.text }),
            ]),
          );
          Audio.blip(line.who);
          body.scrollTop = body.scrollHeight;
        }, 1500);
      });
      foot.appendChild(start);
      foot.appendChild(h('span', { class: 'mono small', style: 'align-self:center;color:#5c6a66', text: 'SIGNAL EN DIRECT' }));
    }
    foot.appendChild(button('Voir les archives', 'ghost small', () => this.switchTab('archives')));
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
      h('div', { class: 'queue__head' }, [h('span', { text: 'Bandes disponibles' }), h('span', { class: 'mono small', text: String(recs.length) })]),
    );
    for (const r of recs) {
      const heard = !!state.flags[`heard_rec:${r.id}`];
      const sel = this.selectedRec === r.id;
      const row = h('button', { class: `rec ${sel ? 'on' : ''}`, type: 'button' }, [
        h('div', { class: 'rt', text: r.title }),
        h('div', { class: 'rm', text: `${r.date} • ${r.duration} • ${r.source}` }),
        h('div', { class: 'lock', text: heard ? 'ÉCOUTÉE' : 'NON ÉCOUTÉE' }),
      ]);
      row.addEventListener('click', () => {
        Audio.sfx('click');
        this.selectedRec = r.id;
        this.compareRec = null;
        this.render();
      });
      list.appendChild(row);
    }
    if (!recs.length) list.appendChild(h('div', { class: 'queue__empty', text: 'Aucune bande indexée pour cette nuit.' }));
    wrap.appendChild(list);

    const play = h('div', { class: 'playwrap' });
    if (!this.selectedRec) {
      play.appendChild(
        h('div', { class: 'callwait' }, [
          h('div', { class: 'mono', text: 'ARCHIVES VOCALES' }),
          h('div', { class: 'big', text: 'Sélectionnez une bande.' }),
          h('div', { class: 'small dim', text: 'Les enregistrements peuvent être comparés. Les voix ne sont pas toujours celles du locuteur.' }),
        ]),
      );
    } else {
      const def = RECORDINGS[this.selectedRec];
      if (!def) {
        play.appendChild(h('div', { class: 'callwait' }, [h('div', { class: 'big', text: 'Bande corrompue.' })]));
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
    const player = h('div', { class: 'player' }, [button('Lire', 'small', () => startPlayback()), h('div', { class: 'bar' }, [barFill]), timeEl]);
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
    if (!heardBefore) foot.appendChild(button('Lire la bande', 'primary', () => startPlayback()));
    else foot.appendChild(h('span', { class: 'mono small', style: 'align-self:center', text: 'BANDE DÉJÀ ÉCOUTÉE' }));
    foot.appendChild(button('Comparer', 'ghost small', () => this.openCompare(def.id)));
    if (heardBefore && def.clue) foot.appendChild(h('span', { class: 'tag teal', text: 'INDICE' }));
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
    if (def.clue) this.rt.toast('Indice découvert', def.title, 'clue');
    this.rt.save(true);
  }

  private openDeduction(): void {
    const state = this.rt.state;
    const owned = state.clues.map((id) => CLUES[id]).filter(Boolean);
    if (owned.length < 2) {
      this.rt.toast('Recoupement impossible', 'Il faut au moins deux indices dans le carnet.', 'warning');
      return;
    }
    const selectA = h('select', { class: 'field', 'aria-label': 'Premier indice' }) as HTMLSelectElement;
    const selectB = h('select', { class: 'field', 'aria-label': 'Second indice' }) as HTMLSelectElement;
    for (const clue of owned) {
      selectA.appendChild(h('option', { value: clue.id, text: clue.title }) as HTMLOptionElement);
      selectB.appendChild(h('option', { value: clue.id, text: clue.title }) as HTMLOptionElement);
    }
    selectB.selectedIndex = 1;
    this.modal(
      'Recouper deux indices',
      'Croisez deux informations du carnet',
      h('div', {}, [
        h('p', {
          class: 'small dim',
          text: 'Un recoupement ne crée pas un nouvel indice. Il montre ce que deux informations disent ensemble. Certaines combinaisons ne donnent rien.',
        }),
        h('label', { class: 'field' }, [h('span', { text: 'Premier indice' }), selectA]),
        h('label', { class: 'field' }, [h('span', { text: 'Second indice' }), selectB]),
      ]),
      h('div', { class: 'btn-row', style: 'margin-top:10px' }, [
        button('Recouper', 'primary', () => {
          const deduction = findDeduction(selectA.value, selectB.value, state);
          this.closeModal();
          if (!deduction) {
            this.rt.toast('Aucun lien net', 'Ces deux informations ne se répondent pas encore.', 'info');
            return;
          }
          const key = `deduction:${deduction.id}`;
          if (state.flags[key]) {
            this.modal(
              deduction.title,
              'Recoupement déjà établi',
              h('p', { class: 'small', text: deduction.text }),
              h('div', { class: 'btn-row' }, [button('Fermer', 'ghost', () => this.closeModal())]),
            );
            return;
          }
          this.rt.effect({
            flags: { [key]: true },
            note: `Déduction — ${deduction.title} : ${deduction.text}`,
            stress: deduction.stress ?? 2,
          });
          this.rt.toast('Recoupement établi', deduction.title, 'clue');
          this.rt.save(true);
          this.render();
        }),
        button('Annuler', 'ghost', () => this.closeModal()),
      ]),
    );
  }

  private openCompare(baseId: string): void {
    const state = this.rt.state;
    const others = Object.values(RECORDINGS).filter(
      (r) => r.id !== baseId && r.night <= state.night && (!r.requires || state.flags[r.requires]) && !!state.flags[`heard_rec:${r.id}`],
    );
    if (!others.length) {
      this.rt.toast('Comparaison impossible', 'Il faut avoir écouté au moins une autre bande.', 'warning');
      return;
    }
    const select = h('select', { class: 'field', 'aria-label': 'Seconde bande' }) as HTMLSelectElement;
    for (const r of others) select.appendChild(h('option', { value: r.id, text: `${r.date} — ${r.title}` }) as HTMLOptionElement);
    this.modal(
      'Comparer deux enregistrements',
      'Écart temporel et différences de transcription',
      h('div', {}, [
        h('p', { class: 'small dim', text: 'Choisissez la seconde bande. La comparaison se fait sur les transcriptions automatiques, pas sur l’audio.' }),
        h('label', { class: 'field' }, [h('span', { text: 'Seconde bande' }), select]),
      ]),
      h('div', { class: 'btn-row', style: 'margin-top:10px' }, [
        button('Comparer', 'primary', () => {
          this.closeModal();
          this.showDiff(baseId, select.value);
        }),
        button('Annuler', 'ghost', () => this.closeModal()),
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
      'Comparaison de bandes',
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
      this.rt.toast('Indice découvert', pairs.note, 'clue');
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
        h('span', { text: 'SUTURE — TERMINAL DE POSTE' }),
        h('span', { class: 'spacer' }),
        h('span', { text: `POSTE 04 / ${clockString(this.rt.state.clock)}` }),
      ]),
    );
    const apps = h('div', { class: 'apps' });
    APPS.forEach((a, i) => {
      const b = h('button', { class: `app ${this.computerApp === a.key ? 'on' : ''}`, type: 'button' }, [
        h('span', { class: 'n', text: String(i + 1).padStart(2, '0') }),
        h('span', { text: a.label }),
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
          h('div', { class: 'queue__empty', text: 'Ce document a disparu des archives. La silhouette est passée par là.' }),
        );
        const back = h('button', { class: 'mono small doc-back', type: 'button', text: '← RETOUR AU DOSSIER' });
        back.addEventListener('click', () => {
          this.selectedDoc = null;
          this.render();
        });
        main.appendChild(back);
        return;
      }
      if (doc) {
        const back = h('button', { class: 'mono small doc-back', type: 'button', text: '← RETOUR AU DOSSIER' });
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
      main.appendChild(h('div', { class: 'oshead' }, [h('h3', { text: 'Retour' }), h('span', { class: 'mono small', text: folder })]));
      return;
    }
    main.appendChild(
      h('div', { class: 'oshead' }, [
        h('h3', { text: folder === 'dossiers' ? 'Dossiers d’exploitation' : folder === 'archives' ? 'Archives numérisées' : folder === 'rh' ? 'Ressources humaines' : 'Maintenance / technique' }),
        h('span', { class: 'mono small', text: `NIVEAU D’ACCÈS ${folder === 'rh' ? '2' : folder === 'technique' ? '3' : '1'}` }),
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
    if (!docs.length) files.appendChild(h('div', { class: 'queue__empty', text: 'Aucun document disponible à ce niveau d’accès.' }));
    for (const d of docs) {
      const read = !!state.flags[`doc_read:${d.id}`];
      const f = h('button', { class: 'file', type: 'button' }, [
        h('span', { class: 'ico', text: d.secret ? '†' : 'DOC' }),
        h('span', {}, [h('span', { text: d.title }), h('small', { text: `${read ? 'LU' : 'NON LU'}${d.secret ? ' • RESTREINT' : ''}` })]),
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
    main.appendChild(h('div', { class: 'oshead' }, [h('h3', { text: 'Base appelants 911' }), h('span', { class: 'mono small', text: 'EXTRAIT LOCAL' })]));
    const input = h('input', { placeholder: 'Rechercher un nom, un numéro, une adresse…', value: this.search }) as HTMLInputElement;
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
          h('div', { class: 'pr', text: `${c.number} — ${c.label ?? 'APPEL 911'}` }),
          h('div', { class: 'small faint', style: 'margin-top:4px', text: this.callerNote(c.id) }),
        ]),
        h('span', { class: 'st active', text: 'FICHE' }),
      ]);
      list.appendChild(row);
    }
    if (!list.childElementCount) list.appendChild(h('div', { class: 'queue__empty', text: 'Aucun appelant enregistré. Les fiches se créent à la clôture des appels.' }));
  }

  private callerNote(callId: string): string {
    const reports = this.rt.state.reports.filter((r) => r.callId === callId);
    if (!reports.length) return 'Pas de rapport associé.';
    return reports.map((r) => `${r.clock} — ${r.category}${r.anomaly ? ' • ANOMALIE' : ''}`).join(' / ');
  }

  private renderCallHistory(main: HTMLElement): void {
    main.appendChild(h('div', { class: 'oshead' }, [h('h3', { text: 'Historique des appels 911' }), h('span', { class: 'mono small', text: `NUIT ${this.rt.state.night}` })]));
    const done = Object.keys(this.rt.state.flags)
      .filter((k) => k.startsWith('call_done:'))
      .map((k) => k.replace('call_done:', ''));
    const table = h('table', { class: 'reports-table' }, [
      h('thead', {}, [h('tr', {}, [h('th', { text: 'Heure' }), h('th', { text: 'Appelant' }), h('th', { text: 'Durée' }), h('th', { text: 'Fiche 911' })])]),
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
          h('td', { text: rep ? (rep.anomaly ? 'ANOMALIE' : 'STANDARD') : 'NON REQUIS' }),
        ]),
      );
    }
    if (!tbody.childElementCount) tbody.appendChild(h('tr', {}, [h('td', { colspan: '4', class: 'faint small', text: 'Aucun appel traité.' })]));
    table.appendChild(tbody);
    main.appendChild(table);
  }

  private renderMails(main: HTMLElement): void {
    main.appendChild(h('div', { class: 'oshead' }, [h('h3', { text: 'Messagerie interne' }), h('span', { class: 'mono small', text: 'SUTURE / BELLGRAVE' })]));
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
    if (!mails.length) list.appendChild(h('div', { class: 'queue__empty', text: 'Aucun message.' }));
    main.appendChild(list);
  }

  private openMail(mail: (typeof MAILS)[string]): void {
    this.rt.state.flags[`mail_read:${mail.id}`] = true;
    const body = h('div', { class: 'docview' }, [
      h('h2', { text: mail.subject }),
      h('div', { class: 'dmeta', text: `DE ${mail.from.toUpperCase()} • À ${mail.to.toUpperCase()} • ${mail.date}` }),
    ]);
    const content = h('div', {});
    content.innerHTML = richText(mail.body);
    body.appendChild(content);
    this.modal(mail.subject, `${mail.from} — ${mail.date}`, body, button('Fermer', 'ghost', () => this.closeModal()));
    this.rt.effect({ clue: mail.clue });
    this.rt.onGoalMaybeDone();
  }

  private renderReports(main: HTMLElement): void {
    main.appendChild(h('div', { class: 'oshead' }, [h('h3', { text: 'Fiches 911 transmises' }), h('span', { class: 'mono small', text: `${this.rt.state.reports.length} ENTRÉES` })]));
    const table = h('table', { class: 'reports-table' }, [
      h('thead', {}, [
        h('tr', {}, [h('th', { text: 'Réf.' }), h('th', { text: 'Heure' }), h('th', { text: 'Catégorie' }), h('th', { text: 'Note' }), h('th', { text: 'État' })]),
      ]),
    ]);
    const tbody = h('tbody', {});
    for (const r of this.rt.state.reports) {
      const edited = r.systemEdit && this.rt.state.night >= 5;
      tbody.appendChild(
        h('tr', {}, [
          h('td', { class: 'mono small', text: r.id }),
          h('td', { text: r.clock }),
          h('td', { text: r.category }),
          h('td', {}, [h('span', { text: r.note }), edited ? h('span', { class: 'sysedit', text: `CORRIGÉ PAR LE SYSTÈME : ${r.systemEdit}` }) : null]),
          h('td', {}, [h('span', { class: `tag ${r.anomaly ? 'amber' : ''}`, text: r.anomaly ? 'ANOMALIE' : 'STANDARD' })]),
        ]),
      );
    }
    if (!tbody.childElementCount) tbody.appendChild(h('tr', {}, [h('td', { colspan: '5', class: 'small faint', text: 'Aucun rapport.' })]));
    table.appendChild(tbody);
    main.appendChild(table);
    main.appendChild(
      h('p', { class: 'small faint', style: 'margin-top:12px', text: 'Les rapports sont conservés localement sur le poste. Une copie est transmise chaque matin à la cellule de continuité.' }),
    );
  }

  // ── journal ──────────────────────────────────────────────────────────────

  private renderJournal(panel: HTMLElement): void {
    const state = this.rt.state;
    const journal = h('div', { class: 'journal carnet-v51' });
    const left = h('div', {});
    left.appendChild(
      h('div', { class: 'panel-title' }, [
        h('span', { text: 'Carnet de nuit' }),
        ...(isInes(state)
          ? [button('Carnet d’Inès', 'small ghost ines-open-btn', () => this.rt.openInesNotebook?.())]
          : []),
        h('span', { class: 'stamp', text: `NUIT ${state.night}` }),
      ]),
    );
    if (state.goal) {
      left.appendChild(
        h('div', { class: 'objlist' }, [
          h('div', { class: 'obj' }, [h('span', { class: 'b' }), h('span', { text: state.goal.hint })]),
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
        h('span', { text: 'Dossier — la vérité' }),
        h('span', { class: 'mono small', text: `${progress.found} / ${progress.total}` }),
      ]),
      h('div', { class: 'dossier__bar' }, [h('i', { style: `width:${Math.round((progress.found / progress.total) * 100)}%` })]),
      pending
        ? h('div', { class: 'dossier__next' }, [
            h('span', { class: 'mono small', text: 'QUESTION OUVERTE' }),
            h('strong', { text: pending.question }),
            h('p', { class: 'small dim', text: 'Cherchez dans le monde, les archives et les appels. La réponse s’écrira ici.' }),
          ])
        : h('p', { class: 'small dim', text: 'Toutes les questions connues ont une réponse. Il reste à décider quoi en faire.' }),
    ]);
    for (const truth of truths) {
      const details = h('details', { class: `dossier__item ${truth.optional ? 'secret' : ''}` }, [
        h('summary', {}, [h('span', { text: truth.question }), truth.optional ? h('em', { text: 'FACULTATIF' }) : null]),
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
      { key: 'all', label: 'Tout' },
      { key: 'clues', label: 'Indices' },
      { key: 'deductions', label: 'Recoupements' },
      { key: 'notes', label: 'Notes' },
      { key: 'docs', label: 'Documents' },
    ];
    const countEl = h('span', { class: 'carnet__count mono small', 'aria-live': 'polite' });
    const searchInput = h('input', {
      type: 'search',
      class: 'carnet__input',
      placeholder: 'Rechercher un indice, un document, une note…',
      'aria-label': 'Rechercher dans le carnet',
      autocomplete: 'off',
      spellcheck: 'false',
      value: this.carnetQuery,
    }) as HTMLInputElement;
    const chips = h('div', { class: 'carnet__filters', role: 'group', 'aria-label': 'Filtrer le carnet par type' });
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
    const newBadge = (isNew: boolean): HTMLElement | null => (isNew ? h('span', { class: 'carnet__new', text: 'NOUVEAU' }) : null);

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
                c.optional ? h('small', { text: 'INDICE FACULTATIF — UTILE POUR UNE AUTRE FIN' }) : null,
              ]),
            ]),
          );
          void i;
        });
        if (!visible.length) list.appendChild(h('div', { class: 'queue__empty', text: clues.length ? 'Aucun indice ne correspond à votre recherche.' : 'Aucun indice pour l’instant. Écoutez, comparez, lisez.' }));
        addSection('Indices', `${visible.length} / ${clues.length}`, list);
      }
      if (f === 'all' || f === 'deductions') {
        const visible = foundDeductions.filter((d) => matches(`${d.title} ${d.text}`));
        hits += visible.length;
        const deductions = h('div', { class: 'deductions' });
        deductions.appendChild(button('Recouper deux indices', 'ghost small', () => this.openDeduction()));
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
            h('div', { class: 'queue__empty', text: foundDeductions.length ? 'Aucun recoupement ne correspond à votre recherche.' : 'Croisez deux indices pour faire apparaître ce qu’ils cachent.' }),
          );
        }
        addSection('Recoupements', `${visible.length} / ${foundDeductions.length}`, deductions);
      }
      if (f === 'all' || f === 'notes') {
        const indexed = state.notes.map((text, idx) => ({ text, idx })).filter((n) => matches(n.text));
        hits += indexed.length;
        const notes = h('div', { class: 'notes-list' });
        for (const n of indexed) {
          const isNew = this.carnetNew.has(`note:${n.idx}:${n.text.length}`);
          notes.appendChild(
            h('div', { class: `note${isNew ? ' is-new' : ''}` }, [newBadge(isNew) || '', h('span', { text: n.text })]),
          );
        }
        if (!indexed.length) notes.appendChild(h('div', { class: 'queue__empty', text: state.notes.length ? 'Aucune note ne correspond à votre recherche.' : 'Aucune note personnelle.' }));
        addSection('Notes', `${indexed.length} / ${state.notes.length}`, notes);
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
        if (!visible.length) docs.appendChild(h('div', { class: 'queue__empty', text: docsRead.length ? 'Aucun document ne correspond à votre recherche.' : 'Aucun document lu pour l’instant.' }));
        addSection('Documents lus', `${visible.length} / ${docsRead.length}`, docs);
      }
      countEl.textContent = `${hits} résultat${hits > 1 ? 's' : ''}`;
    };
    searchInput.addEventListener('input', () => {
      this.carnetQuery = searchInput.value;
      renderBody();
    });
    renderBody();
    updateChips();

    const right = h('div', {});
    right.appendChild(h('div', { class: 'panel-title' }, [h('span', { text: 'État du poste' })]));
    right.appendChild(
      h('div', { class: 'panel' }, [
        h('div', { class: 'mono small', style: 'display:flex;justify-content:space-between' }, [h('span', { text: 'TENSION' }), h('span', { text: `${Math.round(state.stress)} / 100` })]),
        h('div', { class: 'meter', style: 'margin:8px 0 16px' }, Array.from({ length: 10 }, (_, i) => h('i', { class: state.stress > i * 10 ? 'on' : '' }))),
        h('div', { class: 'mono small', style: 'display:flex;justify-content:space-between' }, [h('span', { text: 'INÈS' }), h('span', { text: this.relLabel(state.relations.ines) })]),
        h('div', { class: 'mono small', style: 'display:flex;justify-content:space-between;margin-top:4px' }, [h('span', { text: 'SONIA' }), h('span', { text: this.relLabel(state.relations.sonia) })]),
        h('div', { class: 'mono small', style: 'display:flex;justify-content:space-between;margin-top:4px' }, [h('span', { text: 'KESSLER' }), h('span', { text: this.relLabel(state.relations.kessler) })]),
      ]),
    );
    right.appendChild(h('div', { class: 'panel-title', style: 'margin-top:18px' }, [h('span', { text: 'Notes' })]));
    const notes = h('div', { class: 'notes-list' });
    for (const n of state.notes) notes.appendChild(h('div', { class: 'note', text: n }));
    if (!state.notes.length) notes.appendChild(h('div', { class: 'queue__empty', text: 'Aucune note personnelle.' }));
    right.appendChild(notes);
    right.appendChild(h('div', { class: 'panel-title', style: 'margin-top:18px' }, [h('span', { text: 'Fiches 911' })]));
    right.appendChild(
      h('div', { class: 'small dim' }, [
        h('div', { text: `Anomalies signalées : ${Number(state.flags.report_true ?? 0)}` }),
        h('div', { text: `Anomalies omises : ${Number(state.flags.hidden_anomaly ?? 0)}` }),
        h('div', { text: `Fausses alertes : ${Number(state.flags.false_alarm ?? 0)}` }),
      ]),
    );
    journal.appendChild(left);
    journal.appendChild(right);
    panel.appendChild(journal);
  }

  private relLabel(v: number): string {
    if (v >= 2) return 'CONFIANCE';
    if (v <= -2) return 'HOSTILE';
    return 'NEUTRE';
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
