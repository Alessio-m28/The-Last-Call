import { Audio } from '../core/audio';
import { SaveSystem } from '../core/save';
import type { SaveMeta, Settings } from '../core/types';
import { dateString, durationString, h } from '../core/util';
import { button } from './common';
import { NIGHT_TITLES } from '../data/characters';
import { ENDINGS } from '../data';
import { ENDING_COUNT } from '../data/endings';
import { ACHIEVEMENTS } from '../data/achievements';

export interface MenuActions {
  onNewGame: (slot: number) => void;
  onContinue: () => void;
  onStory: () => void;
  onLoad: (slot: number) => void;
  onDelete: (slot: number) => void;
  onSettings: (settings: Settings) => void;
  onGuide: () => void;
  onCredits: () => void;
  onMainMenu: () => void;
}

export class Menus {
  constructor(
    private host: HTMLElement,
    private actions: MenuActions,
    private settings: Settings,
  ) {}

  private settingsScreen: (() => void) | null = null;
  private ringTimer: number | null = null;

  stopMenuAmbience(): void {
    if (this.ringTimer) window.clearInterval(this.ringTimer);
    this.ringTimer = null;
  }

  showMain(): void {
    this.host.innerHTML = '';
    Audio.music('menu');
    Audio.setNight(1);
    Audio.ambience_('lobby');
    Audio.setRain(true);
    if (this.ringTimer) window.clearInterval(this.ringTimer);
    this.ringTimer = window.setInterval(() => {
      if (!document.hidden) Audio.menuRing();
    }, 21000);
    const wave = h('div', { class: 'menu__wave' }, Array.from({ length: 34 }, (_, i) => h('i', { style: `animation-delay:${(i % 9) * 0.18}s;height:${12 + ((i * 37) % 60)}%` })));
    const found = this.readEndings();
    const achievements = this.readAchievements();
    const root = h('div', { class: 'menu' }, [
      h('div', { class: 'menu__bg', style: `background-image:url('${import.meta.env.BASE_URL}art/v3-menu.jpg')` }),
      h('div', { class: 'menu__rain', 'aria-hidden': 'true' }),
      h('div', { class: 'menu__flash', 'aria-hidden': 'true' }),
      wave,
      h('div', { class: 'menu__top' }, [
        h('div', { class: 'menu__seal' }, [
          h('span', { text: 'SUTURE TÉLÉCOMS' }),
          h('span', { text: 'CENTRE 911 DE BELLGRAVE' }),
          h('span', { text: 'UNITÉ DE NUIT — POSTE 04' }),
        ]),
        h('div', { class: 'menu__lock' }, [
          h('span', { text: 'ACCÈS RESTREINT' }),
          h('strong', { text: '● LIGNE 0 OUVERTE' }),
        ]),
      ]),
      h('div', { class: 'menu__main' }, [
        h('div', { class: 'menu__eyebrow', text: 'Un jeu d’horreur psychologique — Nightmare Cut' }),
        h('h1', { class: 'menu__title' }, [h('span', { text: 'THE LAST' }), h('span', { text: 'CALL' })]),
        h('p', { class: 'menu__line', text: 'Bellgrave, 23 h 00. Un enfant a appelé pendant l’incendie de 2011. Personne n’a décroché. Quinze ans plus tard, il prend le poste. La ligne est toujours ouverte.' }),
        h('div', { class: 'menu__actions' }, [
          button('Continuer la partie', 'primary', () => this.actions.onContinue()),
          button('Nouvelle partie', '', () => this.showSlots('new')),
          button('L’histoire jusqu’ici', '', () => this.actions.onStory()),
          button('Guide du poste 04', '', () => this.actions.onGuide()),
          button('Sauvegardes', '', () => this.showSlots('load')),
          button('Paramètres', '', () => this.showSettings()),
          button('Fins découvertes', '', () => this.showEndings()),
          button('Succès', '', () => this.showAchievements()),
          button('Crédits', '', () => this.showCredits()),
        ]),
      ]),
      h('div', { class: 'menu__footer' }, [
        h('span', { text: 'THE LAST CALL — v4.4 LA PRÉSENCE · NIGHTMARE CUT 3D' }),
        h('span', { text: `FINS ${found.length} / ${ENDING_COUNT}` }),
        h('span', { text: `SUCCÈS ${achievements.length} / ${ACHIEVEMENTS.length}` }),
        h('span', { text: 'Aucune connexion requise • Sauvegarde locale' }),
        h('span', { text: 'Casque recommandé' }),
      ]),
    ]);
    this.host.appendChild(root);

    void SaveSystem.latest().then((latest) => {
      const cont = root.querySelector('.menu__actions .btn.primary') as HTMLButtonElement | null;
      if (!cont) return;
      // Never leave this button dead: with no save it opens the slot picker.
      if (!latest) {
        cont.classList.add('no-save');
        cont.appendChild(h('span', { class: 'key', text: 'Aucune sauvegarde' }));
      } else {
        const sub = h('span', { class: 'key', text: `NUIT ${latest.night} — ${NIGHT_TITLES[latest.night] ?? ''}` });
        cont.appendChild(sub);
      }
    });
  }

  showSlots(mode: 'new' | 'load' | 'save'): void {
    this.host.innerHTML = '';
    Audio.music('menu');
    const root = h('div', { class: 'screen' });
    root.appendChild(
      h('div', { class: 'topbar' }, [
        h('div', { class: 'topbar__brand' }, [h('span', { class: 'topbar__title', text: 'THE LAST CALL' }), h('span', { class: 'topbar__sub', text: 'SÉLECTION DE SAUVEGARDE' })]),
        button('Retour', 'ghost small', () => this.showMain()),
      ]),
    );
    const page = h('div', { class: 'page' });
    page.appendChild(
      h('div', { class: 'page__head' }, [
        h('h2', { text: mode === 'new' ? 'Nouvelle partie' : 'Sauvegardes' }),
        h('p', {
          text:
            mode === 'new'
              ? 'Choisissez un emplacement. La progression est sauvegardée automatiquement dans cet emplacement. Une sauvegarde existante n’est écrasée qu’après confirmation.'
              : 'Les sauvegardes sont stockées dans ce navigateur. Elles ne sont pas synchronisées entre appareils.',
        }),
      ]),
    );
    const list = h('div', { class: 'slots' });
    page.appendChild(list);
    root.appendChild(page);
    this.host.appendChild(root);

    void SaveSystem.list().then((metas) => {
      const byslot = new Map(metas.map((m) => [m.slot, m]));
      for (let slot = 1; slot <= 3; slot++) {
        list.appendChild(this.slotRow(slot, byslot.get(slot), mode));
      }
      const auto = byslot.get(0);
      if (auto) {
        list.appendChild(
          h('div', { class: 'slot', style: 'opacity:.85' }, [
            h('div', { class: 'slot__no', text: 'A' }),
            h('div', {}, [
              h('div', { class: 'slot__night', text: `SAUVEGARDE AUTOMATIQUE — NUIT ${auto.night} · ${NIGHT_TITLES[auto.night] ?? ''}` }),
              h('div', { class: 'slot__meta', text: `${auto.clock} • ${durationString(auto.playSeconds)} de jeu • ${dateString(auto.savedAt)}` }),
            ]),
            h('div', { class: 'slot__actions' }, [button('Charger', 'small', () => this.actions.onLoad(0))]),
          ]),
        );
      }
      const note = h('div', { class: 'notice', style: 'margin-top:18px' }, [
        h('strong', { text: 'Sauvegarde locale. ' }),
        h('span', {
          text: 'Effacez les données du site et vos sauvegardes seront perdues. Le jeu fonctionne hors ligne et ne crée aucun compte.',
        }),
      ]);
      page.appendChild(note);
    });
  }

  private slotRow(slot: number, meta: SaveMeta | undefined, mode: 'new' | 'load' | 'save'): HTMLElement {
    const actions: HTMLElement[] = [];
    if (meta) {
      if (mode !== 'new') actions.push(button('Charger', 'small primary', () => this.actions.onLoad(slot)));
      if (mode === 'new')
        actions.push(
          button('Nouvelle partie', 'small', () => {
            if (confirm(`Écraser la sauvegarde de l’emplacement ${slot} ?`)) this.actions.onNewGame(slot);
          }),
        );
      actions.push(button('Effacer', 'small danger', () => {
        if (confirm(`Effacer la sauvegarde ${slot} ?`)) {
          void SaveSystem.remove(slot).then(() => this.showSlots(mode));
        }
      }));
    } else if (mode !== 'load' || true) {
      actions.push(button('Commencer', 'small primary', () => this.actions.onNewGame(slot)));
    }
    void mode;
    return h('div', { class: 'slot' }, [
      h('div', { class: 'slot__no', text: String(slot).padStart(2, '0') }),
      h('div', {}, [
        meta
          ? h('div', { class: 'slot__night', text: `NUIT ${meta.night} — ${NIGHT_TITLES[meta.night] ?? ''}` })
          : h('div', { class: 'slot__empty', text: 'Emplacement vide' }),
        meta
          ? h('div', { class: 'slot__meta', text: `${meta.clock} • ${durationString(meta.playSeconds)} de jeu • ${dateString(meta.savedAt)}` })
          : h('div', { class: 'slot__meta', text: 'Aucune progression enregistrée' }),
      ]),
      h('div', { class: 'slot__actions' }, actions),
    ]);
  }

  private readEndings(): string[] {
    try {
      const raw = localStorage.getItem('tlc.endings');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  }

  private readAchievements(): string[] {
    try {
      const raw = localStorage.getItem('tlc.achievements');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  }

  showAchievements(): void {
    this.host.innerHTML = '';
    Audio.music('menu');
    const found = new Set(this.readAchievements());
    const root = h('div', { class: 'screen' });
    root.appendChild(
      h('div', { class: 'topbar' }, [
        h('div', { class: 'topbar__brand' }, [h('span', { class: 'topbar__title', text: 'SUCCÈS' }), h('span', { class: 'topbar__sub', text: 'THE LAST CALL' })]),
        button('Retour', 'ghost small', () => this.showMain()),
      ]),
    );
    const page = h('div', { class: 'page' });
    page.appendChild(
      h('div', { class: 'page__head' }, [
        h('h2', { text: 'Ce que la ligne a retenu' }),
        h('p', { text: 'Les succès sont enregistrés dans ce navigateur. Ils ne modifient ni l’histoire ni les sauvegardes.' }),
      ]),
    );
    const grid = h('div', { class: 'endings-grid' });
    ACHIEVEMENTS.forEach((achievement, i) => {
      const unlocked = found.has(achievement.id);
      const hidden = !unlocked && achievement.secret;
      grid.appendChild(
        h('div', { class: `ending-card${unlocked ? '' : ' locked'}` }, [
          h('div', { class: 'ending-card__no', text: `SUCCÈS ${String(i + 1).padStart(2, '0')}` }),
          h('div', { class: 'ending-card__title', text: hidden ? '???' : achievement.title }),
          h('div', { class: 'ending-card__sub', text: hidden ? 'Succès secret' : achievement.description }),
          unlocked ? h('span', { class: 'tag amber', text: 'DÉBLOQUÉ' }) : null,
        ]),
      );
    });
    page.appendChild(grid);
    page.appendChild(
      h('div', { class: 'notice', style: 'margin-top:22px' }, [
        h('strong', { text: `${found.size} / ${ACHIEVEMENTS.length} succès. ` }),
        h('span', { text: 'Rejouez les nuits pour compléter la collection.' }),
      ]),
    );
    root.appendChild(page);
    this.host.appendChild(root);
  }

  showEndings(): void {
    this.host.innerHTML = '';
    Audio.music('menu');
    const found = new Set(this.readEndings());
    const root = h('div', { class: 'screen' });
    root.appendChild(
      h('div', { class: 'topbar' }, [
        h('div', { class: 'topbar__brand' }, [h('span', { class: 'topbar__title', text: 'FINS DÉCOUVERTES' }), h('span', { class: 'topbar__sub', text: 'THE LAST CALL' })]),
        button('Retour', 'ghost small', () => this.showMain()),
      ]),
    );
    const page = h('div', { class: 'page' });
    page.appendChild(
      h('div', { class: 'page__head' }, [
        h('h2', { text: 'Ce que la ligne a gardé' }),
        h('p', { text: 'Chaque fin est un raccrochage différent. Les fins non découvertes restent masquées pour ne pas gâcher la première écoute.' }),
      ]),
    );
    const grid = h('div', { class: 'endings-grid' });
    Object.values(ENDINGS).forEach((e, i) => {
      const unlocked = found.has(e.id);
      grid.appendChild(
        h('div', { class: `ending-card${unlocked ? '' : ' locked'}` }, [
          h('div', { class: 'ending-card__no', text: `FIN ${String(i + 1).padStart(2, '0')}` }),
          h('div', { class: 'ending-card__title', text: unlocked ? e.title : '???' }),
          h('div', { class: 'ending-card__sub', text: unlocked ? e.subtitle : 'Non découverte' }),
          unlocked && e.secret ? h('span', { class: 'tag amber', text: 'SECRÈTE' }) : null,
          unlocked && e.id === 'taken' ? h('span', { class: 'tag', text: 'MAUVAISE' }) : null,
        ]),
      );
    });
    page.appendChild(grid);
    page.appendChild(
      h('div', { class: 'notice', style: 'margin-top:22px' }, [
        h('strong', { text: `${found.size} / ${ENDING_COUNT} fins. ` }),
        h('span', { text: 'Les fins découvertes restent enregistrées dans ce navigateur, même après avoir effacé une sauvegarde.' }),
      ]),
    );
    root.appendChild(page);
    this.host.appendChild(root);
  }

  showSettings(): void {
    this.host.innerHTML = '';
    Audio.music('menu');
    const root = h('div', { class: 'screen' });
    root.appendChild(
      h('div', { class: 'topbar' }, [
        h('div', { class: 'topbar__brand' }, [h('span', { class: 'topbar__title', text: 'PARAMÈTRES' }), h('span', { class: 'topbar__sub', text: 'THE LAST CALL' })]),
        button('Retour', 'ghost small', () => (this.settingsScreen ? this.settingsScreen() : this.showMain())),
      ]),
    );
    const page = h('div', { class: 'page' });
    page.appendChild(h('div', { class: 'page__head' }, [h('h2', { text: 'Paramètres' }), h('p', { text: 'Le son fait partie du jeu. Un casque rend les silences plus nets.' })]));
    const form = h('div', { class: 'settings' });

    const slider = (label: string, key: 'master' | 'music' | 'sfx' | 'ambience' | 'voice', hint?: string) => {
      const value = h('span', { class: 'mono small', text: `${Math.round(this.settings[key] * 100)} %` });
      const input = h('input', { class: 'range', type: 'range', min: '0', max: '100', step: '1', value: String(Math.round(this.settings[key] * 100)) }) as HTMLInputElement;
      input.addEventListener('input', () => {
        this.settings[key] = Number(input.value) / 100;
        value.textContent = `${input.value} %`;
        this.actions.onSettings(this.settings);
      });
      return h('div', { class: 'setting-row' }, [
        h('div', { class: 'label' }, [label, hint ? h('small', { text: hint }) : null]),
        h('div', {}, [input, value]),
      ]);
    };

    form.appendChild(slider('Volume général', 'master'));
    form.appendChild(slider('Musique', 'music', 'Boucles discrètes du menu et de la tension'));
    form.appendChild(slider('Effets sonores', 'sfx', 'Téléphones, pas, portes, bruits du bâtiment'));
    form.appendChild(slider('Ambiance', 'ambience', 'Néon, pluie, vent et bourdonnements propres à chaque nuit'));
    form.appendChild(slider('Voix', 'voice', 'Souffles et textures vocales. Aucune voix n’est enregistrée : le jeu est intégralement écrit.'));

    const toggleRow = (
      label: string,
      hint: string,
      key: 'muted' | 'reducedAudio' | 'vibration' | 'newPlayer',
      onText: string,
      disabled = false,
    ) => {
      const input = h('input', { type: 'checkbox', disabled }) as HTMLInputElement;
      input.checked = !!this.settings[key];
      input.addEventListener('change', () => {
        (this.settings as unknown as Record<string, boolean>)[key] = input.checked;
        this.actions.onSettings(this.settings);
      });
      return h('div', { class: 'setting-row' }, [
        h('div', { class: 'label' }, [label, h('small', { text: hint })]),
        h('label', { class: `check${disabled ? ' disabled' : ''}` }, [input, h('span', { text: disabled ? 'Indisponible sur cet appareil' : onText })]),
      ]);
    };

    form.appendChild(
      toggleRow('Couper tout le son', 'Coupe la musique, les effets et les ambiances. Le jeu reste jouable.', 'muted', 'Son coupé'),
    );
    form.appendChild(
      toggleRow('Audio réduit (mobile)', 'Moins de voix simultanées, pas de réverbération ni d’effets aléatoires.', 'reducedAudio', 'Activé'),
    );
    form.appendChild(
      toggleRow('Vibrations du téléphone', 'Sur les téléphones compatibles : sonneries, décrochage et peurs.', 'vibration', 'Activées', typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function'),
    );
    form.appendChild(
      toggleRow('Mode nouveau joueur', 'Conseils d’opérateur 911 au premier usage du poste, sans pause ni tutoriel lourd.', 'newPlayer', 'Activé'),
    );

    const speed = h('div', { class: 'seg' });
    [
      { v: 0.7, l: 'Lent' },
      { v: 1, l: 'Normal' },
      { v: 1.6, l: 'Rapide' },
    ].forEach((s) => {
      const b = h('button', { class: this.settings.textSpeed === s.v ? 'on' : '', type: 'button', text: s.l });
      b.addEventListener('click', () => {
        this.settings.textSpeed = s.v;
        this.actions.onSettings(this.settings);
        Array.from(speed.children).forEach((c) => c.classList.remove('on'));
        b.classList.add('on');
      });
      speed.appendChild(b);
    });
    form.appendChild(
      h('div', { class: 'setting-row' }, [
        h('div', { class: 'label' }, ['Vitesse du texte', h('small', { text: 'S’applique aux dialogues et aux appels suivants.' })]),
        speed,
      ]),
    );

    const crt = h('input', { type: 'checkbox' }) as HTMLInputElement;
    crt.checked = this.settings.crt;
    crt.addEventListener('change', () => {
      this.settings.crt = crt.checked;
      this.actions.onSettings(this.settings);
    });
    form.appendChild(
      h('div', { class: 'setting-row' }, [
        h('div', { class: 'label' }, ['Effets d’écran', h('small', { text: 'Lignes de balayage, grain, vignettage. Désactivez si l’image fatigue vos yeux.' })]),
        h('label', { class: 'check' }, [crt, h('span', { text: 'Activés' })]),
      ]),
    );

    const gore = h('input', { type: 'checkbox' }) as HTMLInputElement;
    gore.checked = this.settings.gore;
    gore.addEventListener('change', () => {
      this.settings.gore = gore.checked;
      this.actions.onSettings(this.settings);
    });
    form.appendChild(
      h('div', { class: 'setting-row' }, [
        h('div', { class: 'label' }, ['Gore et effets sanglants', h('small', { text: 'Sang, corps et effets de choc. Désactivez pour réduire le contenu graphique ; l’histoire reste la même.' })]),
        h('label', { class: 'check' }, [gore, h('span', { text: 'Activés' })]),
      ]),
    );

    const quality = h('div', { class: 'seg' });
    [
      { v: 'high', l: 'Élevée' },
      { v: 'low', l: 'Performante' },
    ].forEach((q) => {
      const b = h('button', { class: this.settings.quality === q.v ? 'on' : '', type: 'button', text: q.l });
      b.addEventListener('click', () => {
        this.settings.quality = q.v as 'high' | 'low';
        this.actions.onSettings(this.settings);
        Array.from(quality.children).forEach((c) => c.classList.remove('on'));
        b.classList.add('on');
      });
      quality.appendChild(b);
    });
    form.appendChild(
      h('div', { class: 'setting-row' }, [
        h('div', { class: 'label' }, ['Qualité graphique', h('small', { text: 'Réduit les particules et les effets de lumière sur les appareils modestes.' })]),
        quality,
      ]),
    );

    const motion = h('input', { type: 'checkbox' }) as HTMLInputElement;
    motion.checked = this.settings.reduceMotion;
    motion.addEventListener('change', () => {
      this.settings.reduceMotion = motion.checked;
      this.actions.onSettings(this.settings);
    });
    form.appendChild(
      h('div', { class: 'setting-row' }, [
        h('div', { class: 'label' }, ['Réduire les animations', h('small', { text: 'Diminue les mouvements de caméra et les transitions.' })]),
        h('label', { class: 'check' }, [motion, h('span', { text: 'Activé' })]),
      ]),
    );

    const size = h('div', { class: 'seg' });
    ([
      { v: 's', l: 'Petit' },
      { v: 'm', l: 'Normal' },
      { v: 'l', l: 'Grand' },
    ] as const).forEach((s) => {
      const b = h('button', { class: this.settings.textSize === s.v ? 'on' : '', type: 'button', text: s.l });
      b.addEventListener('click', () => {
        this.settings.textSize = s.v;
        this.actions.onSettings(this.settings);
        Array.from(size.children).forEach((c) => c.classList.remove('on'));
        b.classList.add('on');
      });
      size.appendChild(b);
    });
    form.appendChild(
      h('div', { class: 'setting-row' }, [
        h('div', { class: 'label' }, ['Taille du texte', h('small', { text: 'Agrandit l’interface et les dialogues, sans changer le monde.' })]),
        size,
      ]),
    );

    const contrast = h('input', { type: 'checkbox' }) as HTMLInputElement;
    contrast.checked = this.settings.highContrast;
    contrast.addEventListener('change', () => {
      this.settings.highContrast = contrast.checked;
      this.actions.onSettings(this.settings);
    });
    form.appendChild(
      h('div', { class: 'setting-row' }, [
        h('div', { class: 'label' }, ['Contraste élevé', h('small', { text: 'Renforce les textes, les bordures et les panneaux pour les écrans sombres.' })]),
        h('label', { class: 'check' }, [contrast, h('span', { text: 'Activé' })]),
      ]),
    );

    page.appendChild(form);
    page.appendChild(
      h('div', { class: 'notice', style: 'margin-top:24px' }, [
        h('strong', { text: 'Commandes. ' }),
        h('span', {
          text: 'Clavier et souris : ZQSD ou WASD pour marcher (claviers AZERTY, QWERTZ et QWERTY : sur QWERTZ, Z avance et Q va à gauche), Maj pour courir, Ctrl ou C pour s’accroupir, souris pour regarder, clic ou E pour interagir, F pour la lampe torche, Échap pour la pause. Manette : stick gauche pour marcher, stick droit pour regarder, A pour interagir, X pour la lampe. Écran tactile : moitié gauche pour marcher, glisser à droite pour regarder, boutons à l’écran pour interagir et allumer la lampe.',
        }),
      ]),
    );
    root.appendChild(page);
    this.host.appendChild(root);
  }

  showCredits(): void {
    this.host.innerHTML = '';
    Audio.music('menu');
    const root = h('div', { class: 'screen' });
    root.appendChild(
      h('div', { class: 'topbar' }, [
        h('div', { class: 'topbar__brand' }, [h('span', { class: 'topbar__title', text: 'CRÉDITS' }), h('span', { class: 'topbar__sub', text: 'THE LAST CALL' })]),
        button('Retour', 'ghost small', () => this.showMain()),
      ]),
    );
    const page = h('div', { class: 'page credits' });
    page.append(
      h('div', {}, [h('h2', { class: 'display', style: 'font-size:2.2rem', text: 'THE LAST CALL' }), h('p', { class: 'mono small', text: 'Un jeu d’horreur psychologique 3D à la première personne — v4.4 La Présence · Nightmare Cut' })]),
      h('div', {}, [
        h('h3', { text: 'Conception & écriture' }),
        h('p', { text: 'Scénario original, personnages, six nuits et sept fins écrits pour ce jeu. Toute ressemblance avec un centre 911 existant serait une coïncidence regrettable.' }),
      ]),
      h('div', {}, [
        h('h3', { text: 'Programmation' }),
        h('p', { text: 'TypeScript, moteur 3D WebGL 2 maison sans bibliothèque 3D, Vite. Interface HTML/CSS maison, sauvegardes IndexedDB avec secours localStorage, synthèse audio WebAudio.' }),
      ]),
      h('div', {}, [
        h('h3', { text: 'Direction artistique' }),
        h('p', { text: 'Monde 3D à la première personne : pièces, mobilier, personnages et éclairages en géométrie procédurale. Textures, cartes de normales, ombres de la lampe torche, brouillard et bloom générés au chargement. Portraits et illustrations charbon originales. Aucune ressource externe sous licence.' }),
      ]),
      h('div', {}, [
        h('h3', { text: 'Son' }),
        h('p', { text: 'Musique et bruitages synthétisés en temps réel en WebAudio, sans aucun fichier audio externe : deux boucles composées (menu, tension), ambiances propres à chaque nuit, sonneries 911 variables, textures de ligne et de voix. Aucune voix enregistrée : les appels sont écrits.' }),
      ]),
      h('div', {}, [
        h('h3', { text: 'Accessibilité' }),
        h('p', { text: 'Textes redimensionnables par le navigateur, commandes tactiles, réglage de vitesse de texte, réduction des animations, volumes séparés. Le jeu ne bloque jamais l’orientation de l’appareil.' }),
      ]),
      h('div', {}, [
        h('h3', { text: 'Avertissement' }),
        h('p', { text: 'Ce jeu contient des thèmes de deuil, de perte, de détresse psychologique et des scènes de violence graphique fictive (incendie, corps, sang). Un réglage permet de réduire ces effets. Le jeu ne convient pas aux jeunes enfants.' }),
      ]),
      h('div', { class: 'mono small', style: 'margin-top:10px;color:#5c6a66' }, [
        h('div', { text: 'Merci d’avoir décroché.' }),
        h('div', { text: 'Sauvegardez avant de quitter. Les lignes restent ouvertes.' }),
      ]),
    );
    root.appendChild(page);
    this.host.appendChild(root);
  }
}
