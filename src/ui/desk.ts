import { Audio } from '../core/audio';
import type { CallDef, CallNode, Choice, GameState, Line as ScriptLine, RecordingDef, ReportRecord } from '../core/types';
import { CALLS, COMPARE_PAIRS, DOCS, MAILS, MONITOR_LINES, RECORDINGS } from '../data';
import { CLUES } from '../data/clues';
import { DEDUCTIONS, findDeduction } from '../data/deductions';
import { knownTruths, nextTruth, truthProgress } from '../data/truth';
import { choiceAvailable } from '../core/state';
import { clockString, h, richText } from '../core/util';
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
  artefact?: boolean;
  fx?: string;
  gore?: boolean;
}

interface CallSession {
  def: CallDef;
  nodeId: string;
  history: CallLine[];
  phase: 'ringing' | 'active' | 'hold' | 'ended';
  startedAt: number;
  held: number;
  choices: Choice[] | null;
  timeoutLeft: number;
  transferred: boolean;
  node: CallNode | null;
  ending: boolean;
  /** Lines are being read one by one. */
  revealing: boolean;
  /** Next line to reveal in the current node. */
  lineCursor: number;
  /** Node to load after a short beat, if the player does not interrupt. */
  pendingNext: string | null;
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
  private log: string[] = [];
  private destroyed = false;

  constructor(
    private rt: Runtime,
    initialTab: DeskTab = 'appels',
    forcedCall?: string,
  ) {
    this.tab = initialTab;
    this.scriptCallPending = forcedCall ?? this.rt.activeScriptedCall();
    this.el = h('div', { class: 'desk' });
    this.clockEl = h('span', { class: 'chip' }, [h('span', { class: 'dot amber' }), h('b', { text: clockString(this.rt.state.clock) })]);
    this.stressEl = h('span', { class: 'chip opt' }, [h('span', { text: 'ÉTAT' }), h('b', { text: '—' })]);
    const header = h('header', { class: 'desk__header' }, [
      h('div', { class: 'desk__id' }, [
        h('span', { class: 'no', text: 'POSTE 04' }),
        h('span', { class: 'who', text: `${this.rt.state.playerName.toUpperCase()} — UNITÉ DE NUIT` }),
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
    this.el.append(header, this.tabsEl, this.main);
    this.renderTabs();
    this.render();
    this.startClock();
    // A story call arrives as a real ring. The player must pick it up.
    if (this.scriptCallPending) this.startRinging(this.scriptCallPending, true);
    else this.scheduleAmbientRing();
  }

  mount(parent: HTMLElement): void {
    parent.appendChild(this.el);
  }

  destroy(): void {
    this.destroyed = true;
    if (this.tick) window.clearInterval(this.tick);
    if (this.callTimer) window.clearInterval(this.callTimer);
    if (this.timeoutTimer) window.clearInterval(this.timeoutTimer);
    if (this.recTimer) window.clearInterval(this.recTimer);
    if (this.lineTimer) window.clearInterval(this.lineTimer);
    this.clearCallLineTimer();
    if (this.ambientTimer) window.clearTimeout(this.ambientTimer);
    this.ambientTimer = null;
    Audio.stopRing();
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

  // ── tabs ─────────────────────────────────────────────────────────────────

  private renderTabs(): void {
    const tabs: { key: DeskTab; label: string; n: string }[] = [
      { key: 'appels', label: 'Appels', n: '01' },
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
      if (t.key === 'appels' && this.session && this.session.phase === 'ringing') {
        b.appendChild(h('span', { class: 'badge', text: '!' }));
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
    this.tab = tab;
    if (tab === 'appels') {
      this.scheduleAmbientRing();
    } else if (this.ambientTimer) {
      window.clearTimeout(this.ambientTimer);
      this.ambientTimer = null;
    }
    this.renderTabs();
    this.render();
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
    return !!this.scriptCallPending || !!this.rt.nextAmbientCall();
  }

  /** An optional call may ring after a silence. It never interrupts a story call. */
  private scheduleAmbientRing(): void {
    if (this.destroyed || this.session || this.scriptCallPending || this.tab !== 'appels') return;
    const id = this.rt.nextAmbientCall();
    if (!id) return;
    if (this.ambientTimer) window.clearTimeout(this.ambientTimer);
    this.ambientTimer = window.setTimeout(() => {
      this.ambientTimer = null;
      if (this.destroyed || this.session || this.scriptCallPending || this.tab !== 'appels') return;
      this.startRinging(id);
    }, 9000 + Math.random() * 6000);
  }

  private answerCall(id: string): void {
    const def = CALLS[id];
    if (!def) return;
    if (this.ambientTimer) {
      window.clearTimeout(this.ambientTimer);
      this.ambientTimer = null;
    }
    if (this.scriptCallPending === id) this.scriptCallPending = null;
    Audio.stopRing();
    Audio.sfx('pickup');
    this.clearCallLineTimer();
    this.session = {
      def,
      nodeId: def.start,
      history: [],
      phase: 'active',
      startedAt: Date.now(),
      held: 0,
      choices: null,
      timeoutLeft: 0,
      transferred: false,
      node: null,
      ending: false,
      revealing: false,
      lineCursor: 0,
      pendingNext: null,
    };
    this.elapsed = 0;
    this.log = [];
    if (this.callTimer) window.clearInterval(this.callTimer);
    this.callTimer = window.setInterval(() => {
      if (this.session && this.session.phase === 'active') {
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
    if (this.session?.phase === 'active') return;
    if (this.ambientTimer) {
      window.clearTimeout(this.ambientTimer);
      this.ambientTimer = null;
    }
    if (scripted) this.scriptCallPending = id;
    if (this.timeoutTimer) window.clearInterval(this.timeoutTimer);
    this.timeoutTimer = null;
    this.clearCallLineTimer();
    this.session = {
      def,
      nodeId: def.start,
      history: [],
      phase: 'ringing',
      startedAt: Date.now(),
      held: 0,
      choices: null,
      timeoutLeft: 0,
      transferred: false,
      node: null,
      ending: false,
      revealing: false,
      lineCursor: 0,
      pendingNext: null,
    };
    Audio.startRing(def.tone === 'urgent' || def.tone === 'impossible');
    this.renderTabs();
    this.render();
  }

  private refuseCall(): void {
    const s = this.session;
    if (!s || s.phase !== 'ringing') return;
    Audio.stopRing();
    Audio.sfx('hangup');
    this.session = null;
    this.renderTabs();
    this.render();
    this.scheduleAmbientRing();
  }

  private renderCalls(panel: HTMLElement): void {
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

  private renderRinging(panel: HTMLElement): void {
    const def = this.session!.def;
    const wrap = h('div', { class: 'callwrap' });
    const left = h('div', { class: 'call' }, [
      h('div', { class: 'call__head' }, [
        h('div', { class: 'call__who' }, [
          h('div', { class: 'call__name', text: def.from }),
          h('div', { class: 'call__num', text: def.number }),
        ]),
        h('div', { class: 'call__status' }, [
          h('div', { class: 'wave' }, Array.from({ length: 7 }, (_, i) => h('i', { style: `animation-delay:${i * 0.12}s` }))),
          h('div', { class: 'call__sub red', text: 'APPEL ENTRANT' }),
        ]),
      ]),
      this.phaseStrip(this.session!),
      h('div', { class: 'callwait' }, [
        h('div', { class: 'mono', text: 'LIGNE 1 — SONNERIE' }),
        h('div', { class: 'big', text: def.from }),
        h('div', { class: 'small dim', text: def.label ?? '' }),
        h('div', { class: 'ring-actions' }, [
          h('button', { class: 'ringbtn', type: 'button', text: 'DÉCROCHER' }),
          button('Refuser', 'ghost small', () => this.refuseCall()),
        ]),
      ]),
    ]);
    const ringBtn = left.querySelector('.ringbtn') as HTMLButtonElement;
    ringBtn.addEventListener('click', () => this.answerCall(def.id));
    if (this.scriptCallPending === def.id) {
      const note = h('div', { class: 'mono small', style: 'padding:0 16px 14px;color:#5c6a66', text: 'APPEL ATTENDU — DÉCROCHEZ POUR CONTINUER' });
      left.querySelector('.callwait')?.appendChild(note);
    }
    wrap.append(left, this.queuePanel());
    panel.appendChild(wrap);
  }

  private queuePanel(): HTMLElement {
    const ambient = this.scriptCallPending ? null : this.rt.nextAmbientCall();
    const q = h('aside', { class: 'queue' });
    q.appendChild(
      h('div', { class: 'queue__head' }, [
        h('span', { text: 'File d’attente' }),
        h('span', { class: 'mono small', text: this.session || this.scriptCallPending || ambient ? '1 actif' : '0' }),
      ]),
    );
    const list = h('div', { class: 'queue__list' });
    if (this.session && this.session.phase === 'ringing') {
      list.appendChild(h('div', { class: 'qitem ringing' }, [
        h('div', { class: 'qn' }, [h('span', { class: 'ring', text: '●' }), this.session.def.from]),
        h('div', { class: 'qm' }, [h('span', { text: this.session.def.number }), h('span', { text: 'SONNE' })]),
      ]));
    }
    if (this.scriptCallPending && this.scriptCallPending !== this.session?.def.id) {
      const def = CALLS[this.scriptCallPending];
      if (def) {
        const item = h('button', { class: 'qitem', type: 'button' }, [
          h('div', { class: 'qn' }, [h('span', { class: 'ring', text: '●' }), h('span', { text: def.from })]),
          h('div', { class: 'qm' }, [h('span', { text: def.number }), h('span', { text: 'EN ATTENTE' })]),
        ]);
        item.addEventListener('click', () => this.answerCall(def.id));
        list.appendChild(item);
      }
    }
    if (ambient && !this.session) {
      const def = CALLS[ambient];
      if (def) {
        const item = h('button', { class: 'qitem', type: 'button' }, [
          h('div', { class: 'qn' }, [h('span', { class: 'ring', text: '●' }), h('span', { text: def.from })]),
          h('div', { class: 'qm' }, [h('span', { text: def.number }), h('span', { text: 'LIGNE 2' })]),
        ]);
        item.addEventListener('click', () => this.answerCall(def.id));
        list.appendChild(item);
      }
    }
    if (!list.childElementCount) {
      list.appendChild(
        h('div', { class: 'queue__empty', text: 'Aucun appel en attente. Le central est calme. Profitez-en pour consulter les lignes ou vos dossiers.' }),
      );
    }
    q.appendChild(list);
    return q;
  }

  private renderIdle(left: HTMLElement): void {
    const ambient = this.scriptCallPending ? null : this.rt.nextAmbientCall();
    left.appendChild(
      h('div', { class: 'call__head' }, [
        h('div', { class: 'call__who' }, [
          h('div', { class: 'call__name', text: 'Poste 04 — disponible' }),
          h('div', { class: 'call__num', text: 'LIGNE 1 • EN ATTENTE' }),
        ]),
        h('div', { class: 'call__status' }, [h('div', { class: 'call__timer', text: '--:--' }), h('div', { class: 'call__sub', text: 'PRÊT' })]),
      ]),
    );
    const wait = h('div', { class: 'callwait' }, [
      h('div', { class: 'mono', text: 'CENTRE DE COMMUNICATIONS DE BELLGRAVE' }),
      h('div', { class: 'big', text: 'Le téléphone ne sonne pas.' }),
      h('div', { class: 'small dim', text: 'Écoutez les lignes, consultez vos dossiers, marchez un peu. Un appel finira par arriver.' }),
    ]);
    if (ambient) {
      const b = button('Prendre l’appel suivant', 'primary', () => this.startRinging(ambient));
      wait.appendChild(b);
    }
    if (this.scriptCallPending) {
      const b = button('Répondre à l’appel en attente', 'primary', () => this.startRinging(this.scriptCallPending!, true));
      wait.appendChild(b);
    }
    left.appendChild(wait);
  }

  private renderActiveCall(left: HTMLElement): void {
    const s = this.session!;
    const def = s.def;
    const head = h('div', { class: 'call__head' }, [
      h('div', { class: 'call__who' }, [
        h('div', { class: 'call__name', text: def.from }),
        h('div', { class: 'call__num', text: `${def.number} — ${def.label ?? 'LIGNE EXTERNE'}` }),
      ]),
      h('div', { class: 'call__status' }, [
        h('div', { class: `wave ${s.phase === 'ended' || s.phase === 'hold' ? 'flat' : ''}` }, Array.from({ length: 7 }, (_, i) => h('i', { style: `animation-delay:${i * 0.1}s` }))),
        h('div', { class: 'call__timer', text: this.formatTime(this.elapsed) }),
        h('div', { class: 'call__sub', text: s.phase === 'hold' ? 'EN ATTENTE' : s.phase === 'ended' ? 'TERMINÉ' : s.revealing ? 'ÉCOUTE' : 'EN LIGNE' }),
      ]),
    ]);
    left.appendChild(head);
    left.appendChild(this.phaseStrip(s));

    if (s.phase === 'hold') {
      left.appendChild(
        h('div', { class: 'callwait' }, [
          h('div', { class: 'mono', text: 'APPEL EN ATTENTE' }),
          h('div', { class: 'big', text: def.from },
          ),
          h('div', { class: 'small dim', text: 'La ligne est en attente. Ne laissez pas la personne trop longtemps.' }),
          button('Reprendre l’appel', 'primary', () => this.resumeHold()),
        ]),
      );
    } else {
      const body = h('div', { class: 'call__body' });
      for (const l of s.history) {
        const cls =
          l.who === 'vous' ? 'you' : l.who === 'systeme' ? 'systeme' : l.who === 'voix' ? 'voix' : l.artefact ? 'artefact' : '';
        const fx = l.fx ? `fx-line fx-${l.fx}` : '';
        const gore = l.gore ? (this.rt.settings.gore ? 'gore-line' : 'gore-off-line') : '';
        body.appendChild(
          h('div', { class: `tline ${cls} ${fx} ${gore}` }, [
            l.name ? h('div', { class: 'who', text: l.name }) : null,
            h('div', { class: 'txt', text: l.text }),
          ]),
        );
      }
      left.appendChild(body);
      if (s.revealing) {
        const nextLine = s.node?.lines[s.lineCursor];
        const speakingName = nextLine ? this.namesFor(def.from)[nextLine.who] || 'RÉCIT' : def.from;
        const speakingText =
          nextLine?.who === 'vous'
            ? 'Vous parlez. Le correspondant écoute.'
            : nextLine?.who === 'systeme'
              ? 'Le système intervient.'
              : 'La voix est en cours. Laissez la personne finir.';
        left.appendChild(
          h('div', { class: 'call__speaking' }, [
            h('div', { class: 'who', text: speakingName }),
            h('div', { class: 'wave' }, Array.from({ length: 9 }, (_, i) => h('i', { style: `animation-delay:${i * 0.08}s` }))),
            h('div', { class: 'txt', text: speakingText }),
            button('Passer la voix', 'ghost small', () => this.flushLines()),
          ]),
        );
      }
      const choicesEl = h('div', { class: 'call__choices' });
      if (s.choices && s.phase === 'active') {
        this.renderChoices(choicesEl, s);
      } else if (s.phase === 'ended') {
        choicesEl.appendChild(
          h('div', { class: 'anomaly-note' }, [
            h('strong', { text: 'Communication terminée. ' }),
            h('span', { text: 'Vous pouvez raccrocher et clôturer l’appel.' }),
          ]),
        );
        choicesEl.appendChild(button('Clôturer l’appel', 'primary wide', () => this.finishCall()));
      }
      if (choicesEl.childElementCount) left.appendChild(choicesEl);
    }

    const actions = h('div', { class: 'call__actions' });
    if (s.revealing) {
      actions.appendChild(button('Raccrocher', 'small danger', () => this.confirmHangup()));
    } else if (s.phase === 'hold') {
      actions.appendChild(button('Reprendre', 'small', () => this.resumeHold()));
      actions.appendChild(button('Raccrocher', 'small danger', () => this.confirmHangup()));
    } else if (s.phase !== 'ended') {
      actions.appendChild(button('Attente', 'small', () => this.holdCall()));
      actions.appendChild(button('Transférer', 'small', () => this.transferCall()));
      actions.appendChild(button('Raccrocher', 'small danger', () => this.confirmHangup()));
    } else {
      actions.appendChild(button('Transférer le dossier', 'small', () => this.openReport()));
    }
    left.appendChild(actions);

    // Re-apply the timer value on rerender.
    window.setTimeout(() => {
      const t = left.querySelector('.call__timer');
      if (t) t.textContent = this.formatTime(this.elapsed);
    }, 0);
  }

  private renderChoices(container: HTMLElement, s: CallSession): void {
    container.innerHTML = '';
    s.choices?.forEach((c) => {
      const b = h('button', { class: 'choice', type: 'button' }, [
        h('span', { class: 'tag', text: c.tag ?? 'dire' }),
        h('span', { class: 'txt', text: c.label }),
        h('span', { class: 'go', text: '→' }),
      ]);
      b.addEventListener('click', () => this.pickChoice(c));
      container.appendChild(b);
    });
    if (s.timeoutLeft > 0) {
      const bar = h('div', { class: 'player' }, [
        h('span', { class: 'mono small', text: 'RÉPONSE ATTENDUE' }),
        h('div', { class: 'bar' }, [h('i', { style: `width:${Math.min(100, Math.max(0, s.timeoutLeft) * 5)}%` })]),
      ]);
      container.appendChild(bar);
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
    s.pendingNext = null;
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
      vous: 'Léo',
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
    const textSpeed = this.rt.settings.textSpeed || 1;
    const factor = Math.max(0.55, 1 / textSpeed);
    const delay = Math.round((300 + Math.min(1600, line.text.length * 9) + (line.pause ?? 0)) * factor);
    const token = this.callLineToken;
    this.callLineTimer = window.setTimeout(() => {
      if (this.destroyed || this.session !== s || this.callLineToken !== token || s.node !== node) return;
      this.callLineTimer = null;
      const names = this.namesFor(s.def.from);
      s.history.push({
        who: line.who,
        name: names[line.who] ?? '',
        text: line.text,
        artefact: line.artefact,
        fx: line.fx,
        gore: line.gore,
      });
      this.log.push(`${names[line.who] ?? line.who}: ${line.text}`);
      s.lineCursor += 1;
      Audio.blip(line.who);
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

  /** Skip the remaining lines without cutting the caller off. */
  private flushLines(): void {
    const s = this.session;
    const node = s?.node;
    if (!s || !node || !s.revealing) return;
    this.clearCallLineTimer();
    this.callLineToken += 1;
    const names = this.namesFor(s.def.from);
    while (s.lineCursor < node.lines.length) {
      const line = node.lines[s.lineCursor++];
      s.history.push({
        who: line.who,
        name: names[line.who] ?? '',
        text: line.text,
        artefact: line.artefact,
        fx: line.fx,
        gore: line.gore,
      });
      this.log.push(`${names[line.who] ?? line.who}: ${line.text}`);
    }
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
      this.render();
      return;
    }
    const available = node.choices?.filter((c) => choiceAvailable(c, this.rt.state)) ?? [];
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
      const body = this.el.querySelector('.call__body');
      if (body) body.scrollTop = body.scrollHeight;
    }, 30);
  }

  private phaseStrip(s: CallSession): HTMLElement {
    const steps = ['SONNERIE', 'DÉCROCHÉ', 'ÉCOUTE', 'RÉPONSE', 'FIN'];
    const active = s.phase === 'ringing' ? 0 : s.phase === 'ended' ? 4 : s.choices ? 3 : 2;
    const strip = h('div', { class: 'call__phase', 'aria-label': 'Étape de l’appel' });
    steps.forEach((label, i) => {
      strip.appendChild(
        h('div', { class: `pstep ${i === active ? 'on' : ''} ${i < active ? 'done' : ''}` }, [h('i'), h('span', { text: label })]),
      );
    });
    return strip;
  }

  private beginTimeout(node: CallNode): void {
    if (this.timeoutTimer) window.clearInterval(this.timeoutTimer);
    this.timeoutTimer = null;
    const s = this.session;
    if (!s) return;
    if (!node.timeout) {
      s.timeoutLeft = 0;
      return;
    }
    s.timeoutLeft = node.timeout;
    this.timeoutTimer = window.setInterval(() => {
      if (!this.session || this.session !== s || s.phase !== 'active') return;
      s.timeoutLeft -= 1;
      if (s.timeoutLeft <= 0) {
        if (this.timeoutTimer) window.clearInterval(this.timeoutTimer);
        this.timeoutTimer = null;
        Audio.sfx('error');
        s.history.push({ who: 'systeme', name: 'SYSTÈME', text: 'Le correspondant attendait une réponse.' });
        this.rt.effect({ stress: 3 });
        const next = node.timeoutNext;
        if (next) this.loadNode(next);
      } else {
        const bar = this.el.querySelector('.call__choices .bar i') as HTMLElement | null;
        if (bar) bar.style.width = `${Math.min(100, Math.max(0, s.timeoutLeft) * 5)}%`;
      }
    }, 1000);
  }

  private pickChoice(choice: Choice): void {
    const s = this.session;
    if (!s || !s.node) return;
    if (this.timeoutTimer) window.clearInterval(this.timeoutTimer);
    this.timeoutTimer = null;
    this.clearCallLineTimer();
    s.pendingNext = null;
    s.revealing = false;
    Audio.sfx('click');
    s.history.push({ who: 'vous', name: 'Léo', text: choice.label });
    this.log.push(`Léo: ${choice.label}`);
    s.choices = null;
    this.rt.effect(choice.effect);
    const next = choice.next ?? s.node.next;
    if (choice.effect?.flags) {
      for (const k of Object.keys(choice.effect.flags)) this.rt.state.flags[`choice:${k}`] = true;
    }
    if (next) this.loadNode(next);
    else {
      s.phase = 'ended';
      this.render();
    }
  }

  private holdCall(): void {
    const s = this.session;
    if (!s || s.phase !== 'active') return;
    if (s.revealing) this.flushLines();
    if (s.phase !== 'active') return;
    this.clearCallLineTimer();
    Audio.sfx('lineon');
    s.phase = 'hold';
    s.held = Date.now();
    this.render();
  }

  private resumeHold(): void {
    const s = this.session;
    if (!s) return;
    s.phase = 'active';
    Audio.sfx('lineon');
    this.render();
    this.schedulePendingNext();
  }

  private resumeLineReveal(): void {
    const s = this.session;
    if (!s || !s.revealing || !s.node) return;
    this.playNextLine(s.node);
  }

  private transferCall(): void {
    const s = this.session;
    if (!s) return;
    if (s.revealing) this.flushLines();
    this.clearCallLineTimer();
    this.modal(
      'Transférer l’appel',
      `${s.def.from} — ${s.def.number}`,
      h('div', {}, [
        h('p', { class: 'small dim', text: 'Choisissez la destination. Le transfert clôt l’appel sur votre poste.' }),
        h('div', { class: 'choices', style: 'margin-top:14px' }, [
          this.modalChoice('Standard des secours — 112', () => this.doTransfer('secours')),
          this.modalChoice('Superviseur de site — R. Kessler', () => this.doTransfer('kessler')),
          this.modalChoice('Cellule technique SUTURE', () => this.doTransfer('suture')),
        ]),
      ]),
      button('Annuler', 'ghost', () => {
        this.closeModal();
        this.schedulePendingNext();
        this.resumeLineReveal();
      }),
    );
  }

  private modalChoice(label: string, onClick: () => void): HTMLElement {
    const b = h('button', { class: 'choice', type: 'button' }, [h('span', { class: 'txt', text: label }), h('span', { class: 'go', text: '→' })]);
    b.addEventListener('click', () => {
      Audio.sfx('click');
      this.closeModal();
      onClick();
    });
    return b;
  }

  private doTransfer(target: 'secours' | 'kessler' | 'suture'): void {
    const s = this.session;
    if (!s) return;
    s.transferred = true;
    this.clearCallLineTimer();
    s.pendingNext = null;
    s.revealing = false;
    Audio.sfx('lineon');
    this.rt.effect({ flags: { [`transfer_${s.def.id}`]: true, [`transfer_${target}`]: true }, stress: -1 });
    s.phase = 'ended';
    s.history.push({ who: 'systeme', name: 'SYSTÈME', text: `Appel transféré — ${target === 'secours' ? 'standard des secours' : target === 'kessler' ? 'superviseur de site' : 'cellule technique'}.` });
    this.render();
  }

  private confirmHangup(): void {
    const s = this.session;
    if (!s) return;
    this.clearCallLineTimer();
    this.modal(
      'Raccrocher ?',
      `${s.def.from} — ${this.formatTime(this.elapsed)}`,
      h('p', { class: 'small dim', text: 'La communication sera interrompue. L’appel sera enregistré dans votre historique.' }),
      h('div', { class: 'btn-row', style: 'margin-top:10px' }, [
        button('Raccrocher', 'danger', () => {
          this.closeModal();
          this.hangup();
        }),
        button('Annuler', 'ghost', () => {
          this.closeModal();
          this.schedulePendingNext();
          this.resumeLineReveal();
        }),
      ]),
    );
  }

  private hangup(): void {
    const s = this.session;
    if (!s) return;
    this.clearCallLineTimer();
    s.pendingNext = null;
    s.revealing = false;
    Audio.sfx('hangup');
    s.phase = 'ended';
    this.rt.effect({ flags: { [`hungup_${s.def.id}`]: true }, stress: 2 });
    if (!s.ending) {
      this.finishCall();
    } else {
      this.render();
    }
  }

  private finishCall(): void {
    const s = this.session;
    if (!s) return;
    if (this.callTimer) window.clearInterval(this.callTimer);
    if (this.timeoutTimer) window.clearInterval(this.timeoutTimer);
    this.clearCallLineTimer();
    s.pendingNext = null;
    s.revealing = false;
    const def = s.def;
    const minutes = 3 + Math.floor(Math.random() * 5);
    this.rt.state.flags[`call_done:${def.id}`] = true;
    this.rt.state.flags[`call_duration:${def.id}`] = this.elapsed;
    this.updateClock(minutes);
    this.rt.effect({ stress: def.tone === 'urgent' ? 2 : def.tone === 'impossible' ? 6 : 1 });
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
      this.scheduleAmbientRing();
    };
    if (def.requiresReport && !this.rt.state.reports.some((r) => r.callId === def.id)) {
      this.openReport(after);
    } else {
      this.rt.toast('Appel clôturé', `${def.from} — ${clockString(this.rt.state.clock)}`);
      after();
    }
  }

  private openReport(after?: () => void): void {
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
    const category = h('select', { class: 'field' }) as HTMLSelectElement;
    const cats = ['Information / renseignement', 'Urgence médicale', 'Sécurité / secours', 'Anomalie technique', 'Détresse psychologique', 'Autre'];
    for (const c of cats) {
      const opt = h('option', { value: c, text: c }) as HTMLOptionElement;
      if (c.includes('Anomalie') && (def.tone === 'odd' || def.tone === 'impossible')) opt.selected = true;
      category.appendChild(opt);
    }
    const anomaly = h('input', { type: 'checkbox' }) as HTMLInputElement;
    const note = h('textarea', { placeholder: 'Note factuelle : heure, propos, incohérences, action prise.' }) as HTMLTextAreaElement;
    const transferred = h('input', { type: 'checkbox' }) as HTMLInputElement;
    transferred.checked = !!this.session?.transferred;
    const body = h('div', {}, [
      h('div', { class: 'anomaly-note' }, [
        h('strong', { text: 'Consigne. ' }),
        h('span', { text: 'Un rapport incomplet peut être « corrigé » automatiquement par le système. Rédigez ce que vous avez réellement entendu.' }),
      ]),
      h('label', { class: 'field' }, [h('span', { text: 'Catégorie' }), category]),
      h('label', { class: 'field' }, [h('span', { text: 'Note d’appel' }), note]),
      h('label', { class: 'check' }, [anomaly, h('span', { text: 'Signaler une anomalie (incohérence, voix, numéro impossible)' })]),
      h('label', { class: 'check' }, [transferred, h('span', { text: 'Dossier transféré au superviseur' })]),
      h('p', { class: 'mono small', style: 'margin-top:10px;color:#5c6a66', text: 'Rapport AT-44-08 / SUTURE' }),
    ]);
    const layer = this.modal(
      'Rapport d’appel',
      `${def.from} — ${def.number}`,
      body,
      h('div', { class: 'btn-row', style: 'margin-top:12px' }, [
        button('Transmettre', 'primary', () => {
          const rec: ReportRecord = {
            id: `R${Date.now().toString(36)}`,
            callId: def.id,
            night: this.rt.state.night,
            clock: clockString(this.rt.state.clock),
            category: category.value,
            anomaly: anomaly.checked,
            transferred: transferred.checked,
            note: note.value.trim() || (anomaly.checked ? 'Anomalie signalée sans commentaire.' : 'Rapport standard, sans observation.'),
          };
          this.rt.state.reports.push(rec);
          const odd = def.tone === 'odd' || def.tone === 'impossible';
          if (anomaly.checked && odd) this.rt.state.flags.report_true = Number(this.rt.state.flags.report_true ?? 0) + 1;
          if (anomaly.checked && !odd) this.rt.state.flags.false_alarm = Number(this.rt.state.flags.false_alarm ?? 0) + 1;
          if (!anomaly.checked && odd) this.rt.state.flags.hidden_anomaly = Number(this.rt.state.flags.hidden_anomaly ?? 0) + 1;
          if (note.value.trim().length > 25) this.rt.state.flags.careful_reporter = Number(this.rt.state.flags.careful_reporter ?? 0) + 1;
          if (odd || def.id === 'n1_c08') this.rt.state.flags.line0_reported = true;
          this.rt.effect({ flags: { [`reported:${def.id}`]: true }, stress: -2 });
          this.rt.save(true);
          this.closeModal();
          this.rt.toast('Rapport transmis', `AT-44-08 / ${rec.clock} — archivé.`);
          after?.();
        }),
        button('Plus tard', 'ghost', () => {
          this.closeModal();
          after?.();
        }),
      ]),
    );
    layer.addEventListener('click', (e) => {
      if (e.target === layer) after?.();
    });
    note.focus();
  }

  private modal(title: string, subtitle: string, body: HTMLElement, footer?: HTMLElement): HTMLElement {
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
      if (e.target === layer) this.closeModal();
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
        list.scrollTop = rows[i].getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop - 60;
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
    const selectA = h('select', { class: 'field' }) as HTMLSelectElement;
    const selectB = h('select', { class: 'field' }) as HTMLSelectElement;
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
          const deduction = findDeduction(selectA.value, selectB.value);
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
    const select = h('select', { class: 'field' }) as HTMLSelectElement;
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
      if (doc) {
        const back = h('button', { class: 'mono small', type: 'button', text: '← RETOUR AU DOSSIER' });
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
    main.appendChild(h('div', { class: 'oshead' }, [h('h3', { text: 'Base appelants' }), h('span', { class: 'mono small', text: 'EXTRAIT LOCAL' })]));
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
          h('div', { class: 'pr', text: `${c.number} — ${c.label ?? 'LIGNE EXTERNE'}` }),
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
    main.appendChild(h('div', { class: 'oshead' }, [h('h3', { text: 'Historique des appels' }), h('span', { class: 'mono small', text: `NUIT ${this.rt.state.night}` })]));
    const done = Object.keys(this.rt.state.flags)
      .filter((k) => k.startsWith('call_done:'))
      .map((k) => k.replace('call_done:', ''));
    const table = h('table', { class: 'reports-table' }, [
      h('thead', {}, [h('tr', {}, [h('th', { text: 'Heure' }), h('th', { text: 'Appelant' }), h('th', { text: 'Durée' }), h('th', { text: 'Rapport' })])]),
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
    main.appendChild(h('div', { class: 'oshead' }, [h('h3', { text: 'Rapports transmis' }), h('span', { class: 'mono small', text: `${this.rt.state.reports.length} ENTRÉES` })]));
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
    const journal = h('div', { class: 'journal' });
    const left = h('div', {});
    left.appendChild(
      h('div', { class: 'panel-title' }, [h('span', { text: 'Carnet de nuit' }), h('span', { class: 'stamp', text: `NUIT ${state.night}` })]),
    );
    if (state.goal) {
      left.appendChild(
        h('div', { class: 'objlist' }, [
          h('div', { class: 'obj' }, [h('span', { class: 'b' }), h('span', { text: state.goal.hint })]),
        ]),
      );
    }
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
    left.appendChild(h('div', { class: 'panel-title', style: 'margin-top:10px' }, [h('span', { text: 'Indices' }), h('span', { class: 'mono small', text: `${clues.length} / ${Object.keys(CLUES).length}` })]));
    const list = h('div', { class: 'clues' });
    clues.forEach((c, i) => {
      list.appendChild(
        h('div', { class: `clue ${c.optional ? 'secret' : ''}` }, [
          h('div', { class: 'n', text: String(i + 1).padStart(2, '0') }),
          h('div', {}, [h('strong', { text: c.title }), h('div', { style: 'margin-top:2px', text: c.text }), c.optional ? h('small', { text: 'INDICE FACULTATIF — UTILE POUR UNE AUTRE FIN' }) : null]),
        ]),
      );
    });
    if (!clues.length) list.appendChild(h('div', { class: 'queue__empty', text: 'Aucun indice pour l’instant. Écoutez, comparez, lisez.' }));
    left.appendChild(list);
    const foundDeductions = DEDUCTIONS.filter((d) => state.flags[`deduction:${d.id}`]);
    left.appendChild(
      h('div', { class: 'panel-title', style: 'margin-top:18px' }, [
        h('span', { text: 'Recoupements' }),
        h('span', { class: 'mono small', text: `${foundDeductions.length} / ${DEDUCTIONS.length}` }),
      ]),
    );
    const deductions = h('div', { class: 'deductions' });
    deductions.appendChild(button('Recouper deux indices', 'ghost small', () => this.openDeduction()));
    for (const d of foundDeductions) {
      deductions.appendChild(
        h('div', { class: 'deduction' }, [h('strong', { text: d.title }), h('p', { text: d.text })]),
      );
    }
    if (!foundDeductions.length) {
      deductions.appendChild(
        h('div', { class: 'queue__empty', text: 'Croisez deux indices pour faire apparaître ce qu’ils cachent.' }),
      );
    }
    left.appendChild(deductions);
    journal.appendChild(left);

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
    right.appendChild(h('div', { class: 'panel-title', style: 'margin-top:18px' }, [h('span', { text: 'Rapports' })]));
    right.appendChild(
      h('div', { class: 'small dim' }, [
        h('div', { text: `Anomalies signalées : ${Number(state.flags.report_true ?? 0)}` }),
        h('div', { text: `Anomalies omises : ${Number(state.flags.hidden_anomaly ?? 0)}` }),
        h('div', { text: `Fausses alertes : ${Number(state.flags.false_alarm ?? 0)}` }),
      ]),
    );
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
    this.tab = tab;
    this.renderTabs();
    this.render();
  }
}

export type { GameState };

function scriptLine(_: ScriptLine): void {
  void _;
}
