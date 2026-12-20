import { Audio } from '../core/audio';
import { t, tr } from '../core/i18n';
import { h } from '../core/util';
import { Typewriter } from './common';
import type { Runtime } from './runtime';

interface PrologueLine {
  who?: string;
  text: string;
  gore?: boolean;
  sfx?: string;
}

interface PrologueBeat {
  kind: 'slate' | 'lines' | 'choice' | 'hold';
  eyebrow?: string;
  title?: string;
  image?: string;
  lines: PrologueLine[];
  choices?: { label: string; flag: string; stress: number }[];
}

const BEATS: PrologueBeat[] = [
  {
    kind: 'slate',
    eyebrow: '14 MARS 2011 — 23 H 38',
    title: 'RÉSIDENCE DES TILLEULS\nBÂTIMENT C',
    lines: [
      { text: 'Vous avez six ans. Vous êtes chez Mme Ferrand, au deuxième étage. Elle est descendue chercher ses clés.' },
      { text: 'L’immeuble sent le gaz. C’est une odeur douce, un peu sucrée. Vous avez appris à la reconnaître.' },
    ],
  },
  {
    kind: 'lines',
    eyebrow: '23 H 39',
    title: 'LE TÉLÉPHONE',
    lines: [
      { text: 'Le téléphone fixe sonne. Vous décrochez.', sfx: 'pickup' },
      { who: 'MAMAN', text: 'Léo. Écoute-moi. Il y a un problème en bas. Tu descends et tu sors.' },
      { who: 'MAMAN', text: 'Ne raccroche pas. Tu m’entends ? Ne raccroche pas.' },
      { text: 'Sa voix est calme. Trop calme. Derrière elle, quelque chose craque.' },
      { who: 'MAMAN', text: 'Je monte chercher tes affaires. Je te rappelle. Attends-moi.' },
    ],
  },
  {
    kind: 'lines',
    eyebrow: '23 H 41',
    title: 'L’EXPLOSION',
    image: 'v3-fire.jpg',
    lines: [
      { text: 'Le sol saute. La fenêtre devient blanche. Puis orange.', sfx: 'fire' },
      { text: 'La porte de l’appartement est chaude. Vous posez la main dessus. La peinture colle à votre paume.', gore: true },
      { text: 'Dans le couloir, une main dépasse de la fumée. Elle est noire. Elle tient encore une chaussure.', gore: true },
      { text: 'Vous ne savez pas si c’est la main de Mme Ferrand. Vous ne voulez pas le savoir.' },
    ],
  },
  {
    kind: 'choice',
    eyebrow: '23 H 42',
    title: 'LA PORTE EST CHAUDE.\nQU’EST-CE QUE TU FAIS ?',
    lines: [{ text: 'Le téléphone de Mme Ferrand est encore sur la table. La ligne fixe a un fil. Il tient.' }],
    choices: [
      { label: 'Appeler les secours. Dire que l’immeuble brûle.', flag: 'prologue_call', stress: 4 },
      { label: 'Monter chercher maman.', flag: 'prologue_upstairs', stress: 12 },
      { label: 'Te cacher sous le lit et attendre.', flag: 'prologue_hide', stress: 16 },
    ],
  },
  {
    kind: 'lines',
    eyebrow: '23 H 43',
    title: 'LE 911',
    lines: [
      { text: 'Vous décrochez et vous composez le 911. Vos doigts sont trop petits pour les trous du cadran.', sfx: 'click' },
      { who: 'SYSTÈME', text: 'Centre 911 de Bellgrave. Votre appel est enregistré.' },
      { who: 'SYSTÈME', text: 'Un opérateur va prendre votre communication. Veuillez patienter.' },
      { text: 'La voix est douce. Elle ressemble à celle d’une maîtresse d’école. Elle ne respire pas entre les mots.' },
    ],
  },
  {
    kind: 'hold',
    eyebrow: '23 H 43 — 23 H 57',
    title: 'VEUILLEZ PATIENTER',
    lines: [
      { who: 'LÉO', text: 'Allô ? Madame ?' },
      { who: 'LÉO', text: 'Il y a du feu. Ma mère est en haut. Elle a dit de sortir.' },
      { who: 'SYSTÈME', text: 'Veuillez patienter.' },
      { who: 'LÉO', text: 'Ça fait quatorze minutes. Vous êtes là ?' },
      { who: 'LÉO', text: 'Tu peux raccrocher maintenant.' },
      { who: 'SYSTÈME', text: 'Session ouverte. Le demandeur n’a pas raccroché.' },
    ],
  },
  {
    kind: 'slate',
    eyebrow: '23 H 57',
    title: 'LES SECOURS ARRIVENT',
    image: 'v3-mother.jpg',
    lines: [
      { text: 'Les pompiers entrent dans l’immeuble à 23 h 57. Ils trouvent l’enfant dans le couloir, le combiné collé à l’oreille.', sfx: 'scream' },
      { text: 'Nora Vasseur est morte au troisième étage. Elle tenait l’escalier quand la dalle a cédé.', gore: true },
      { text: 'Le rapport parlera d’un défaut de prise en charge. Le paragraphe sur l’appel sera retiré.' },
    ],
  },
  {
    kind: 'slate',
    eyebrow: 'QUINZE ANS PLUS TARD',
    title: 'THE LAST CALL',
    lines: [
      { text: 'Vous vous appelez Léo Vasseur. Vous avez vingt et un ans.' },
      { text: 'Ce soir, vous prenez le poste 04 pour la première fois. Personne ne vous a dit que c’était celui de votre mère.' },
      { text: 'La ligne 0 est ouverte depuis le 14 mars 2011, 23 h 41. Elle attend que quelqu’un décroche.' },
    ],
  },
];

export class PrologueView {
  private root: HTMLElement;
  private content: HTMLElement;
  private typing: Typewriter | null = null;
  private index = 0;
  private lineIndex = 0;
  private finished = false;
  private nextBtn: HTMLButtonElement;
  private choiceEl: HTMLElement;
  private lineEl: HTMLElement;

  constructor(
    private rt: Runtime,
    private onDone: () => void,
  ) {
    this.lineEl = h('div', { class: 'prologue__line' });
    this.choiceEl = h('div', { class: 'prologue__choices' });
    this.nextBtn = h('button', { class: 'btn primary prologue__next', type: 'button', text: t('Continuer', 'Continue') }) as HTMLButtonElement;
    this.nextBtn.addEventListener('click', () => {
      Audio.sfx('click');
      this.advance();
    });
    this.content = h('div', { class: 'prologue__content' }, [this.lineEl, this.choiceEl, this.nextBtn]);
    const skip = h('button', { class: 'prologue__skip', type: 'button', text: t('Passer le prologue ▸', 'Skip prologue ▸') });
    skip.addEventListener('click', () => {
      Audio.sfx('click');
      this.finish(true);
    });
    this.root = h('div', { class: 'prologue', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Prologue — 14 mars 2011', 'Prologue — 14 March 2011') }, [
      h('div', { class: 'prologue__bg' }),
      h('div', { class: 'prologue__fire' }),
      h('div', { class: 'prologue__embers', 'aria-hidden': 'true' }, Array.from({ length: 26 }, (_, i) => h('i', { style: `left:${(i * 37) % 100}%;animation-delay:${(i % 11) * 0.7}s;animation-duration:${6 + (i % 5)}s` }))),
      h('div', { class: 'prologue__bar top', 'aria-hidden': 'true' }),
      h('div', { class: 'prologue__bar bottom', 'aria-hidden': 'true' }),
      skip,
      h('main', { class: 'prologue__stage' }, [this.content]),
      h('div', { class: 'prologue__hint mono', text: t('Une histoire vraie ne se raconte pas deux fois. Écoutez.', 'A true story is not told twice. Listen.') }),
    ]);
    document.addEventListener('keydown', this.key);
  }

  private key = (e: KeyboardEvent): void => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!this.choiceEl.childElementCount) this.advance();
    }
  };

  mount(host: HTMLElement): void {
    host.appendChild(this.root);
    Audio.init(this.rt.settings);
    Audio.ambienceHorror('fire');
    Audio.sfx('fire');
    this.renderBeat();
  }

  destroy(): void {
    this.typing?.stop();
    document.removeEventListener('keydown', this.key);
    this.root.remove();
  }

  private renderBeat(): void {
    const beat = BEATS[this.index];
    if (!beat) {
      this.finish(false);
      return;
    }
    this.lineIndex = 0;
    this.choiceEl.innerHTML = '';
    this.root.classList.toggle('gore', this.rt.settings.gore);
    this.root.classList.toggle('imaged', !!beat.image);
    this.root.style.setProperty('--prologue-art', beat.image ? `url('${new URL(`${import.meta.env.BASE_URL}art/${beat.image}`, document.baseURI).href}')` : 'none');
    const head = h('div', { class: 'prologue__head' }, [
      beat.eyebrow ? h('div', { class: 'prologue__eyebrow', text: tr(beat.eyebrow) }) : null,
      beat.title ? h('h1', { class: 'prologue__title', text: tr(beat.title) }) : null,
    ]);
    this.content.prepend(head);
    for (const old of Array.from(this.content.querySelectorAll('.prologue__head')).slice(1)) old.remove();
    if (beat.kind === 'slate' && this.index === BEATS.length - 1) this.root.classList.add('final');
    this.showLine();
  }

  private showLine(): void {
    const beat = BEATS[this.index];
    if (!beat) return;
    const line = beat.lines[this.lineIndex];
    this.typing?.stop();
    if (!line) {
      this.afterLines();
      return;
    }
    if (line.sfx) Audio.sfx(line.sfx);
    this.root.classList.toggle('shaking', line.gore && this.rt.settings.gore);
    if (line.gore && !this.rt.settings.gore) {
      this.lineIndex += 1;
      this.showLine();
      return;
    }
    this.lineEl.innerHTML = '';
    if (line.who) this.lineEl.appendChild(h('div', { class: 'prologue__who', text: line.who === 'SYSTÈME' ? t('SYSTÈME', 'SYSTEM') : line.who === 'LÉO' ? t('LÉO', 'LÉO') : line.who === 'MAMAN' ? t('MAMAN', 'MUM') : line.who }));
    const text = h('div', { class: 'prologue__text' });
    this.lineEl.appendChild(text);
    this.choiceEl.innerHTML = '';
    this.nextBtn.classList.add('hidden');
    this.typing = new Typewriter(text, tr(line.text), () => {
      if (beat.kind === 'hold') {
        this.showHold(beat);
        return;
      }
      this.nextBtn.classList.remove('hidden');
    }, () => {
      if (Math.random() > 0.62) Audio.blip(line.who === 'MAMAN' ? 'ines' : line.who === 'SYSTÈME' ? 'systeme' : 'vous');
    });
    this.typing.start(this.rt.typeSpeed(this.rt.settings.textSpeed));
  }

  private advance(): void {
    if (this.finished) return;
    if (this.typing && !this.typing.finished) {
      this.typing.skip();
      return;
    }
    const beat = BEATS[this.index];
    if (!beat) return;
    if (beat.kind === 'hold') return;
    if (this.lineIndex < beat.lines.length - 1) {
      this.lineIndex += 1;
      this.showLine();
      return;
    }
    this.afterLines();
  }

  private afterLines(): void {
    const beat = BEATS[this.index];
    if (!beat) return;
    this.nextBtn.classList.add('hidden');
    if (beat.kind === 'choice') {
      this.showChoices(beat);
      return;
    }
    if (beat.kind === 'hold') {
      this.showHold(beat);
      return;
    }
    this.index += 1;
    this.renderBeat();
  }

  private showChoices(beat: PrologueBeat): void {
    this.choiceEl.innerHTML = '';
    for (const choice of beat.choices ?? []) {
      const b = h('button', { class: 'prologue__choice', type: 'button' }, [
        h('span', { class: 'prologue__choice-tag', text: t('LÉO, 6 ANS', 'LÉO, AGE 6') }),
        h('span', { text: tr(choice.label) }),
      ]);
      b.addEventListener('click', () => {
        Audio.sfx('pickup');
        this.rt.state.flags[choice.flag] = true;
        this.rt.effect({ stress: choice.stress, note: t('14 mars 2011. Je n’ai pas raccroché.', '14 March 2011. I did not hang up.') });
        this.choiceEl.innerHTML = '';
        this.index += 1;
        this.renderBeat();
      });
      this.choiceEl.appendChild(b);
    }
  }

  private showHold(beat: PrologueBeat): void {
    this.choiceEl.innerHTML = '';
    const minutes = [0, 1, 4, 9, 13, 14][Math.min(this.lineIndex, 5)];
    const wait = h('button', { class: 'prologue__hold', type: 'button' }, [
      h('span', { class: 'prologue__hold-dot' }),
      h('span', { text: this.lineIndex === 0 ? t('Attendre', 'Wait') : t('Attendre encore', 'Wait more') }),
      h('small', { text: `${minutes} min` }),
    ]);
    wait.addEventListener('click', () => {
      Audio.sfx('drip');
      if (this.lineIndex >= beat.lines.length - 1) {
        this.index += 1;
        this.renderBeat();
        return;
      }
      this.lineIndex += 1;
      this.showLine();
    });
    this.choiceEl.appendChild(wait);
  }

  private finish(skipped: boolean): void {
    if (this.finished) return;
    this.finished = true;
    this.typing?.stop();
    document.removeEventListener('keydown', this.key);
    const s = this.rt.state;
    s.flags.prologue_done = true;
    if (skipped) s.flags.prologue_skipped = true;
    s.stress = Math.min(100, s.stress + 12);
    const prologueNote = t('14 mars 2011. Je n’ai pas raccroché.', '14 March 2011. I did not hang up.');
    if (!s.notes.includes(prologueNote)) s.notes.push(prologueNote);
    this.rt.save(true);
    Audio.ambience_('night');
    Audio.sfx('door');
    this.root.classList.add('out');
    window.setTimeout(() => {
      this.root.remove();
      this.onDone();
    }, 600);
  }
}
