import type { CallNode, Choice } from '../core/types';
import { inesExtraChoices, isInes } from '../core/ines';
import { Audio } from '../core/audio';
import { choiceAvailable } from '../core/state';
import { choiceTag, t, tr } from '../core/i18n';
import { h, button, portraitElement, speakerLabel, Typewriter } from './common';
import type { Runtime } from './runtime';

export interface ConvoView {
  id: string;
  title: string;
  subtitle?: string;
  start: string;
  nodes: CallNode[];
  /** Who the player is talking to, for the portrait when a node has no speaker. */
  portrait?: string;
}

interface NodeRef {
  node: CallNode;
  index: number;
}

export class DialogueView {
  private root: HTMLElement;
  private nodes = new Map<string, NodeRef>();
  private node: CallNode | null = null;
  private nodeIndex = 0;
  private lineIndex = 0;
  private typing: Typewriter | null = null;
  private awaitingNext = false;
  private choicesEl: HTMLElement;
  private textEl: HTMLElement;
  private nameEl: HTMLElement;
  private portraitEl: HTMLElement;
  private bodyEl: HTMLElement;
  private history: { who: string; text: string }[] = [];
  private logOpen = false;
  private finished = false;
  private lineTimer: number | null = null;

  constructor(
    private rt: Runtime,
    private convo: ConvoView,
    private onDone?: () => void,
  ) {
    convo.nodes.forEach((n, i) => this.nodes.set(n.id, { node: n, index: i }));
    this.portraitEl = h('div', { class: 'dlg__side' });
    this.nameEl = h('div', { class: 'dlg__head' });
    this.textEl = h('div', { class: 'dlg__text' });
    this.choicesEl = h('div', { class: 'dlg__choices' });
    this.bodyEl = h('div', { class: 'dlg__body' }, [this.textEl]);
    const next = button(t('Continuer', 'Continue'), 'primary small', () => this.advance());
    const logBtn = h('button', { class: 'dlg__logbtn', type: 'button', text: t('Historique de la conversation', 'Conversation history') });
    logBtn.addEventListener('click', () => this.toggleLog());
    const foot = h('div', { class: 'dlg__foot' }, [logBtn, next]);
    const main = h('div', { class: 'dlg__main' }, [this.nameEl, this.bodyEl, this.choicesEl, foot]);
    const card = h('div', { class: 'dlg' }, [this.portraitEl, main]);
    this.root = h('div', { class: 'dlg-layer', role: 'dialog', 'aria-modal': 'true', 'aria-label': this.convo.title }, [card]);
    this.nextBtn = next;
    next.classList.add('hidden');
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) {
        if (!this.typing?.skip()) this.advance();
      }
    });
    this.start();
  }

  private nextBtn: HTMLButtonElement;

  mount(container: HTMLElement): void {
    container.appendChild(this.root);
  }

  private start(): void {
    this.goto(this.convo.start);
  }

  private goto(id: string | undefined): void {
    if (!id) {
      this.end();
      return;
    }
    const ref = this.nodes.get(id);
    if (!ref) {
      this.end();
      return;
    }
    this.node = ref.node;
    this.nodeIndex = ref.index;
    this.lineIndex = 0;
    this.rt.effect(this.node.effect);
    this.choicesEl.innerHTML = '';
    this.nextBtn.classList.add('hidden');
    this.showNextLine();
  }

  private speakerNameFor(who: string): string {
    const names: Record<string, string> = {
      vous: isInes(this.rt.state) ? 'Inès' : 'Léo',
      ines: 'Inès',
      sonia: 'Sonia',
      kessler: 'Kessler',
      superviseur: 'Kessler',
      ilya: 'Ilya',
      appelant: this.convo.title,
      inconnu: t('Numéro inconnu', 'Unknown number'),
      voix: t('Voix', 'Voice'),
      systeme: t('Système', 'System'),
      narrateur: '',
      operateur: t('Opérateur', 'Operator'),
      radio: 'Radio',
    };
    return names[who] ?? tr(who);
  }

  private setPortrait(who: string): void {
    const allowed = ['vous', 'ines', 'sonia', 'kessler', 'superviseur', 'ilya'];
    this.portraitEl.innerHTML = '';
    if (allowed.includes(who)) this.portraitEl.appendChild(portraitElement(who as never));
    else {
      const ch = h('div', { class: 'dlg__portrait' });
      if (who === 'narrateur') ch.appendChild(h('div', { class: 'ph', text: '—' }));
      else ch.appendChild(h('div', { class: 'ph', text: '···' }));
      this.portraitEl.appendChild(ch);
    }
  }

  private showNextLine(): void {
    if (!this.node) return;
    if (this.logOpen) {
      this.logOpen = false;
      this.bodyEl.innerHTML = '';
      this.bodyEl.appendChild(this.textEl);
    }
    const line = this.node.lines[this.lineIndex];
    if (!line) {
      this.afterLines();
      return;
    }
    const lineText = tr(line.text);
    this.history.push({ who: this.speakerNameFor(line.who), text: lineText });
    this.nameEl.innerHTML = '';
    const name = this.speakerNameFor(line.who);
    if (name) {
      this.nameEl.appendChild(h('span', { class: 'dlg__name', text: name }));
    }
    this.setPortrait(line.who);
    this.textEl.className = `dlg__text ${line.who === 'narrateur' ? 'narr' : ''} ${line.gore ? (this.rt.settings.gore ? 'gore' : 'gore-off') : ''}`;
    this.root.classList.remove('fx-shake', 'fx-blood', 'fx-static', 'fx-whisper');
    if (line.fx && (this.rt.settings.gore || (line.fx !== 'blood' && line.fx !== 'gore'))) {
      this.root.classList.add(`fx-${line.fx}`);
      if (line.fx === 'blood' || line.fx === 'gore') Audio.sfx('drip');
      else if (line.fx === 'whisper') Audio.sfx('whisper');
      else if (line.fx === 'static') Audio.sfx('static');
      else if (line.fx === 'shake') Audio.sfx('scare');
    }
    this.typing?.stop();
    const delay = (line.pause ?? 0) + (this.lineIndex === 0 ? 200 : 380);
    if (this.lineTimer) window.clearTimeout(this.lineTimer);
    this.lineTimer = window.setTimeout(() => {
      this.typing = new Typewriter(
        this.textEl,
        lineText,
        () => this.onLineDone(),
        () => {
          if (Math.random() > 0.55) Audio.blip(line.who);
        },
      );
      this.typing.start(this.rt.typeSpeed(this.rt.settings.textSpeed + (line.who === 'narrateur' ? 1 : 0)));
      this.nextBtn.classList.add('hidden');
    }, delay);
  }

  private availableChoices(): Choice[] {
    const base = (this.node?.choices ?? []).filter((choice) => choiceAvailable(choice, this.rt.state));
    if (!base.length || !this.node) return base;
    return [...base, ...inesExtraChoices(this.rt.state, this.convo.id, this.node.id)];
  }

  private onLineDone(): void {
    this.awaitingNext = true;
    const choices = this.availableChoices();
    if (choices.length) {
      this.showChoices(choices);
    } else {
      this.nextBtn.classList.remove('hidden');
    }
  }

  private advance(): void {
    if (this.finished) return;
    if (this.typing && !this.typing.finished) {
      this.typing.skip();
      return;
    }
    if (!this.node) return;
    if (this.availableChoices().length) return;
    this.lineIndex++;
    if (this.lineIndex < this.node.lines.length) {
      this.showNextLine();
    } else {
      this.afterLines();
    }
  }

  private afterLines(): void {
    if (!this.node) return;
    const n = this.node;
    const choices = this.availableChoices();
    if (choices.length) {
      this.showChoices(choices);
      return;
    }
    if (n.choices?.length) {
      // All choices were earned on another path. Follow the node's fallback
      // instead of showing an empty menu.
      if (n.next) {
        this.goto(n.next);
        return;
      }
      this.end();
      return;
    }
    if (n.end) {
      this.end();
      return;
    }
    if (n.next) {
      this.rt.sfx('type');
      window.setTimeout(() => this.goto(n.next), 320);
      return;
    }
    this.end();
  }

  private showChoices(choices: Choice[]): void {
    this.choicesEl.innerHTML = '';
    this.nextBtn.classList.add('hidden');
    choices.forEach((c, idx) => {
      const b = h('button', { class: 'choice', type: 'button' }, [
        h('span', { class: 'tag', text: choiceTag(c.tag) || (idx === 0 ? t('répondre', 'answer') : t('choisir', 'choose')) }),
        h('span', { class: 'txt', text: tr(c.label) }),
        h('span', { class: 'go', text: '→' }),
      ]);
      b.addEventListener('click', () => {
        Audio.sfx('click');
        this.choicesEl.innerHTML = '';
        const said = tr(c.label);
        this.history.push({ who: this.speakerNameFor('vous'), text: said });
        const echo = h('div', { class: 'tline you' }, [h('div', { class: 'txt', text: said })]);
        this.bodyEl.appendChild(echo);
        this.bodyEl.scrollTop = this.bodyEl.scrollHeight;
        this.rt.effect(c.effect);
        // v5.3 — Inès note ce que le joueur lui dit (premier choix de la nuit).
        this.rt.noteInesFromChoice?.();
        const next = c.next ?? this.node?.next;
        window.setTimeout(() => this.goto(next), 200);
      });
      this.choicesEl.appendChild(b);
    });
    this.bodyEl.scrollTop = this.bodyEl.scrollHeight;
  }

  private toggleLog(): void {
    this.logOpen = !this.logOpen;
    if (!this.logOpen) {
      this.bodyEl.innerHTML = '';
      this.bodyEl.appendChild(this.textEl);
      return;
    }
    this.bodyEl.innerHTML = '';
    const list = h('div', { class: 'notes-list' });
    for (const l of this.history) {
      list.appendChild(h('div', { class: 'note' }, [h('strong', { text: `${l.who} — ` }), l.text]));
    }
    this.bodyEl.appendChild(list);
  }

  private end(): void {
    if (this.finished) return;
    this.finished = true;
    this.typing?.stop();
    if (this.lineTimer) window.clearTimeout(this.lineTimer);
    this.rt.sfx('close');
    this.root.remove();
    this.onDone?.();
  }

  destroy(): void {
    this.typing?.stop();
    if (this.lineTimer) window.clearTimeout(this.lineTimer);
    this.root.remove();
  }
}
