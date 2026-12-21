import '../v6_3_sl.css';
import { Audio } from '../core/audio';
import { audioV62AchievementIds, loadAudioV62Store, markAudioMuted, markAudioTweak } from '../core/audio-v62-store';
import { a11yV63AchievementIds, loadA11yV63Store, recordA11ySettings } from '../core/a11y-v63';
import {
  SECOND_LISTEN_LAYERS_TOTAL,
  SECOND_LISTEN_NOTABLE_CALLS,
  loadSecondListenStore,
  secondListenClueCount,
} from '../core/second-listen';
import { SaveSystem } from '../core/save';
import type { SaveMeta, Settings } from '../core/types';
import { dateString, durationString, h } from '../core/util';
import { button } from './common';
import { NIGHT_TITLES } from '../data/characters';
import {
  ACHIEVEMENTS,
  CALLS,
  CLUES,
  CODEX_CALLS,
  CODEX_CHARACTERS,
  CODEX_PLACES,
  ENDINGS,
  POSTLUDES,
  RECORDINGS,
  ensureAllCalls,
  ensureCoreData,
  ensureDossierData,
} from '../data/live';
import { ENDING_COUNT } from '../core/ending-rules';
import { META } from '../data/meta';
import { endingRecord, loadCareer } from '../core/career';
import { REPLAY_ENDING_ORDER, replayVariantFor } from '../core/replay';
import { applyUpdate, isUpdateReady, onPwaChange } from '../core/pwa';
import { announce, bindScreenBack } from '../core/a11y';
import { loadPostludeProgress } from '../core/postlude';
import { fullRunLabel, loadTiming, nightRecordLabel, totalPlayLabel } from '../core/timer';
import { applyI18n, getLocale, setLocale, t, translateText, tr } from '../core/i18n';
import type { CharacterId } from '../core/ines';
import { inesUnlockedByEndings } from '../core/ines';
import { completedNightsForProfile, getActiveProfileId, getProfile, getProfileLocale, profileGet, profileSummary, setProfileLocale } from '../core/profile';
import { profileCompletion } from '../core/completion';
import { ANOMALIES_PER_NIGHT, ANOMALY_NIGHTS, loadAnomalyJournal, type AnomalyKind } from '../core/anomalies';
import { loadNight0State, night0InProgress, night0Unlocked } from '../core/night0';
import { loadNight8State, night8InProgress, night8Unlocked } from '../core/night8';
import { loadNight9State, night9InProgress, night9Unlocked } from '../core/night9';
import { loadNight10State, night10InProgress, night10Unlocked } from '../core/night10';
import { loadNight11State, night11InProgress, night11Unlocked } from '../core/night11';
import { loadNight13State, night13InProgress, night13Unlocked } from '../core/night13';

export interface MenuActions {
  onNewGame: (slot: number, character?: CharacterId) => void;
  onNewGamePlus: (slot: number, variantId: string, character?: CharacterId) => void;
  onProfileChosen?: () => void;
  /** v5.4 — applique la langue du profil après changement de profil. */
  onProfileLocale?: () => Promise<void>;
  /** v5.4 — un appel manqué vient d'être écouté. */
  onMissedPlayed?: (callId: string, clueId: string | undefined) => void;
  /** v5.4 — débloque un succès (tableau, appels manqués) avec toast. */
  onAchievement?: (id: string) => void;
  onContinue: () => void;
  onStory: () => void;
  onLoad: (slot: number) => void;
  onDelete: (slot: number) => void;
  onSettings: (settings: Settings) => void;
  /** v5.0 — rejouer un épilogue jouable depuis la galerie des fins. */
  onPostlude: (endingId: string) => void;
  /** v5.2 — lancer la nuit 7 secrète « La nuit blanche ». */
  onNight7: (slot: number) => void;
  /** v5.6 — lancer la nuit 0 « Le premier appel » (sauvegarde séparée). */
  onNight0?: () => void;
  /** v5.7 — lancer la nuit 8 « Le dernier opérateur » (sauvegarde séparée). */
  onNight8?: () => void;
  /** v5.8 — lancer la nuit 9 « Le fil » (sauvegarde séparée). */
  onNight9?: () => void;
  /** v5.8 — mode autonome « Ligne d'écoute » (QCM, handicaps, top 10 local). */
  onListenLine?: () => void;
  /** v5.9 — lancer la nuit 10 « L'émetteur » (sauvegarde séparée). */
  onNight10?: () => void;
  /** v5.9 — mode autonome « Nuit blanche » (10 nuits, une vie de fiche, top 10 local). */
  onNuitBlaque?: () => void;
  /** v6.0 — lancer la nuit 11 « La dernière nuit » (sauvegarde séparée). */
  onNight11?: () => void;
  /** v6.4 — lancer la nuit 13 « La relève » (sauvegarde séparée). */
  onNight13?: () => void;
  /** v6.0 — mode autonome « Nouvelle partie + » (11 nuits, maîtrise, top 10 local). */
  onNgPlus?: () => void;
  onNewGamePlusMastery?: () => void;
  /** v6.1 — mode Cauchemar (11 nuits, une vie, handicaps). */
  onCauchemar?: () => void;
  onGuide: () => void;
  onCredits: () => void;
  onMainMenu: () => void;
}

export class Menus {
  constructor(
    private host: HTMLElement,
    private actions: MenuActions,
    private settings: Settings,
  ) {
    onPwaChange(() => this.refreshUpdateBanner());
  }

  private settingsScreen: (() => void) | null = null;
  private ringTimer: number | null = null;
  private pendingReplay: string | null = null;
  private codexTab: 'characters' | 'places' | 'calls' | 'clues' | 'recordings' | 'secondlisten' | 'plan' | 'anomalies' | 'board' | 'missed' | 'outgoing' | 'redthread' = 'characters';
  private pendingCharacter: CharacterId = 'leo';

  /** v5.0 — point d'entrée commun des écrans : rôle main, annonce, Échap, focus utile. */
  private present(root: HTMLElement): void {
    setLocale(this.settings.locale);
    applyI18n(root);
    const label = translateText(root.querySelector('.topbar__title')?.textContent?.trim() || 'Menu principal');
    root.setAttribute('role', 'main');
    root.setAttribute('aria-label', label);
    this.host.appendChild(root);
    announce(`${label} — ${t('écran.', 'screen.')}`);
    const backBtn = root.querySelector<HTMLButtonElement>('.topbar .btn');
    if (backBtn) bindScreenBack(root, () => backBtn.click());
    // Priorité à l'onglet actif du dossier, puis au premier bouton d'action ; Retour en dernier recours.
    const target =
      root.querySelector<HTMLElement>('.codex-tabs .on') ??
      root.querySelector<HTMLElement>('.menu__actions .btn, .btn-row .btn, .topbar .btn');
    target?.focus({ preventScroll: true });
  }

  /** v4.6 — a waiting service worker never reloads the game by itself. */
  private mountUpdateBanner(root: HTMLElement): void {
    const existing = root.querySelector('.update-banner');
    if (!isUpdateReady()) {
      existing?.remove();
      return;
    }
    if (existing) return;
    const banner = h('div', { class: 'update-banner', role: 'status' }, [
      h('span', { text: 'Mise à jour prête — la partie en cours reste intacte.' }),
      button('Appliquer', 'primary small', () => {
        applyUpdate();
      }),
    ]);
    root.appendChild(banner);
  }

  private refreshUpdateBanner(): void {
    const menu = this.host.querySelector('.menu');
    if (menu) this.mountUpdateBanner(menu as HTMLElement);
  }

  stopMenuAmbience(): void {
    if (this.ringTimer) window.clearInterval(this.ringTimer);
    this.ringTimer = null;
  }

  /** v5.3 — écran de choix des trois profils (module chargé à la demande). */
  showProfiles(initial = false): void {
    this.stopMenuAmbience();
    this.host.innerHTML = '';
    Audio.music('menu');
    void import('./profiles-screen').then(({ renderProfilesScreen }) => {
      renderProfilesScreen(this.host, {
        initial,
        onChosen: () => {
          this.actions.onProfileChosen?.();
          this.pendingCharacter = 'leo';
          void (async () => {
            await this.actions.onProfileLocale?.();
            this.showMain();
          })();
        },
        onBack: () => this.showMain(),
        onProjection: () => void this.showProjection(),
      });
    });
  }

  /** v5.3 — écran de choix de personnage : Léo, et Inès débloquée par la fin 3. */
  async showCharacterSelect(kind: 'new' | 'replay' = 'new'): Promise<void> {
    await ensureCoreData();
    this.host.innerHTML = '';
    Audio.music('menu');
    const seens = this.readEndings();
    const inesOpen = inesUnlockedByEndings(seens);
    const ending3 = ENDINGS['lastmessage'];
    const replay = kind === 'replay' && this.pendingReplay ? replayVariantFor(this.pendingReplay) : null;
    const root = h('div', { class: 'screen character-screen', 'data-character-select': '1' });
    root.appendChild(
      h('div', { class: 'topbar' }, [
        h('div', { class: 'topbar__brand' }, [
          h('span', { class: 'topbar__title', text: 'THE LAST CALL' }),
          h('span', { class: 'topbar__sub', text: t('CHOIX DU PERSONNAGE', 'CHARACTER SELECT') }),
        ]),
        button(t('Retour', 'Back'), 'ghost small', () => (kind === 'replay' && this.pendingReplay ? void this.showReplay() : this.showMain())),
      ]),
    );
    const page = h('div', { class: 'page character-page' });
    page.appendChild(
      h('div', { class: 'page__head' }, [
        h('h2', { text: t('Qui prend le poste 04 cette nuit ?', 'Who takes desk 04 tonight?') }),
        h('p', {
          text: replay
            ? t(
                `Nouvelle partie + — ${replay.title}. Choisissez qui incarne l’opérateur : Léo, ou Inès si elle est débloquée.`,
                `New game + — ${replay.title}. Choose who plays the operator: Léo, or Inès if she is unlocked.`,
              )
            : t(
                'Léo suit la procédure. Inès note ce que les appelants ne disent pas : son carnet modifie les choix disponibles et révèle deux fins alternatives courtes.',
                'Léo follows procedure. Inès writes down what callers do not say: her notebook changes available choices and reveals two short alternative endings.',
              ),
        }),
      ]),
    );
    const grid = h('div', { class: 'character-grid', role: 'list' });
    grid.appendChild(
      h('article', { class: 'character-card character-card--leo', role: 'listitem', 'data-character': 'leo' }, [
        h('div', { class: 'character-card__glyph', 'aria-hidden': 'true', text: 'L' }),
        h('span', { class: 'tag amber mono', text: t('DISPONIBLE', 'AVAILABLE') }),
        h('h3', { class: 'character-card__name', text: 'Léo' }),
        h('div', { class: 'character-card__role mono', text: t('OPÉRATEUR DE NUIT — POSTE 04', 'NIGHT OPERATOR — DESK 04') }),
        h('p', { text: t('L’opérateur habituel. Six nuits, les appels du standard, le carnet d’indices classique et les treize fins.', 'The usual operator. Six nights, switchboard calls, the classic clue notebook and all thirteen endings.') }),
        h('div', { class: 'character-card__actions' }, [
          button(replay ? t('Incarner Léo — écho', 'Play as Léo — echo') : t('Incarner Léo', 'Play as Léo'), 'primary character-choose character-choose--leo', () => {
            Audio.sfx('click');
            this.pendingCharacter = 'leo';
            this.showSlots('new');
          }),
        ]),
      ]),
    );
    const inesCard = h('article', { class: `character-card character-card--ines${inesOpen ? '' : ' is-locked'}`, role: 'listitem', 'data-character': 'ines', 'data-unlocked': inesOpen ? '1' : '0' }, [
      h('div', { class: 'character-card__glyph', 'aria-hidden': 'true', text: 'I' }),
      h('span', { class: `tag mono${inesOpen ? ' teal' : ''}`, text: inesOpen ? t('DÉBLOQUÉE', 'UNLOCKED') : t('VERROUILLÉE', 'LOCKED') }),
      h('h3', { class: 'character-card__name', text: 'Inès' }),
      h('div', { class: 'character-card__role mono', text: t('VEILLEUSE DE NUIT — CARNET D’ANNOTATIONS', 'NIGHT WATCH — ANNOTATION NOTEBOOK') }),
      h('p', {
        text: inesOpen
          ? t('Nuits 1 à 6 jouables avec elle : mêmes appels, dialogues et indices vus autrement. Chaque nuit, une annotation rejoint son carnet et débloque un choix supplémentaire.', 'Nights 1 to 6 playable with her: same calls, dialogues and clues seen differently. Each night, an annotation joins her notebook and unlocks an extra choice.')
          : t(`Terminez la fin 3 « ${ending3?.title ?? 'LE DERNIER MESSAGE'} » pour débloquer Inès.`, `Finish ending 3 “${ending3?.title ?? 'THE LAST MESSAGE'}” to unlock Inès.`),
      }),
      h('div', { class: 'character-card__actions' }, [
        inesOpen
          ? button(replay ? t('Incarner Inès — écho', 'Play as Inès — echo') : t('Incarner Inès', 'Play as Inès'), 'primary teal character-choose character-choose--ines', () => {
              Audio.sfx('click');
              this.pendingCharacter = 'ines';
              this.showSlots('new');
            })
          : h('button', {
              class: 'btn character-choose character-choose--ines',
              type: 'button',
              disabled: 'disabled',
              'aria-disabled': 'true',
              'data-locked-reason': t('Débloquée par la fin 3', 'Unlocked by ending 3'),
              text: t('Débloquer Inès — fin 3', 'Unlock Inès — ending 3'),
            }),
      ]),
    ]);
    grid.appendChild(inesCard);
    page.appendChild(grid);
    page.appendChild(
      h('div', { class: 'notice', style: 'margin-top:20px' }, [
        h('strong', { text: t('Deux façons de tenir la ligne. ', 'Two ways to hold the line. ') }),
        h('span', { text: t('Les fins, succès, codex et chronos restent propres au profil actif.', 'Endings, achievements, codex and stopwatches stay specific to the active profile.') }),
      ]),
    );
    root.appendChild(page);
    this.present(root);
  }

  showMain(): void {
    this.pendingReplay = null;
    this.host.innerHTML = '';
    Audio.music('menu');
    Audio.setNight(1);
    Audio.ambience_('lobby');
    Audio.setRain(true);
    if (this.ringTimer) window.clearInterval(this.ringTimer);
    this.ringTimer = window.setInterval(() => {
      if (!document.hidden) Audio.menuRing();
    }, 21000);
    const wave = h(
      'div',
      { class: 'menu__wave', 'aria-hidden': 'true' },
      Array.from({ length: 24 }, (_, i) => h('i', { style: `animation-delay:${(i % 8) * 0.22}s;height:${14 + ((i * 37) % 58)}%` })),
    );
    const found = this.readEndings();
    const achievements = this.readAchievements();
    const career = loadCareer(found);
    const timing = loadTiming();
    const activeProfile = getProfile(getActiveProfileId());
    const anomalyTotal = loadAnomalyJournal().length;
    const decorate = (btn: HTMLButtonElement, sub: string, badge = '', icon = ''): HTMLButtonElement => {
      btn.classList.add('menu-btn');
      const label = btn.querySelector('span');
      if (label) label.classList.add('menu-btn__label');
      if (icon) btn.insertBefore(h('span', { class: 'menu-btn__icon', 'aria-hidden': 'true', text: icon }), btn.firstChild);
      btn.appendChild(h('span', { class: 'menu-btn__sub', text: sub }));
      if (badge) btn.appendChild(h('span', { class: 'menu-btn__badge mono', text: badge }));
      return btn;
    };
    // v6.1 — menu principal réorganisé : Jouer, Continuer, Galerie, Dossier, Modes, Réglages.
    const playBtn = decorate(button(t('Jouer', 'Play'), '', () => this.showCharacterSelect('new')), t('Nouvelle partie — choisir Léo ou Inès au poste 04', 'New game — choose Léo or Inès at desk 04'), t('NOUVELLE PARTIE', 'NEW GAME'), '▶');
    playBtn.dataset.menuMain = 'play';
    const contBtn = decorate(button(t('Continuer', 'Continue'), 'primary', () => this.actions.onContinue()), t('Reprendre la nuit en cours', 'Resume the current night'), '', '▸');
    contBtn.dataset.menuMain = 'continue';
    contBtn.dataset.primaryAction = 'continue';
    const galleryBtn = decorate(button(t('Galerie', 'Gallery'), '', () => void this.showEndings()), t('Fins découvertes, épilogues, cinémathèque et succès', 'Discovered endings, epilogues, cutscenes and achievements'), `${found.length} / ${ENDING_COUNT}`, '☾');
    galleryBtn.dataset.menuMain = 'gallery';
    galleryBtn.dataset.menuGallery = '1';
    const dossierBtn = decorate(button(t('Dossier', 'Dossier'), '', () => void this.showCodex()), t('Bellgrave : personnages, lieux, appels, indices, bandes', 'Bellgrave: characters, places, calls, clues, tapes'), `${META.codexTotal} ${t('entrées', 'entries')}`, '◈');
    dossierBtn.dataset.menuMain = 'dossier';
    dossierBtn.dataset.menuDossier = '1';
    const modesBtn = decorate(button(t('Modes', 'Modes'), '', () => this.showModes()), t('Cauchemar, Nuit blanche, Nouvelle partie +, Ligne d’écoute, La Boucle, Archives', 'Nightmare, White Night, New Game +, Listen Line, The Loop, Archives'), t('6 MODES', '6 MODES'), '✦');
    modesBtn.dataset.menuMain = 'modes';
    modesBtn.dataset.menuModes = '1';
    const settingsBtn = decorate(button(t('Réglages', 'Settings'), '', () => this.showSettings()), t('Accessibilité, taille du texte, son, langue, affichage', 'Accessibility, text size, sound, language, display'), '', '⚙');
    settingsBtn.dataset.menuMain = 'settings';
    settingsBtn.dataset.menuSettings = '1';

    const root = h('div', { class: 'menu menu--v51 menu--v52 menu--v61', 'data-version': META.version, 'data-active-profile': String(activeProfile.id) }, [
      h('div', { class: 'menu__bg', style: `background-image:url('${import.meta.env.BASE_URL}art/scenes/title-v61.svg')` }),
      h('div', { class: 'menu__scrim', 'aria-hidden': 'true' }),
      h('div', { class: 'menu__rain', 'aria-hidden': 'true' }),
      h('div', { class: 'menu__dust', 'aria-hidden': 'true' }, Array.from({ length: 18 }, (_, i) => h('i', { style: `left:${(i * 29 + 7) % 100}%;animation-delay:${(i % 7) * 0.9}s;animation-duration:${7 + (i % 5) * 1.6}s` }))),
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
        h('div', { class: 'menu__profile', 'data-profile-bar': '1' }, [
          h('span', { class: 'mono small', text: `${t('PROFIL', 'PROFILE')} ${activeProfile.id} — ${getLocale() === 'en' && /^Profil [123]$/.test(activeProfile.name) ? activeProfile.name.replace('Profil', 'Profile') : activeProfile.name}` }),
          h('span', { class: 'mono small menu__completion', 'data-completion': String(profileSummary(activeProfile.id).completion), text: `${t('COMPLÉTION', 'COMPLETION')} ${profileSummary(activeProfile.id).completion} %` }),
          button(t('Changer de profil', 'Switch profile'), 'ghost small', () => this.showProfiles(false)),
        ]),
      ]),
      h('div', { class: 'menu__layout' }, [
        h('section', { class: 'menu__hero' }, [
          h('div', { class: 'menu__eyebrow', text: 'SURVIVAL HORROR 3D — CENTRE 911 DE BELLGRAVE' }),
          h('h1', { class: 'menu__title' }, [h('span', { text: 'THE LAST' }), h('span', { text: 'CALL' })]),
          h('div', { class: 'menu__tagline mono', text: t('LE PLATEAU D’ENQUÊTE — ÉDITION 6.4', 'THE INVESTIGATION BOARD — EDITION 6.4') }),
          h('p', {
            class: 'menu__line',
            text: 'Bellgrave, 23 h 00. Un enfant a appelé pendant l’incendie de 2011. Personne n’a décroché. Quinze ans plus tard, il prend le poste. La ligne est toujours ouverte.',
          }),
          h('div', { class: 'menu__signal', 'aria-hidden': 'true' }, [h('i'), h('i'), h('i'), h('i'), h('i'), h('span', { text: 'LIGNE 0 — EN ATTENTE DEPUIS 15 ANS' })]),
          h('div', { class: 'menu__stats' }, [
            h('span', {}, [h('b', { text: `${found.length} / ${ENDING_COUNT}` }), h('small', { text: 'FINS' })]),
            h('span', {}, [h('b', { text: `${achievements.length} / ${META.achievements}` }), h('small', { text: 'SUCCÈS' })]),
            h('span', {}, [h('b', { text: String(career.runsCompleted) }), h('small', { text: 'PARTIES' })]),
            h('span', {}, [h('b', { text: String(career.uniqueClues.length) }), h('small', { text: 'INDICES' })]),
          ]),
          h('div', { class: 'menu__records', 'data-records': '1', 'aria-label': t('Meilleurs temps', 'Best times') }, [
            h('div', { class: 'menu__records-head mono' }, [
              h('span', { text: t('MEILLEURS TEMPS', 'BEST TIMES') }),
              h('span', { class: 'dim', text: `${t('Temps total joué', 'Total play time')} : ${totalPlayLabel(timing)}` }),
            ]),
            h('div', { class: 'menu__records-grid' }, [
              ...[1, 2, 3, 4, 5, 6].map((n) =>
                h('span', { class: 'record-chip mono', 'data-record-night': String(n) }, [h('small', { text: `N${n}` }), h('b', { text: nightRecordLabel(timing, n) })]),
              ),
              timing.bestByNight['7']
                ? h('span', { class: 'record-chip record-chip--n7 mono', 'data-record-night': '7' }, [h('small', { text: 'N7' }), h('b', { text: nightRecordLabel(timing, 7) })])
                : null,
            ]),
            h('div', { class: 'menu__records-foot small dim' }, [
              h('span', { text: `${t('Partie complète', 'Full run')} : ${fullRunLabel(timing)}` }),
              timing.badgeSix
                ? h('span', { class: 'tag amber', 'data-badge-six': '1', text: t('BADGE SIX NUITS D’AFFILÉE', 'SIX NIGHTS IN A ROW BADGE') })
                : h('span', { class: 'tag', text: t('Badge six nuits d’affilée : —', 'Six nights in a row badge: —') }),
            ]),
          ]),
        ]),
        h('section', { class: 'menu__panel', 'aria-label': t('Actions du menu principal', 'Main menu actions') }, [
          h('div', { class: 'menu__panel-head' }, [h('span', { class: 'mono', text: t('POSTE 04 — MENU PRINCIPAL', 'DESK 04 — MAIN MENU') }), h('span', { class: 'mono dim', text: `v${META.version.replace(/\.0$/, '')}` })]),
          h('div', { class: 'menu__actions menu__primary menu__six', 'data-arrow-nav': '1' }, [playBtn, contBtn, galleryBtn, dossierBtn, modesBtn, settingsBtn]),
          h('p', { class: 'menu__six-note small dim', text: t('Six entrées : jouer, continuer, explorer la galerie et le dossier, choisir un mode, régler l’affichage et le son.', 'Six entries: play, continue, explore the gallery and dossier, pick a mode, tune display and sound.') }),
        ]),
      ]),
      h('div', { class: 'menu__footer' }, [
        h('span', { text: t('THE LAST CALL — v6.4 LE PLATEAU D’ENQUÊTE · 24 FINS, 120 SUCCÈS, PLATEAU, DOUTE, NUIT 13 · NIGHTMARE CUT 3D', 'THE LAST CALL — v6.4 THE INVESTIGATION BOARD · 24 ENDINGS, 120 ACHIEVEMENTS, BOARD, DOUBT, NIGHT 13 · NIGHTMARE CUT 3D') }),
        h('span', { text: `${t('FINS', 'ENDINGS')} ${found.length} / ${ENDING_COUNT}` }),
        h('span', { text: `${t('SUCCÈS', 'ACHIEVEMENTS')} ${achievements.length} / ${META.achievements}` }),
        h('span', { text: `${t('ANOMALIES', 'ANOMALIES')} ${anomalyTotal} / ${ANOMALY_NIGHTS.length * ANOMALIES_PER_NIGHT}` }),
        h('span', { text: `${t('CARRIÈRE', 'CAREER')} ${career.runsCompleted} ${t('PARTIE', 'RUN')}${career.runsCompleted > 1 ? 'S' : ''}` }),
        h('span', { text: t('Aucune connexion requise • Sauvegarde locale', 'No connection required • Local save') }),
        h('span', { text: t('Casque recommandé', 'Headphones recommended') }),
      ]),
    ]);
    root.classList.add('menu--v53');
    this.present(root);
    this.mountUpdateBanner(root);

    void SaveSystem.latest().then((latest) => {
      const cont = root.querySelector('[data-menu-main="continue"]') as HTMLButtonElement | null;
      if (!cont) return;
      // Never leave this button dead: with no save it opens the slot picker.
      if (!latest) {
        cont.classList.add('no-save');
        cont.appendChild(h('span', { class: 'key', text: t('Aucune sauvegarde', 'No save') }));
      } else {
        const sub = h('span', { class: 'key', text: `${t('NUIT', 'NIGHT')} ${latest.night} — ${NIGHT_TITLES[latest.night] ?? ''}` });
        cont.appendChild(sub);
      }
    });
  }

  /** v6.1 — Modes : tous les modes autonomes, archives, nuits et sauvegardes. */
  showModes(): void {
    this.host.innerHTML = '';
    Audio.music('menu');
    Audio.ambience_('lobby');
    const found = this.readEndings();
    const achievements = this.readAchievements();
    const night7Open = found.includes('echo_zero');
    const root = h('div', { class: 'screen modes-screen' });
    root.appendChild(
      h('div', { class: 'topbar' }, [
        h('div', { class: 'topbar__brand' }, [h('span', { class: 'topbar__title', text: t('MODES & ARCHIVES', 'MODES & ARCHIVES') }), h('span', { class: 'topbar__sub', text: 'THE LAST CALL' })]),
        button(t('Retour', 'Back'), 'ghost small', () => this.showMain()),
      ]),
    );
    const page = h('div', { class: 'page modes-page' });
    page.appendChild(
      h('div', { class: 'page__head' }, [
        h('h2', { text: t('Choisir un mode', 'Choose a mode') }),
        h('p', { text: t('Les modes autonomes ont leurs propres sauvegardes et classements locaux. Aucun ne touche aux sauvegardes tlc.*.v1 de la campagne.', 'Standalone modes have their own saves and local leaderboards. None touches the campaign’s tlc.*.v1 saves.') }),
      ]),
    );
    const decorate = (btn: HTMLButtonElement, sub: string, badge = '', icon = ''): HTMLButtonElement => {
      btn.classList.add('menu-btn', 'menu-btn--wide');
      const label = btn.querySelector('span');
      if (label) label.classList.add('menu-btn__label');
      if (icon) btn.insertBefore(h('span', { class: 'menu-btn__icon', 'aria-hidden': 'true', text: icon }), btn.firstChild);
      btn.appendChild(h('span', { class: 'menu-btn__sub', text: sub }));
      if (badge) btn.appendChild(h('span', { class: 'menu-btn__badge mono', text: badge }));
      return btn;
    };
    const section = (title: string, buttons: HTMLButtonElement[]): HTMLElement =>
      h('section', { class: 'modes-section' }, [h('h3', { class: 'mono', text: title }), h('div', { class: 'modes-grid' }, buttons)]);

    const cauchemarBtn = decorate(button(t('Cauchemar', 'Nightmare'), 'primary', () => this.actions.onCauchemar?.()), t('Les 11 nuits enchaînées, une seule vie, indices retirés des fiches, handicap tiré au hasard à chaque nuit, top 10 local hors ligne', 'All 11 nights chained, one single life, clues removed from the sheets, a random handicap each night, offline local top 10'), t('NOUVEAU — 11 NUITS, 1 VIE', 'NEW — 11 NIGHTS, 1 LIFE'), '☠');
    cauchemarBtn.dataset.menuCauchemar = '1';
    const nuitBlaqueBtn = decorate(button(t('Nuit blanche', 'White Night'), '', () => this.actions.onNuitBlaque?.()), t('Enchaînez dix nuits avec une seule vie de fiche, un score global et un classement local top 10', 'Chain ten nights with a single sheet life, an overall score and a local top 10'), t('DÉFI 10 NUITS', '10-NIGHT RUN'), '✦');
    nuitBlaqueBtn.setAttribute('data-menu-nuitblanche', '1');
    const ngMasteryBtn = decorate(button(t('Nouvelle partie + — Maîtrise', 'New Game + — Mastery'), '', () => this.actions.onNgPlus?.()), t('Rejouez les 11 nuits (1 à 11) avec les connaissances acquises : appels déjà entendus signalés, score de maîtrise par nuit et top 10 local', 'Replay all 11 nights (1 to 11) with the knowledge you have acquired: heard calls flagged, per-night mastery score and local top 10'), t('11 NUITS', '11 NIGHTS'), '✦');
    ngMasteryBtn.setAttribute('data-menu-ngplus', '1');
    const listenLineBtn = decorate(button(t('Ligne d’écoute', 'Listen Line'), '', () => this.actions.onListenLine?.()), t('Rejouez une nuit en QCM avec un handicap : sans journal, sans sous-titres, horloge réduite, une seule chance', 'Replay a night as a quiz with a handicap: no notebook, no subtitles, reduced clock, one chance'), t('4 HANDICAPS', '4 HANDICAPS'), '◎');
    listenLineBtn.setAttribute('data-menu-listenline', '1');
    const loopBtn = decorate(button(t('La Boucle', 'The Loop'), '', () => void this.showLoop()), t('Nuit sans fin : mémoire qui se dégrade, score et classement local', 'Endless night: memory breaks down, score and local leaderboard'), t('HORS PARCOURS', 'SIDE MODE'), '∞');
    const n7Btn = night7Open
      ? decorate(button(t('Nuit 7 — La nuit blanche', 'Night 7 — The White Night'), 'night7', () => this.showSlots('night7')), t('Nuit bonus secrète — débloquée après la fin 8', 'Secret bonus night — unlocked after ending 8'), t('SECRÈTE', 'SECRET'), '❄')
      : null;
    const nightsBtn = decorate(button(t('Menu des nuits', 'Night menu'), '', () => this.showNights()), t('Nuit 0, nuits 1 à 7, nuit 8, nuit 9, nuit 10, nuit 11 — La dernière nuit et nuit 13 — La relève, sauvegardes', 'Night 0, nights 1–7, Night 8, Night 9, Night 10, Night 11 — The Last Night and Night 13 — The Relief, saves'), t('13 NUITS', '13 NIGHTS'), '☰');
    const archivesBtn = decorate(button(t('Archives — appels', 'Archives — calls'), '', () => void this.showArchives()), t('Réécoutez les appels déjà entendus : sous-titres, annotation de l’indice, saut vers le Dossier', 'Replay heard calls: subtitles, clue annotation, jump to the Dossier'), t('MODE ARCHIVES', 'ARCHIVE MODE'), '◉');
    archivesBtn.setAttribute('data-menu-archives', '1');
    const projectionBtn = decorate(button(t('Salle de projection', 'Projection room'), '', () => void this.showProjection()), t('Revoyez les 43 cinématiques illustrées : pause, chapitres, reprise', 'Replay all 43 illustrated cutscenes: pause, chapters, resume'), t('CINÉMATHÈQUE', 'CUTSCENES'), '▷');
    const listenBtn = decorate(button(t('Mode écoute', 'Listen mode'), '', () => void this.showListen()), t('Relire les bandes avec sous-titres, pause et vitesse', 'Replay tapes with subtitles, pause and speed'), `${META.codexRecordings} ${t('bandes', 'tapes')}`, '♫');
    const freeListenBtn = decorate(button(t('Écoute libre', 'Free listen'), '', () => void this.showFreeListen()), t('Rejouez n’importe quel appel des 12 nuits depuis le Dossier : transcription, son, progression par nuit, hors ligne', 'Replay any call of the 12 nights from the Dossier: transcript, sound, progress per night, offline'), t('12 NUITS', '12 NIGHTS'), '☊');
    freeListenBtn.setAttribute('data-menu-freelisten', '1');
    const loadBtn = decorate(button(t('Sauvegardes', 'Saves'), '', () => this.showSlots('load')), t('Charger une sauvegarde locale', 'Load a local save'), '', '▤');
    const achBtn = decorate(button(t('Succès & carrière', 'Achievements & career'), '', () => void this.showAchievements()), t('Progression, statistiques et records', 'Progress, statistics and records'), `${achievements.length} / ${META.achievements}`, '★');
    const guideBtn = decorate(button(t('Guide du poste 04', 'Desk 04 guide'), '', () => this.actions.onGuide()), t('Aide, commandes, conseils de nuit', 'Help, controls, night tips'), '', '?');
    const storyBtn = decorate(button(t('L’histoire jusqu’ici', 'Story so far'), '', () => this.actions.onStory()), t('Résumé des nuits précédentes', 'Summary of previous nights'), '', '≡');
    const creditsBtn = decorate(button(t('Crédits', 'Credits'), '', () => this.showCredits()), t('Générique et mentions', 'Credits and notices'), '', '·');

    page.appendChild(section(t('DÉFIS', 'CHALLENGES'), [cauchemarBtn, nuitBlaqueBtn, ngMasteryBtn, listenLineBtn, loopBtn]));
    page.appendChild(section(t('NUITS, ARCHIVES & SAUVEGARDES', 'NIGHTS, ARCHIVES & SAVES'), [nightsBtn, ...(n7Btn ? [n7Btn] : []), archivesBtn, freeListenBtn, projectionBtn, listenBtn, loadBtn]));
    page.appendChild(section(t('AIDE & COMPLÉMENTS', 'HELP & EXTRAS'), [achBtn, guideBtn, storyBtn, creditsBtn]));
    root.appendChild(page);
    this.present(root);
  }

  showSlots(mode: 'new' | 'load' | 'save' | 'night7'): void {
    if (mode !== 'new') {
      this.pendingReplay = null;
      if (mode !== 'night7') this.pendingCharacter = 'leo';
    }
    const replay = mode === 'new' && this.pendingReplay ? replayVariantFor(this.pendingReplay) : null;
    const chosen: CharacterId = mode === 'new' ? this.pendingCharacter : 'leo';
    this.host.innerHTML = '';
    Audio.music('menu');
    const root = h('div', { class: 'screen', 'data-character': chosen });
    root.appendChild(
      h('div', { class: 'topbar' }, [
        h('div', { class: 'topbar__brand' }, [
          h('span', { class: 'topbar__title', text: 'THE LAST CALL' }),
          h('span', { class: 'topbar__sub', text: replay ? t('NOUVELLE PARTIE + — ÉCHO', 'NEW GAME + — ECHO') : mode === 'night7' ? t('NUIT 7 — LA NUIT BLANCHE', 'NIGHT 7 — THE WHITE NIGHT') : t('SÉLECTION DE SAUVEGARDE', 'SAVE SELECTION') }),
        ]),
        button('Retour', 'ghost small', () => (mode === 'new' ? this.showCharacterSelect(replay ? 'replay' : 'new') : this.showMain())),
      ]),
    );
    const page = h('div', { class: 'page', 'data-replay': replay ? replay.ending : '', 'data-slots-mode': mode, 'data-character': chosen });
    page.appendChild(
      h('div', { class: 'page__head' }, [
        h('h2', { text: replay ? `${t('Nouvelle partie + —', 'New game + —')} ${replay.title}` : mode === 'new' ? t('Nouvelle partie', 'New game') : mode === 'night7' ? t('Nuit 7 — La nuit blanche', 'Night 7 — The White Night') : t('Sauvegardes', 'Saves') }),
        h('p', {
          text: replay
            ? `${replay.tagline} ${t('Choisissez un emplacement : les six nuits recommencent avec cet écho, sans le prologue. Une sauvegarde existante n’est écrasée qu’après confirmation.', 'Choose a slot: the six nights restart with this echo, without the prologue. An existing save is overwritten only after confirmation.')}`
            : mode === 'new'
              ? t(`Personnage : ${chosen === 'ines' ? 'Inès — son carnet modifie les choix et révèle deux fins alternatives.' : 'Léo — carnet d’indices classique.'} Choisissez un emplacement. La progression est sauvegardée automatiquement dans cet emplacement. Une sauvegarde existante n’est écrasée qu’après confirmation.`, `Character: ${chosen === 'ines' ? 'Inès — her notebook changes choices and reveals two alternative endings.' : 'Léo — classic clue notebook.'} Choose a slot. Progress is saved automatically in this slot. An existing save is overwritten only after confirmation.`)
              : mode === 'night7'
                ? t('Choisissez un emplacement : la nuit blanche se joue depuis son propre départ, sans écraser les six nuits classiques. Une sauvegarde existante n’est écrasée qu’après confirmation.', 'Choose a slot: the White Night starts from its own beginning, without overwriting the six classic nights. An existing save is overwritten only after confirmation.')
                : t('Les sauvegardes sont stockées dans ce navigateur. Elles ne sont pas synchronisées entre appareils.', 'Saves are stored in this browser. They are not synced between devices.'),
        }),
      ]),
    );
    const list = h('div', { class: 'slots' });
    page.appendChild(list);
    root.appendChild(page);
    this.present(root);

    void SaveSystem.list().then((metas) => {
      const byslot = new Map(metas.map((m) => [m.slot, m]));
      for (let slot = 1; slot <= 3; slot++) {
        list.appendChild(this.slotRow(slot, byslot.get(slot), mode));
      }
      const auto = mode === 'night7' ? undefined : byslot.get(0);
      if (auto) {
        list.appendChild(
          h('div', { class: 'slot', style: 'opacity:.85' }, [
            h('div', { class: 'slot__no', text: 'A' }),
            h('div', {}, [
              h('div', { class: 'slot__night', text: `${t('SAUVEGARDE AUTOMATIQUE', 'AUTO SAVE')} — ${t('NUIT', 'NIGHT')} ${auto.night} · ${NIGHT_TITLES[auto.night] ?? ''}` }),
              h('div', { class: 'slot__meta', text: `${auto.clock} • ${durationString(auto.playSeconds)} ${t('de jeu', 'played')} • ${dateString(auto.savedAt)}` }),
            ]),
            h('div', { class: 'slot__actions' }, [button(t('Charger', 'Load'), 'small', () => this.actions.onLoad(0))]),
          ]),
        );
      }
      const note = h('div', { class: 'notice', style: 'margin-top:18px' }, [
        h('strong', { text: `${t('Sauvegarde locale.', 'Local save.')} ` }),
        h('span', {
          text: t('Effacez les données du site et vos sauvegardes seront perdues. Le jeu fonctionne hors ligne et ne crée aucun compte.', 'If you clear site data, your saves will be lost. The game works offline and creates no account.'),
        }),
      ]);
      page.appendChild(note);
      applyI18n(page);
    });
  }

  private slotRow(slot: number, meta: SaveMeta | undefined, mode: 'new' | 'load' | 'save' | 'night7'): HTMLElement {
    const actions: HTMLElement[] = [];
    const replayId = mode === 'new' && this.pendingReplay && replayVariantFor(this.pendingReplay) ? this.pendingReplay : null;
    const launch = () =>
      mode === 'night7'
        ? this.actions.onNight7(slot)
        : replayId
          ? this.actions.onNewGamePlus(slot, replayId, this.pendingCharacter)
          : this.actions.onNewGame(slot, this.pendingCharacter);
    if (meta) {
      if (mode !== 'new') actions.push(button(t('Charger', 'Load'), 'small primary', () => this.actions.onLoad(slot)));
      if (mode === 'new' || mode === 'night7')
        actions.push(
          button(mode === 'night7' ? t('Lancer la nuit blanche', 'Start the White Night') : replayId ? t('Nouvelle partie +', 'New game +') : t('Nouvelle partie', 'New game'), 'small', () => {
            const msg = mode === 'night7'
              ? t(`Écraser la sauvegarde de l’emplacement ${slot} par la nuit blanche ?`, `Overwrite slot ${slot} save with the White Night?`)
              : t(`Écraser la sauvegarde de l’emplacement ${slot} ?`, `Overwrite slot ${slot} save?`);
            if (confirm(msg)) launch();
          }),
        );
      actions.push(button(t('Effacer', 'Delete'), 'small danger', () => {
        if (confirm(t(`Effacer la sauvegarde ${slot} ?`, `Delete save ${slot}?`))) {
          void SaveSystem.remove(slot).then(() => this.showSlots(mode));
        }
      }));
    } else if (mode !== 'load' || true) {
      actions.push(button(mode === 'night7' ? t('Lancer la nuit blanche', 'Start the White Night') : replayId ? t('Relancer ici', 'Start here') : t('Commencer', 'Start'), 'small primary', () => launch()));
    }
    void mode;
    return h('div', { class: 'slot' }, [
      h('div', { class: 'slot__no', text: String(slot).padStart(2, '0') }),
      h('div', {}, [
        meta
          ? h('div', { class: 'slot__night', text: `${t('NUIT', 'NIGHT')} ${meta.night} — ${NIGHT_TITLES[meta.night] ?? ''}` })
          : h('div', { class: 'slot__empty', text: t('Emplacement vide', 'Empty slot') }),
        meta
          ? h('div', { class: 'slot__meta', text: `${meta.clock} • ${durationString(meta.playSeconds)} ${t('de jeu', 'played')} • ${dateString(meta.savedAt)}` })
          : h('div', { class: 'slot__meta', text: t('Aucune progression enregistrée', 'No saved progress') }),
      ]),
      h('div', { class: 'slot__actions' }, actions),
    ]);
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

  /** v4.5 — Nouvelle partie + : choisir l'écho d'une fin déjà obtenue. */
  async showReplay(): Promise<void> {
    await Promise.all([ensureCoreData(), ensureAllCalls()]);
    this.pendingReplay = null;
    this.host.innerHTML = '';
    Audio.music('menu');
    const found = this.readEndings();
    const foundSet = new Set(found);
    loadCareer(found);
    const root = h('div', { class: 'screen' });
    root.appendChild(
      h('div', { class: 'topbar' }, [
        h('div', { class: 'topbar__brand' }, [
          h('span', { class: 'topbar__title', text: 'NOUVELLE PARTIE +' }),
          h('span', { class: 'topbar__sub', text: 'ÉCHOS DES FINS' }),
        ]),
        button('Retour', 'ghost small', () => this.showMain()),
      ]),
    );
    const page = h('div', { class: 'page' });
    page.appendChild(
      h('div', { class: 'page__head' }, [
        h('h2', { text: 'Rejouer les six nuits autrement' }),
        h(
          'p',
          {
            text: 'Chaque fin déjà obtenue ouvre un écho : les appels et l’histoire restent les mêmes, mais un personnage agit autrement, un appel arrive plus tôt ou plus tard, un indice d’écho s’ajoute au carnet et la silhouette est plus rapide et plus discrète. Le prologue est sauté.',
          },
        ),
      ]),
    );
    const available = REPLAY_ENDING_ORDER.filter((id) => foundSet.has(id));
    const grid = h('div', { class: 'replay-grid' });
    for (const id of available) {
      const v = replayVariantFor(id);
      if (!v) continue;
      const clueTitle = CLUES[v.extraClue]?.title ?? v.extraClue;
      const call = CALLS[v.callId];
      const card = h('div', { class: 'replay-card', 'data-echo': v.ending }, [
        h('div', { class: 'ending-card__no', text: `ÉCHO — FIN « ${ENDINGS[id]?.title ?? id} »` }),
        h('div', { class: 'replay-card__title', text: v.title }),
        h('p', { class: 'replay-card__tag', text: v.tagline }),
        h('ul', { class: 'replay-lines' }, [
          h('li', { 'data-variation': 'character' }, [h('b', { text: 'PERSONNAGE · ' }), h('span', { text: `${v.characterName} — ${v.characterShift}` })]),
          h('li', { 'data-variation': 'call' }, [
            h('b', { text: `APPEL ${v.callShift === 'early' ? 'AVANCÉ' : 'RETARDÉ'} · ` }),
            h('span', { text: `${v.callShiftText} (${call?.label ?? v.callLabel})` }),
          ]),
          h('li', { 'data-variation': 'clue' }, [h('b', { text: 'INDICE AJOUTÉ · ' }), h('span', { text: `${clueTitle} — ${CLUES[v.extraClue]?.text ?? ''}` })]),
          h('li', { 'data-variation': 'presence' }, [h('b', { text: 'SILHOUETTE · ' }), h('span', { text: v.presenceText })]),
        ]),
        button('Relancer les six nuits', 'primary small', () => {
          this.pendingReplay = v.ending;
          this.showCharacterSelect('replay');
        }),
      ]);
      grid.appendChild(card);
    }
    page.appendChild(grid);
    if (!available.length) {
      page.appendChild(h('div', { class: 'notice', text: 'Aucun écho disponible. Obtenez d’abord une fin pour débloquer la Nouvelle partie +.' }));
    }
    page.appendChild(
      h('div', { class: 'notice', style: 'margin-top:22px' }, [
        h('strong', { text: t(`${available.length} écho${available.length > 1 ? 's' : ''} disponible${available.length > 1 ? 's' : ''}. `, `${available.length} echo${available.length > 1 ? 'es' : ''} available. `) }),
        h('span', { text: 'Chaque écho est lié à une fin déjà vue. Votre carrière et vos fins restent enregistrées dans ce navigateur.' }),
      ]),
    );
    root.appendChild(page);
    this.present(root);
  }

  async showAchievements(): Promise<void> {
    await ensureCoreData();
    this.host.innerHTML = '';
    Audio.music('menu');
    const found = new Set(this.readAchievements());
    const foundEndings = this.readEndings();
    const career = loadCareer(foundEndings);
    const root = h('div', { class: 'screen' });
    root.appendChild(
      h('div', { class: 'topbar' }, [
        h('div', { class: 'topbar__brand' }, [h('span', { class: 'topbar__title', text: 'SUCCÈS & CARRIÈRE' }), h('span', { class: 'topbar__sub', text: 'THE LAST CALL' })]),
        button('Retour', 'ghost small', () => this.showMain()),
      ]),
    );
    const page = h('div', { class: 'page' });
    page.appendChild(
      h('div', { class: 'page__head' }, [
        h('h2', { text: 'Ce que la ligne a retenu' }),
        h('p', { text: 'Les succès et la carrière sont enregistrés dans ce navigateur. Ils ne modifient ni l’histoire ni les sauvegardes.' }),
      ]),
    );
    const timing = loadTiming();
    const stats: Array<{ key: string; label: string; value: string }> = [
      { key: 'runs', label: t('PARTIES TERMINÉES', 'RUNS COMPLETED'), value: String(career.runsCompleted) },
      { key: 'calls', label: t('APPELS TRAITÉS', 'CALLS HANDLED'), value: String(career.callsHandled) },
      { key: 'clues', label: t('INDICES DÉCOUVERTS', 'CLUES DISCOVERED'), value: `${career.uniqueClues.length} / ${Object.keys(CLUES).length}` },
      { key: 'endings', label: t('FINS VUES', 'ENDINGS SEEN'), value: `${foundEndings.length} / ${ENDING_COUNT}` },
      { key: 'time', label: t('TEMPS DE JEU', 'PLAY TIME'), value: durationString(career.playSeconds) },
      { key: 'totalPlay', label: t('TEMPS TOTAL JOUÉ', 'TOTAL PLAY TIME'), value: totalPlayLabel(timing) },
      { key: 'fullrun', label: t('RECORD PARTIE COMPLÈTE', 'BEST FULL RUN'), value: fullRunLabel(timing) },
      { key: 'replays', label: t('NOUVELLES PARTIES +', 'NEW GAME + RUNS'), value: String(career.replaysStarted) },
      { key: 'completion', label: t('COMPLÉTION GLOBALE', 'OVERALL COMPLETION'), value: `${profileCompletion().overall} %` },
    ];
    page.appendChild(
      h('div', { class: 'career-band', 'aria-label': t('Statistiques de carrière', 'Career statistics') }, [
        h('div', { class: 'career-band__title', text: 'CARRIÈRE' }),
        h(
          'div',
          { class: 'career-grid' },
          stats.map((stat) =>
            h('div', { class: 'career-stat', 'data-stat': stat.key }, [h('span', { text: stat.label }), h('b', { text: stat.value })]),
          ),
        ),
      ]),
    );
    // v5.2 — records du contre-la-montre : meilleur temps par nuit, partie complète, badge, temps total.
    page.appendChild(
      h('div', { class: 'career-band career-band--chrono', 'data-records-achievements': '1', 'aria-label': t('RECORDS & CHRONO', 'RECORDS & STOPWATCH') }, [
        h('div', { class: 'career-band__title', text: t('RECORDS & CHRONO', 'RECORDS & STOPWATCH') }),
        h('div', { class: 'menu__records-grid' }, [
          ...[1, 2, 3, 4, 5, 6].map((n) =>
            h('span', { class: 'record-chip mono', 'data-record-night': String(n) }, [h('small', { text: `N${n}` }), h('b', { text: nightRecordLabel(timing, n) })]),
          ),
          timing.bestByNight['7'] ? h('span', { class: 'record-chip record-chip--n7 mono', 'data-record-night': '7' }, [h('small', { text: 'N7' }), h('b', { text: nightRecordLabel(timing, 7) })]) : null,
        ]),
        h('div', { class: 'menu__records-foot small dim' }, [
          h('span', { text: `${t('Partie complète', 'Full run')} : ${fullRunLabel(timing)}` }),
          h('span', { text: `${t('Temps total joué', 'Total play time')} : ${totalPlayLabel(timing)}` }),
          timing.badgeSix
            ? h('span', { class: 'tag amber', 'data-badge-six': '1', text: t('BADGE SIX NUITS D’AFFILÉE', 'SIX NIGHTS IN A ROW BADGE') })
            : h('span', { class: 'tag', text: t('Badge six nuits d’affilée : —', 'Six nights in a row badge: —') }),
        ]),
      ]),
    );
    const grid = h('div', { class: 'endings-grid' });
    const en = getLocale() === 'en';
    ACHIEVEMENTS.forEach((achievement, i) => {
      const unlocked = found.has(achievement.id);
      const hidden = !unlocked && achievement.secret;
      const title = en ? (achievement.titleEn ?? translateText(achievement.title)) : achievement.title;
      const desc = en ? (achievement.descriptionEn ?? translateText(achievement.description)) : achievement.description;
      grid.appendChild(
        h('div', { class: `ending-card achievement-card${unlocked ? '' : ' locked'}`, 'data-achievement': achievement.id }, [
          h('div', { class: 'ending-card__no', text: `SUCCÈS ${String(i + 1).padStart(2, '0')}` }),
          h('div', { class: 'ending-card__title', text: hidden ? '???' : title }),
          h('div', { class: 'ending-card__sub', text: hidden ? t('Succès secret', 'Secret achievement') : desc }),
          unlocked ? h('span', { class: 'tag amber', text: t('DÉBLOQUÉ', 'UNLOCKED') }) : null,
        ]),
      );
    });
    page.appendChild(grid);
    page.appendChild(
      h('div', { class: 'notice', style: 'margin-top:22px' }, [
        h('strong', { text: `${found.size} / ${ACHIEVEMENTS.length} ${t('succès', 'achievements')}. ` }),
        h('span', { text: en ? `${career.runsCompleted} run${career.runsCompleted > 1 ? 's' : ''} completed, ${durationString(career.playSeconds)} of career play, ${totalPlayLabel(timing)} total. Replay the nights to complete the collection.` : `${career.runsCompleted} partie${career.runsCompleted > 1 ? 's' : ''} terminée${career.runsCompleted > 1 ? 's' : ''}, ${durationString(career.playSeconds)} de jeu cumulé, ${totalPlayLabel(timing)} au total. Rejouez les nuits pour compléter la collection.` }),
      ]),
    );
    root.appendChild(page);
    this.present(root);
  }

  /** v4.5 — galerie complète : résumé, condition et partie d'obtention ; indices pour les fins masquées. */
  async showEndings(): Promise<void> {
    await ensureCoreData();
    this.host.innerHTML = '';
    Audio.music('menu');
    const foundArr = this.readEndings();
    const found = new Set(foundArr);
    const career = loadCareer(foundArr);
    const root = h('div', { class: 'screen' });
    root.appendChild(
      h('div', { class: 'topbar' }, [
        h('div', { class: 'topbar__brand' }, [h('span', { class: 'topbar__title', text: 'GALERIE' }), h('span', { class: 'topbar__sub', text: 'THE LAST CALL' })]),
        h('div', { class: 'btn-row gallery-top-actions' }, [
          button(t('Succès & carrière', 'Achievements & career'), 'ghost small', () => void this.showAchievements()),
          button(t('Salle de projection', 'Projection room'), 'ghost small', () => void this.showProjection()),
          button(t('Retour', 'Back'), 'ghost small', () => this.showMain()),
        ]),
      ]),
    );
    const page = h('div', { class: 'page gallery-page' });
    page.appendChild(
      h('div', { class: 'page__head' }, [
        h('h2', { text: t('Ce que la ligne a gardé', 'What the line kept') }),
        h('p', { text: t('Chaque fin vue affiche son résumé, sa condition, le numéro de la partie où elle a été obtenue et son épilogue jouable. Filtrez la galerie par nuit et retrouvez les 20 fins, leurs souvenirs clés et leurs épilogues.', 'Each seen ending shows its summary, its condition, the run number where it was obtained and its playable epilogue. Filter the gallery by night and find all 20 endings, their key memories and epilogues.') }),
      ]),
    );
    // v6.1 — Galerie avec filtre par nuit.
    const filterNights = [...new Set(Object.values(ENDINGS).map((e) => e.night ?? 6))].sort((a, b) => a - b);
    const galleryCount = h('span', { class: 'gallery-count mono small', 'data-gallery-count': '1', 'aria-live': 'polite', text: `${ENDING_COUNT} / ${ENDING_COUNT} ${t('fins affichées', 'endings shown')}` });
    const filters = h('div', { class: 'gallery-filters', role: 'group', 'aria-label': t('Filtrer la galerie par nuit', 'Filter the gallery by night'), 'data-arrow-nav': '1' }, [
      (() => {
        const b = h('button', { class: 'gallery-filter on', type: 'button', 'data-gallery-filter': 'all', 'aria-pressed': 'true', text: t('Toutes', 'All') });
        return b;
      })(),
      ...filterNights.map((n) =>
        (() => {
          const b = h('button', { class: 'gallery-filter', type: 'button', 'data-gallery-filter': String(n), 'data-gallery-night': String(n), 'aria-pressed': 'false', text: n === 0 ? t('Nuit 0', 'Night 0') : `${t('Nuit', 'Night')} ${n}` });
          return b;
        })(),
      ),
    ]);
    const applyFilter = (value: string): void => {
      let shown = 0;
      grid.querySelectorAll<HTMLElement>('[data-ending]').forEach((el) => {
        const ok = value === 'all' || el.dataset.night === value;
        el.hidden = !ok;
        if (ok) shown += 1;
      });
      filters.querySelectorAll<HTMLButtonElement>('[data-gallery-filter]').forEach((b) => {
        const on = b.dataset.galleryFilter === value;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      galleryCount.textContent = `${shown} / ${ENDING_COUNT} ${t('fins affichées', 'endings shown')}`;
    };
    filters.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-gallery-filter]');
      if (!btn) return;
      Audio.sfx('click');
      applyFilter(btn.dataset.galleryFilter ?? 'all');
    });
    page.appendChild(h('div', { class: 'gallery-filterbar' }, [filters, galleryCount]));
    const grid = h('div', { class: 'endings-grid gallery', 'data-arrow-nav': '1' });
    Object.values(ENDINGS).forEach((e, i) => {
      const unlocked = found.has(e.id);
      const rec = endingRecord(career, e.id);
      const runText = rec ? rec.run : 1;
      const endingNight = e.night ?? 6;
      const card = h('div', {
        class: `ending-card gallery-card gallery-card--n${endingNight}${unlocked ? '' : ' locked unseen-card'}`,
        'data-ending': e.id,
        'data-night': String(endingNight),
        'data-seen': unlocked ? '1' : '0',
        'data-run': unlocked ? String(runText) : '',
      });
      card.appendChild(h('div', { class: 'ending-card__no', text: `FIN ${String(i + 1).padStart(2, '0')}` }));
      if (unlocked) {
        card.append(
          h('div', { class: 'ending-card__title', text: e.title }),
          h('div', { class: 'ending-card__sub', text: e.subtitle }),
          ...(e.secret ? [h('span', { class: 'tag amber', text: 'SECRÈTE' })] : []),
          ...(e.id === 'taken' ? [h('span', { class: 'tag', text: 'MAUVAISE' })] : []),
          h('p', { class: 'ending-card__summary', text: e.summary ?? '' }),
          h('div', { class: 'ending-card__condition' }, [h('b', { text: 'CONDITION' }), h('span', { text: e.condition ?? '' })]),
          h('div', { class: 'ending-card__memory', 'data-ending-memory': e.id }, [h('b', { text: t('SOUVENIR CLÉ', 'KEY MEMORY') }), h('span', { text: tr(e.memory ?? e.summary ?? '') })]),
          h('div', { class: 'ending-card__run' }, [
            h('b', { text: 'OBTENUE' }),
            h('span', { text: `PARTIE ${runText}${rec?.legacy ? ' — archive v4.4' : ''}` }),
          ]),
        );
        // v5.0 — épilogue jouable débloqué par cette fin, rejouable depuis la galerie.
        const post = POSTLUDES[e.id];
        if (post) {
          const postDone = loadPostludeProgress().completed.includes(e.id);
          card.appendChild(
            h('div', { class: 'ending-card__postlude', 'data-postlude-card': e.id }, [
              h('div', { class: 'ending-card__postlude-k mono', text: 'ÉPILOGUE JOUEABLE' }),
              h('div', { class: 'ending-card__postlude-title', text: post.title }),
              h('div', { class: 'ending-card__postlude-sub', text: `${post.place} — ${post.time}` }),
              h('div', { class: 'ending-card__postlude-row' }, [
                button(postDone ? 'Revoir l’épilogue' : 'Jouer l’épilogue', `small ${postDone ? '' : 'primary'}`, () => this.actions.onPostlude(e.id)),
                h('span', { class: `tag${postDone ? ' amber' : ''}`, text: postDone ? 'TERMINÉ' : 'DISPONIBLE' }),
              ]),
            ]),
          );
        }
      } else {
        card.append(
          h('div', { class: 'ending-blur ending-silhouette', 'aria-hidden': 'true' }, [
            h('div', { class: 'ending-card__title', text: 'FIN MASQUÉE' }),
            h('div', { class: 'ending-blur__line' }),
            h('div', { class: 'ending-blur__line short' }),
          ]),
          h('span', { class: 'tag', text: 'À DÉCOUVRIR' }),
          h('div', { class: 'ending-hint' }, [h('b', { text: 'INDICE' }), h('span', { text: e.hint ?? 'Rejouez les six nuits pour découvrir cette fin.' })]),
        );
      }
      grid.appendChild(card);
    });
    page.appendChild(grid);
    page.appendChild(
      h('div', { class: 'notice', style: 'margin-top:22px' }, [
        h('strong', { text: `${found.size} / ${ENDING_COUNT} ${t('fins.', 'endings.')} — ${t('complétion globale', 'overall completion')} ${profileCompletion().overall} % ` }),
        h('span', { text: 'Les fins découvertes restent enregistrées dans ce navigateur, même après avoir effacé une sauvegarde. Chaque fin débloque son épilogue jouable, à terminer puis à rejouer autant de fois que vous voulez.' }),
      ]),
    );
    root.appendChild(page);
    this.present(root);
  }

  /**
   * v5.0 — Dossier Bellgrave : personnages, lieux, appels marquants, indices et
   * bandes découverts au fil des parties. v5.2 ajoute le plan interactif de
   * l'immeuble (onglet « Plan ») avec liens directs vers les fiches.
   */
  /** v5.5 — La Boucle : mode hors parcours, stockage séparé des sauvegardes. */
  async showLoop(): Promise<void> {
    this.host.innerHTML = '';
    Audio.music('menu');
    await Promise.all([ensureCoreData(), ensureAllCalls()]);
    const { renderLoop } = await import('./loop');
    let seed: string | undefined;
    try { seed = new URLSearchParams(location.search).get('loopSeed') || undefined; } catch { seed = undefined; }
    const view = renderLoop({ onBack: () => this.showMain(), seed });
    this.host.appendChild(view.root);
    this.present(view.root);
  }

  /** v5.6 — menu des nuits : nuit 0 « Le premier appel » (débloquée après la nuit 1), nuits 1 à 7 et sauvegardes. */
  showNights(): void {
    this.stopMenuAmbience();
    this.host.innerHTML = '';
    Audio.music('menu');
    const completed = completedNightsForProfile();
    const unlocked0 = night0Unlocked();
    const st0 = loadNight0State();
    const inProgress0 = night0InProgress();
    const unlocked8 = night8Unlocked();
    const st8 = loadNight8State();
    const inProgress8 = night8InProgress();
    const unlocked9 = night9Unlocked();
    const st9 = loadNight9State();
    const inProgress9 = night9InProgress();
    const unlocked10 = night10Unlocked();
    const st10 = loadNight10State();
    const inProgress10 = night10InProgress();
    const unlocked11 = night11Unlocked();
    const st11 = loadNight11State();
    const inProgress11 = night11InProgress();
    const unlocked13 = night13Unlocked();
    const st13 = loadNight13State();
    const inProgress13 = night13InProgress();
    const endings = this.readEndings();
    const night7Open = endings.includes('echo_zero');
    const root = h('div', {
      class: 'screen nights-screen',
      'data-nights-screen': '1',
      'aria-label': t('Menu des nuits', 'Night menu'),
    });
    root.appendChild(
      h('div', { class: 'topbar' }, [
        h('div', { class: 'topbar__brand' }, [
          h('span', { class: 'topbar__title', text: 'THE LAST CALL' }),
          h('span', { class: 'topbar__sub', text: t('MENU DES NUITS', 'NIGHT MENU') }),
        ]),
        button(t('Retour', 'Back'), 'ghost small', () => this.showMain()),
      ]),
    );
    const page = h('div', { class: 'page nights-page' });
    page.appendChild(
      h('div', { class: 'page__head' }, [
        h('h2', { text: t('Treize nuits. Une seule ligne.', 'Thirteen nights. One line.') }),
        h('p', {
          text: t(
            'La nuit 0 se joue avant la nuit 1 et se déverrouille après l’avoir terminée. Sa sauvegarde est séparée des six nuits classiques.',
            'Night 0 is played before Night 1 and unlocks once you have finished it. Its save is separate from the six classic nights.',
          ),
        }),
      ]),
    );
    // Nuit 0
    const status0 = !unlocked0
      ? t('Verrouillée — terminez la nuit 1 pour la déverrouiller.', 'Locked — finish Night 1 to unlock it.')
      : inProgress0
        ? t(`En cours — appel ${Math.min(st0.callIndex + 1, 6)} / 6, ${st0.clues.length} / 7 indices.`, `In progress — call ${Math.min(st0.callIndex + 1, 6)} / 6, ${st0.clues.length} / 7 clues.`)
        : st0.finished
          ? t(`Terminée — ${st0.callsDone.length} / 6 appels, ${st0.clues.length} / 7 indices.`, `Complete — ${st0.callsDone.length} / 6 calls, ${st0.clues.length} / 7 clues.`)
          : t('Débloquée — 15 à 25 min, sauvegarde séparée.', 'Unlocked — 15 to 25 min, separate save.');
    const launch0 = unlocked0
      ? button(inProgress0 ? t('Reprendre la nuit 0', 'Resume Night 0') : st0.finished ? t('Rejouer la nuit 0', 'Replay Night 0') : t('Lancer la nuit 0', 'Start Night 0'), 'primary small night0-launch', () => {
          Audio.sfx('click');
          this.actions.onNight0?.();
        })
      : h('button', {
          class: 'btn night0-launch',
          type: 'button',
          disabled: 'disabled',
          'aria-disabled': 'true',
          'data-night0-locked': '1',
          'data-locked-reason': t('Terminez la nuit 1', 'Finish Night 1'),
          text: t('Verrouillée — finir la nuit 1', 'Locked — finish Night 1'),
        });
    (launch0 as HTMLElement).dataset.night0Launch = '1';
    page.appendChild(
      h('article', {
        class: `night-card night-card--zero${unlocked0 ? ' is-unlocked' : ' is-locked'}`,
        'data-night-card': '0',
        'data-night0-unlocked': unlocked0 ? '1' : '0',
      }, [
        h('div', { class: 'night-card__head' }, [
          h('span', { class: 'night-card__no mono', text: 'NUIT 0' }),
          h('span', { class: `tag mono${unlocked0 ? ' amber' : ''}`, text: !unlocked0 ? t('VERROUILLÉE', 'LOCKED') : inProgress0 ? t('EN COURS', 'IN PROGRESS') : st0.finished ? t('TERMINÉE', 'COMPLETE') : t('DÉBLOQUÉE', 'UNLOCKED') }),
        ]),
        h('h3', { class: 'night-card__title', text: t('Le premier appel', 'The First Call') }),
        h('p', {
          class: 'night-card__desc',
          text: t(
            'La veille de sa première garde, Léo arrive au centre 911. Seul dans la salle des opérateurs, il répond à six appels qui racontent l’origine de la présence. 6 appels dont 1 ambiance, 7 indices, 2 cinématiques.',
            'On the eve of his first shift, Léo arrives at the 911 centre. Alone in the operators’ room, he answers six calls that tell the origin of the presence. 6 calls including 1 ambience, 7 clues, 2 cutscenes.',
          ),
        }),
        h('div', { class: 'night-card__meta mono' }, [
          h('span', { text: '11–12 novembre 2026' }),
          h('span', { text: t('15–25 min', '15–25 min') }),
          h('span', { text: t('Sauvegarde séparée', 'Separate save') }),
        ]),
        h('p', { class: 'night-card__status', 'data-night0-status': '1', text: status0 }),
        h('div', { class: 'night-card__actions' }, [launch0]),
      ]),
    );
    // Nuits 1 à 7
    const nightsMeta: Array<{ n: number; title: string; titleEn: string; desc: string; descEn: string }> = [
      { n: 1, title: 'La première garde', titleEn: 'The first shift', desc: 'Léo prend le poste 04 pour la première fois.', descEn: 'Léo takes desk 04 for the first time.' },
      { n: 2, title: 'La voix dans le mur', titleEn: 'The voice in the wall', desc: 'Certains numéros ne devraient pas exister.', descEn: 'Some numbers should not exist.' },
      { n: 3, title: 'Les bandes de 2011', titleEn: 'The 2011 tapes', desc: 'Les archives se souviennent mieux que les témoins.', descEn: 'Archives remember better than witnesses.' },
      { n: 4, title: 'Toutes les lignes', titleEn: 'All lines', desc: 'Le centre ne répond plus comme avant.', descEn: 'The centre no longer answers as it used to.' },
      { n: 5, title: 'Ne pas raccrocher', titleEn: 'Do not hang up', desc: 'La ligne 0 réclame son opérateur.', descEn: 'Line 0 demands its operator.' },
      { n: 6, title: 'Le dernier appel', titleEn: 'The last call', desc: 'La vérité sur l’incendie de 2011.', descEn: 'The truth about the 2011 fire.' },
      { n: 7, title: 'La nuit blanche', titleEn: 'The White Night', desc: 'Nuit bonus secrète, débloquée après la fin 8.', descEn: 'Secret bonus night, unlocked after ending 8.' },
    ];
    const grid = h('div', { class: 'nights-grid' });
    for (const nm of nightsMeta) {
      const isDone = completed.includes(nm.n);
      const isSecret = nm.n === 7;
      const locked = isSecret && !night7Open;
      const action = isSecret
        ? locked
          ? h('button', { class: 'btn small sm', type: 'button', disabled: 'disabled', 'aria-disabled': 'true', text: t('Verrouillée — fin 8', 'Locked — ending 8') })
          : button(t('Lancer la nuit blanche', 'Start the White Night'), 'small', () => this.showSlots('night7'))
        : nm.n === 1
          ? button(isDone ? t('Rejouer la nuit 1', 'Replay Night 1') : t('Nouvelle partie', 'New game'), 'small', () => this.showCharacterSelect('new'))
          : button(t('Charger une sauvegarde', 'Load a save'), 'small', () => this.showSlots('load'));
      grid.appendChild(
        h('article', {
          class: `night-card${locked ? ' is-locked' : ''}${isDone ? ' is-done' : ''}`,
          'data-night-card': String(nm.n),
        }, [
          h('div', { class: 'night-card__head' }, [
            h('span', { class: 'night-card__no mono', text: `NUIT ${nm.n}` }),
            h('span', { class: `tag mono${isDone ? ' amber' : ''}`, text: locked ? t('VERROUILLÉE', 'LOCKED') : isDone ? t('TERMINÉE', 'COMPLETE') : t('OUVERTE', 'OPEN') }),
          ]),
          h('h3', { class: 'night-card__title', text: t(nm.title, nm.titleEn) }),
          h('p', { class: 'night-card__desc', text: t(nm.desc, nm.descEn) }),
          h('div', { class: 'night-card__actions' }, [action]),
        ]),
      );
    }
    page.appendChild(grid);
    // Nuit 8 — Le dernier opérateur (débloquée après la nuit 7)
    const status8 = !unlocked8
      ? t('Verrouillée — terminez la nuit 7 pour la déverrouiller.', 'Locked — finish Night 7 to unlock it.')
      : inProgress8
        ? t(`En cours — appel ${Math.min(st8.callIndex + 1, 8)} / 8, ${st8.clues.length} / 6 indices.`, `In progress — call ${Math.min(st8.callIndex + 1, 8)} / 8, ${st8.clues.length} / 6 clues.`)
        : st8.finished
          ? t(`Terminée — ${st8.callsDone.length} / 8 appels, ${st8.clues.length} / 6 indices.`, `Complete — ${st8.callsDone.length} / 8 calls, ${st8.clues.length} / 6 clues.`)
          : t('Débloquée — 20 à 30 min, sauvegarde séparée.', 'Unlocked — 20 to 30 min, separate save.');
    const launch8 = unlocked8
      ? button(inProgress8 ? t('Reprendre la nuit 8', 'Resume Night 8') : st8.finished ? t('Rejouer la nuit 8', 'Replay Night 8') : t('Lancer la nuit 8', 'Start Night 8'), 'primary small night8-launch', () => {
          Audio.sfx('click');
          this.actions.onNight8?.();
        })
      : h('button', {
          class: 'btn night8-launch',
          type: 'button',
          disabled: 'disabled',
          'aria-disabled': 'true',
          'data-night8-locked': '1',
          'data-locked-reason': t('Terminez la nuit 7', 'Finish Night 7'),
          text: t('Verrouillée — finir la nuit 7', 'Locked — finish Night 7'),
        });
    (launch8 as HTMLElement).dataset.night8Launch = '1';
    page.appendChild(
      h('article', {
        class: 'night-card night-card--eight',
        'data-night-card': '8',
        'data-night8-unlocked': unlocked8 ? '1' : '0',
      }, [
        h('div', { class: 'night-card__head' }, [
          h('span', { class: 'night-card__no mono', text: 'NUIT 8' }),
          h('span', { class: `tag mono${unlocked8 ? ' amber' : ''}`, text: !unlocked8 ? t('VERROUILLÉE', 'LOCKED') : inProgress8 ? t('EN COURS', 'IN PROGRESS') : st8.finished ? t('TERMINÉE', 'COMPLETE') : t('DÉBLOQUÉE', 'UNLOCKED') }),
        ]),
        h('h3', { class: 'night-card__title', text: t('Le dernier opérateur', 'The Last Operator') }),
        h('p', {
          class: 'night-card__desc',
          text: t(
            'Le centre 911 de Bellgrave ferme à l’aube. Huit appels entrants, six indices, deux cinématiques et un choix final : accepter la relève de la ligne 0 ou raccrocher pour toute la ligne. 1 nouvelle fin secrète.',
            'The Bellgrave 911 centre closes at dawn. Eight incoming calls, six clues, two cutscenes and one final choice: take over line 0 or hang up for the whole line. 1 new secret ending.',
          ),
        }),
        h('div', { class: 'night-card__meta mono' }, [
          h('span', { text: '19–20 novembre 2026' }),
          h('span', { text: t('20–30 min', '20–30 min') }),
          h('span', { text: t('Sauvegarde séparée', 'Separate save') }),
        ]),
        h('p', { class: 'night-card__status', 'data-night8-status': '1', text: status8 }),
        h('div', { class: 'night-card__actions' }, [launch8]),
      ]),
    );
    // Nuit 9 — Le fil (débloquée après la nuit 8)
    const status9 = !unlocked9
      ? t('Verrouillée — terminez la nuit 8 pour la déverrouiller.', 'Locked — finish Night 8 to unlock it.')
      : inProgress9
        ? t(`En cours — appel ${Math.min(st9.callIndex + 1, 8)} / 8, ${st9.clues.length} / 6 indices.`, `In progress — call ${Math.min(st9.callIndex + 1, 8)} / 8, ${st9.clues.length} / 6 clues.`)
        : st9.finished
          ? t(`Terminée — ${st9.callsDone.length} / 8 appels, ${st9.clues.length} / 6 indices.`, `Complete — ${st9.callsDone.length} / 8 calls, ${st9.clues.length} / 6 clues.`)
          : t('Débloquée — 20 à 30 min, sauvegarde séparée.', 'Unlocked — 20 to 30 min, separate save.');
    const launch9 = unlocked9
      ? button(inProgress9 ? t('Reprendre la nuit 9', 'Resume Night 9') : st9.finished ? t('Rejouer la nuit 9', 'Replay Night 9') : t('Lancer la nuit 9', 'Start Night 9'), 'primary small night9-launch', () => {
          Audio.sfx('click');
          this.actions.onNight9?.();
        })
      : h('button', {
          class: 'btn night9-launch',
          type: 'button',
          disabled: 'disabled',
          'aria-disabled': 'true',
          'data-night9-locked': '1',
          'data-locked-reason': t('Terminez la nuit 8', 'Finish Night 8'),
          text: t('Verrouillée — finir la nuit 8', 'Locked — finish Night 8'),
        });
    (launch9 as HTMLElement).dataset.night9Launch = '1';
    page.appendChild(
      h('article', {
        class: 'night-card night-card--nine',
        'data-night-card': '9',
        'data-night9-unlocked': unlocked9 ? '1' : '0',
      }, [
        h('div', { class: 'night-card__head' }, [
          h('span', { class: 'night-card__no mono', text: 'NUIT 9' }),
          h('span', { class: `tag mono${unlocked9 ? ' amber' : ''}`, text: !unlocked9 ? t('VERROUILLÉE', 'LOCKED') : inProgress9 ? t('EN COURS', 'IN PROGRESS') : st9.finished ? t('TERMINÉE', 'COMPLETE') : t('DÉBLOQUÉE', 'UNLOCKED') }),
        ]),
        h('h3', { class: 'night-card__title', text: t('Le fil', 'The Thread') }),
        h('p', {
          class: 'night-card__desc',
          text: t(
            'Huit appels suivent la piste ouverte par les appels sortants : la ligne de contrôle SUTURE remonte le fil. Six indices, deux cinématiques et un choix final : relier les lignes ou couper le fil. 1 nouvelle fin secrète.',
            'Eight calls follow the trail opened by the outgoing calls: the SUTURE control line follows the thread. Six clues, two cutscenes and one final choice: link the lines or cut the thread. 1 new secret ending.',
          ),
        }),
        h('div', { class: 'night-card__meta mono' }, [
          h('span', { text: '20–21 novembre 2026' }),
          h('span', { text: t('20–30 min', '20–30 min') }),
          h('span', { text: t('Sauvegarde séparée', 'Separate save') }),
        ]),
        h('p', { class: 'night-card__status', 'data-night9-status': '1', text: status9 }),
        h('div', { class: 'night-card__actions' }, [launch9]),
      ]),
    );
    // v5.9 — Nuit 10 « L'émetteur »
    const status10 = !unlocked10
      ? t('Verrouillée — terminez la nuit 9 pour la déverrouiller.', 'Locked — finish Night 9 to unlock it.')
      : inProgress10
        ? t(`En cours — appel ${Math.min(st10.callIndex + 1, 9)} / 9, ${st10.clues.length} / 8 indices.`, `In progress — call ${Math.min(st10.callIndex + 1, 9)} / 9, ${st10.clues.length} / 8 clues.`)
        : st10.finished
          ? t(`Terminée — ${st10.callsDone.length} / 9 appels, ${st10.clues.length} / 8 indices.`, `Complete — ${st10.callsDone.length} / 9 calls, ${st10.clues.length} / 8 clues.`)
          : t('Débloquée — 20 à 30 min, sauvegarde séparée.', 'Unlocked — 20 to 30 min, separate save.');
    const launch10 = unlocked10
      ? button(inProgress10 ? t('Reprendre la nuit 10', 'Resume Night 10') : st10.finished ? t('Rejouer la nuit 10', 'Replay Night 10') : t('Lancer la nuit 10', 'Start Night 10'), 'primary small night10-launch', () => {
          Audio.sfx('click');
          this.actions.onNight10?.();
        })
      : h('button', {
          class: 'btn night10-launch',
          type: 'button',
          disabled: 'disabled',
          'aria-disabled': 'true',
          'data-night10-locked': '1',
          'data-locked-reason': t('Terminez la nuit 9', 'Finish Night 9'),
          text: t('Verrouillée — finir la nuit 9', 'Locked — finish Night 9'),
        });
    (launch10 as HTMLElement).dataset.night10Launch = '1';
    page.appendChild(
      h('article', {
        class: 'night-card night-card--ten',
        'data-night-card': '10',
        'data-night10-unlocked': unlocked10 ? '1' : '0',
      }, [
        h('div', { class: 'night-card__head' }, [
          h('span', { class: 'night-card__no mono', text: 'NUIT 10' }),
          h('span', { class: `tag mono${unlocked10 ? ' amber' : ''}`, text: !unlocked10 ? t('VERROUILLÉE', 'LOCKED') : inProgress10 ? t('EN COURS', 'IN PROGRESS') : st10.finished ? t('TERMINÉE', 'COMPLETE') : t('DÉBLOQUÉE', 'UNLOCKED') }),
        ]),
        h('h3', { class: 'night-card__title', text: t('L’émetteur', 'The Transmitter') }),
        h('p', {
          class: 'night-card__desc',
          text: t(
            'Le centre est vide, mais le poste 04 capte la porteuse 04,4 MHz d’un émetteur de secours SUTURE qui diffuse Nora Vasseur depuis 2011. Neuf appels, huit indices, deux cinématiques et un dernier choix : émettre la vérité ou éteindre. 1 fin cachée qui exige les 7 hypothèses justes du Fil rouge.',
            'The centre is empty, yet desk 04 picks up the 04.4 MHz carrier of a SUTURE backup transmitter looping Nora Vasseur since 2011. Nine calls, eight clues, two cutscenes and one final choice: broadcast the truth or shut it down. 1 hidden ending that requires all 7 true Red Thread hypotheses.',
          ),
        }),
        h('div', { class: 'night-card__meta mono' }, [
          h('span', { text: '21–22 novembre 2026' }),
          h('span', { text: t('20–30 min', '20–30 min') }),
          h('span', { text: t('Sauvegarde séparée', 'Separate save') }),
        ]),
        h('p', { class: 'night-card__status', 'data-night10-status': '1', text: status10 }),
        h('div', { class: 'night-card__actions' }, [launch10]),
      ]),
    );
    // v6.0 — Nuit 11 « La dernière nuit »
    const status11 = !unlocked11
      ? t('Verrouillée — terminez la nuit 10 pour la déverrouiller.', 'Locked — finish Night 10 to unlock it.')
      : inProgress11
        ? t(`En cours — appel ${Math.min(st11.callIndex + 1, 10)} / 10, ${st11.clues.length} / 8 indices.`, `In progress — call ${Math.min(st11.callIndex + 1, 10)} / 10, ${st11.clues.length} / 8 clues.`)
        : st11.finished
          ? t(`Terminée — ${st11.callsDone.length} / 10 appels, ${st11.clues.length} / 8 indices, ${st11.errors} erreur(s).`, `Complete — ${st11.callsDone.length} / 10 calls, ${st11.clues.length} / 8 clues, ${st11.errors} mistake(s).`)
          : t('Débloquée — 25 à 35 min, sauvegarde séparée.', 'Unlocked — 25 to 35 min, separate save.');
    const launch11 = unlocked11
      ? button(inProgress11 ? t('Reprendre la nuit 11', 'Resume Night 11') : st11.finished ? t('Rejouer la nuit 11', 'Replay Night 11') : t('Lancer la nuit 11', 'Start Night 11'), 'primary small night11-launch', () => {
          Audio.sfx('click');
          this.actions.onNight11?.();
        })
      : h('button', {
          class: 'btn night11-launch',
          type: 'button',
          disabled: 'disabled',
          'aria-disabled': 'true',
          'data-night11-locked': '1',
          'data-locked-reason': t('Terminez la nuit 10', 'Finish Night 10'),
          text: t('Verrouillée — finir la nuit 10', 'Locked — finish Night 10'),
        });
    (launch11 as HTMLElement).dataset.night11Launch = '1';
    page.appendChild(
      h('article', {
        class: 'night-card night-card--eleven',
        'data-night-card': '11',
        'data-night11-unlocked': unlocked11 ? '1' : '0',
      }, [
        h('div', { class: 'night-card__head' }, [
          h('span', { class: 'night-card__no mono', text: 'NUIT 11' }),
          h('span', { class: `tag mono${unlocked11 ? ' amber' : ''}`, text: !unlocked11 ? t('VERROUILLÉE', 'LOCKED') : inProgress11 ? t('EN COURS', 'IN PROGRESS') : st11.finished ? t('TERMINÉE', 'COMPLETE') : t('DÉBLOQUÉE', 'UNLOCKED') }),
        ]),
        h('h3', { class: 'night-card__title', text: t('La dernière nuit', 'The Last Night') }),
        h('p', {
          class: 'night-card__desc',
          text: t(
            'Conclusion de la saison 1 : dix appels, huit indices, trois cinématiques, trois choix décisifs (émetteur, Fil, passé) et un choix final conditionnel. Deux fins : « La dernière nuit » (19e) et la fin parfaite « Aube claire » (20e), qui exige les nuits 10 et 11 sans erreur.',
            'Season 1 conclusion: ten calls, eight clues, three cutscenes, three decisive choices (transmitter, Thread, past) and a conditional final choice. Two endings: “The Last Night” (19th) and the perfect ending “Clear Dawn” (20th), which requires Nights 10 and 11 without a mistake.',
          ),
        }),
        h('div', { class: 'night-card__meta mono' }, [
          h('span', { text: '22–23 novembre 2026' }),
          h('span', { text: t('25–35 min', '25–35 min') }),
          h('span', { text: t('Sauvegarde séparée', 'Separate save') }),
        ]),
        h('p', { class: 'night-card__status', 'data-night11-status': '1', text: status11 }),
        h('div', { class: 'night-card__actions' }, [launch11]),
      ]),
    );
    // v6.4 — Nuit 13 « La relève »
    const status13 = !unlocked13
      ? t('Verrouillée — terminez la nuit 11 pour la déverrouiller.', 'Locked — finish Night 11 to unlock it.')
      : inProgress13
        ? t(`En cours — appel ${Math.min(st13.callIndex + 1, 6)} / 6, ${st13.clues.length} / 6 indices.`, `In progress — call ${Math.min(st13.callIndex + 1, 6)} / 6, ${st13.clues.length} / 6 clues.`)
        : st13.finished
          ? t(`Terminée — ${st13.callsDone.length} / 6 appels, ${st13.clues.length} / 6 indices, doute ${st13.doubtCorrected ? 'corrigé' : 'non corrigé'}.`, `Complete — ${st13.callsDone.length} / 6 calls, ${st13.clues.length} / 6 clues, doubt ${st13.doubtCorrected ? 'repaired' : 'not repaired'}.`)
          : t('Débloquée — 6 appels, 6 indices, 2 lieux, 2 fins, sauvegarde séparée.', 'Unlocked — 6 calls, 6 clues, 2 places, 2 endings, separate save.');
    const launch13 = unlocked13
      ? button(inProgress13 ? t('Reprendre la nuit 13', 'Resume Night 13') : st13.finished ? t('Rejouer la nuit 13', 'Replay Night 13') : t('Lancer la nuit 13', 'Start Night 13'), 'primary small night13-launch', () => {
          Audio.sfx('click');
          this.actions.onNight13?.();
        })
      : h('button', {
          class: 'btn night13-launch',
          type: 'button',
          disabled: 'disabled',
          'aria-disabled': 'true',
          'data-night13-locked': '1',
          'data-locked-reason': t('Terminez la nuit 11', 'Finish Night 11'),
          text: t('Verrouillée — finir la nuit 11', 'Locked — finish Night 11'),
        });
    (launch13 as HTMLElement).dataset.night13Launch = '1';
    page.appendChild(
      h('article', {
        class: `night-card night-card--thirteen${unlocked13 ? ' is-unlocked' : ' is-locked'}`,
        'data-night-card': '13',
        'data-night13-unlocked': unlocked13 ? '1' : '0',
      }, [
        h('div', { class: 'night-card__head' }, [
          h('span', { class: 'night-card__no mono', text: 'NUIT 13' }),
          h('span', { class: `tag mono${unlocked13 ? ' amber' : ''}`, text: !unlocked13 ? t('VERROUILLÉE', 'LOCKED') : inProgress13 ? t('EN COURS', 'IN PROGRESS') : st13.finished ? t('TERMINÉE', 'COMPLETE') : t('DÉBLOQUÉE', 'UNLOCKED') }),
        ]),
        h('h3', { class: 'night-card__title', text: t('La relève', 'The Relief') }),
        h('p', {
          class: 'night-card__desc',
          text: t(
            'Après la saison 1, le centre rouvre pour une garde : six appels, six indices, deux nouveaux lieux (le poste 15 et le quai de la relève) et une piste qui s’appuie sur les trois indices cachés de la Deuxième écoute. Un indice est faux : une déduction fragile peut être corrigée en cours de nuit. Deux fins : « La relève » (23e) et « Le fil réparé » (24e, seulement si le doute a été corrigé).',
            'After season 1, the centre reopens for one shift: six calls, six clues, two new places (desk 15 and the relief quay) and a lead based on the three hidden clues of the Second Listen. One clue is false: a fragile deduction can be repaired during the night. Two endings: “The Relief” (23rd) and “The Repaired Thread” (24th, only if the doubt was repaired).',
          ),
        }),
        h('div', { class: 'night-card__meta mono' }, [
          h('span', { text: '14–15 mars 2027' }),
          h('span', { text: t('15–25 min', '15–25 min') }),
          h('span', { text: t('Sauvegarde séparée', 'Separate save') }),
        ]),
        h('p', { class: 'night-card__status', 'data-night13-status': '1', text: status13 }),
        h('div', { class: 'night-card__actions' }, [launch13]),
      ]),
    );
    page.appendChild(
      h('div', { class: 'btn-row', style: 'margin-top:22px' }, [
        button(t('Sauvegardes', 'Saves'), 'ghost small', () => this.showSlots('load')),
        button(t('Retour', 'Back'), 'ghost small', () => this.showMain()),
      ]),
    );
    root.appendChild(page);
    this.present(root);
  }

  /** v6.2 — mode Écoute libre : n'importe quel appel des 12 nuits, transcription, son, progression. */
  async showFreeListen(initialCallId?: string, fromCodex = false): Promise<void> {
    this.stopMenuAmbience();
    this.host.innerHTML = '';
    Audio.music('menu');
    const { renderFreeListen } = await import('./free-listen');
    await renderFreeListen(this.host, {
      initialCallId,
      onBack: () => {
        if (fromCodex) void this.showCodex('calls');
        else this.showMain();
      },
      onAchievement: (id) => this.actions.onAchievement?.(id),
    });
  }

  /** v5.7 — mode Archives : réécoute des appels entendus, sous-titres, annotation, saut au Dossier. */
  async showArchives(initialCallId?: string): Promise<void> {
    this.stopMenuAmbience();
    this.host.innerHTML = '';
    Audio.music('menu');
    const { renderArchives } = await import('./archives');
    await renderArchives(this.host, {
      initialCallId,
      onBack: () => this.showMain(),
      onOpenDossier: (tab, focusId) => {
        void this.showCodex(tab, focusId);
      },
      onAchievement: (id) => this.actions.onAchievement?.(id),
    });
  }

  /** v5.6 — salle de projection : cinémathèque du profil, lecteur avec pause, chapitres et reprise. */
  async showProjection(): Promise<void> {
    this.stopMenuAmbience();
    this.host.innerHTML = '';
    Audio.music('menu');
    await ensureCoreData();
    const { renderProjection } = await import('./projection');
    await renderProjection(this.host, { onBack: () => this.showMain() });
  }

  /** v5.5 — mode écoute : relire les bandes avec sous-titres, pause et vitesse. */
  async showListen(initialId?: string, fromCodex = false): Promise<void> {
    this.host.innerHTML = '';
    Audio.music('menu');
    await ensureDossierData();
    const { renderListen } = await import('./listen');
    const view = renderListen({
      initialId,
      onBack: () => {
        if (fromCodex) void this.showCodex('recordings');
        else this.showMain();
      },
    });
    this.host.appendChild(view.root);
    this.present(view.root);
  }

  async showCodex(tab?: 'characters' | 'places' | 'calls' | 'clues' | 'recordings' | 'secondlisten' | 'plan' | 'anomalies' | 'board' | 'missed' | 'outgoing' | 'redthread', focusId?: string): Promise<void> {
    if (tab) this.codexTab = tab;
    const [codexMod, planMod, mapMod, anomaliesMod, boardMod, missedMod, outgoingMod, outgoingDataMod, boardUiMod, missedUiMod, outgoingUiMod] = await Promise.all([
      import('../core/codex'),
      import('../ui/plan'),
      import('../core/building-map'),
      import('../core/anomalies'),
      import('../core/board'),
      import('../core/missed'),
      import('../core/outgoing'),
      import('../data/outgoing'),
      this.codexTab === 'board' ? import('../ui/board') : Promise.resolve(null),
      this.codexTab === 'missed' ? import('../ui/missed') : Promise.resolve(null),
      this.codexTab === 'outgoing' ? import('../ui/outgoing') : Promise.resolve(null),
      ensureDossierData(),
    ]);
    const { CODEX_COUNTS, CODEX_TOTAL, collectCodexDiscovery, loadCodexStored, persistCodexDiscovery, readLocalSaveStates, markPlanVisited } = codexMod;
    const anomalyJournal = anomaliesMod.loadAnomalyJournal();
    const boardState = boardMod.loadBoard();
    const missedStore = missedMod.loadMissedStore();
    const outgoingStore = outgoingMod.loadOutgoingStore();
    this.host.innerHTML = '';
    Audio.music('menu');
    const seen = this.readEndings();
    const career = loadCareer(seen);
    const stored = loadCodexStored();
    const discovery = collectCodexDiscovery({
      states: readLocalSaveStates(),
      seenEndings: seen,
      uniqueClues: career.uniqueClues,
      stored,
    });
    persistCodexDiscovery(discovery);
    const secondStore = loadSecondListenStore();
    const roomIds = new Set(mapMod.MAP_ROOM_IDS);
    type CodexTabKey = 'characters' | 'places' | 'calls' | 'clues' | 'recordings' | 'secondlisten' | 'plan' | 'anomalies' | 'board' | 'missed' | 'outgoing' | 'redthread';
    const foundSets: Record<CodexTabKey, Set<string>> = {
      characters: new Set(discovery.characters),
      places: new Set(discovery.places),
      calls: new Set(discovery.calls),
      clues: new Set(discovery.clues),
      recordings: new Set(discovery.recordings),
      secondlisten: new Set(discovery.layers),
      plan: new Set(discovery.places.filter((id) => roomIds.has(id))),
      anomalies: new Set(anomalyJournal.map((e) => e.id)),
      board: new Set(boardState.validated),
      missed: new Set(missedStore.played),
      outgoing: new Set(outgoingStore.called),
      redthread: new Set<string>(),
    };
    const entryTabs: Array<{ key: 'characters' | 'places' | 'calls' | 'clues' | 'recordings' | 'secondlisten'; label: string; total: number }> = [
      { key: 'characters', label: t('Personnages', 'Characters'), total: CODEX_COUNTS.characters },
      { key: 'places', label: t('Lieux', 'Places'), total: CODEX_COUNTS.places },
      { key: 'calls', label: t('Appels', 'Calls'), total: CODEX_COUNTS.calls },
      { key: 'clues', label: t('Indices', 'Clues'), total: CODEX_COUNTS.clues },
      { key: 'recordings', label: t('Bandes', 'Tapes'), total: CODEX_COUNTS.recordings },
      { key: 'secondlisten', label: t('2e écoute', '2nd listen'), total: CODEX_COUNTS.secondlisten },
    ];
    const planTab = { key: 'plan' as const, label: t('Plan', 'Map'), total: mapMod.MAP_ROOM_IDS.length };
    const anomalyTab = { key: 'anomalies' as const, label: t('Anomalies', 'Anomalies'), total: ANOMALY_NIGHTS.length * ANOMALIES_PER_NIGHT };
    const boardTab = { key: 'board' as const, label: t('Plateau', 'Board'), total: boardMod.BOARD_HYPOTHESES.length };
    const missedTab = { key: 'missed' as const, label: t('Appels manqués', 'Missed calls'), total: missedUiMod ? 6 : 6 };
    const outgoingTab = { key: 'outgoing' as const, label: t('Sortants', 'Outgoing'), total: outgoingDataMod.OUTGOING_COUNT };
    const redThreadTab = { key: 'redthread' as const, label: t('Fil rouge', 'Red thread'), total: 10 };
    const allTabs: Array<{ key: CodexTabKey; label: string; total: number }> = [...entryTabs, planTab, anomalyTab, boardTab, missedTab, outgoingTab, redThreadTab];
    const root = h('div', { class: 'screen codex-screen' });
    const codexFlBtn = button(t('Écoute libre', 'Free listen'), 'ghost small codex-freelisten-btn', () => {
      Audio.sfx('click');
      void this.showFreeListen(undefined, true);
    });
    codexFlBtn.dataset.codexFreelisten = '1';
    root.appendChild(
      h('div', { class: 'topbar' }, [
        h('div', { class: 'topbar__brand' }, [h('span', { class: 'topbar__title', text: t('DOSSIER BELLGRAVE', 'BELLGRAVE DOSSIER') }), h('span', { class: 'topbar__sub', text: 'THE LAST CALL' })]),
        h('div', { class: 'btn-row topbar__actions' }, [codexFlBtn, button(t('Retour', 'Back'), 'ghost small', () => this.showMain())]),
      ]),
    );
    const page = h('div', { class: 'page codex-page' });
    page.appendChild(
      h('div', { class: 'page__head' }, [
        h('h2', { text: t('Dossier Bellgrave', 'Bellgrave Dossier') }),
        h('p', {
          text: t(
            'Tout ce que la ligne vous a laissé voir : les visages, les pièces du centre, les appels qui comptent, les indices et les bandes. Le dossier se remplit au fil des parties ; une entrée que vous n’avez pas encore trouvée reste floutée.',
            'Everything the line has let you see: faces, rooms of the centre, calls that matter, clues and tapes. The dossier fills up as you play; an entry you have not found yet stays blurred.',
          ),
        }),
      ]),
    );
    const total = CODEX_TOTAL;
    page.appendChild(
      h('div', { class: 'codex-summary', role: 'status', 'aria-label': `${t('Progression du dossier', 'Dossier progress')} : ${discovery.total} ${t('entrées découvertes', 'entries discovered')} / ${total}` }, [
        h('div', { class: 'codex-summary__big' }, [h('b', { text: String(discovery.total) }), h('span', { text: ` / ${total} ${t('entrées découvertes', 'entries discovered')}` })]),
        h('div', { class: 'codex-summary__bar', 'aria-hidden': 'true' }, [h('i', { style: `width:${Math.round((discovery.total / total) * 100)}%` })]),
        h('div', { class: 'codex-summary__counts mono small' }, [...entryTabs, anomalyTab, boardTab, missedTab, outgoingTab].map((tb) => h('span', { 'data-codex-count': tb.key, text: `${tb.label} ${foundSets[tb.key].size} / ${tb.total}` }))),
      ]),
    );
    // v6.2 — Écoute libre accessible directement depuis le Dossier (tous les appels des 12 nuits).
    const codexFlOpen = button(t('Ouvrir l’écoute libre', 'Open free listen'), 'primary small', () => {
      Audio.sfx('click');
      void this.showFreeListen(undefined, true);
    });
    codexFlOpen.dataset.codexFreelistenOpen = '1';
    page.appendChild(
      h('div', { class: 'notice codex-freelisten-note', 'data-codex-freelisten-note': '1' }, [
        h('strong', { text: t('Écoute libre. ', 'Free listen. ') }),
        h('span', { text: t('Rejouez n’importe quel appel des 12 nuits, même sans sauvegarde : transcription, son et progression par nuit, hors ligne. ', 'Replay any call of the 12 nights, even without a save: transcript, sound and progress per night, offline. ') }),
        codexFlOpen,
      ]),
    );
    const tabbar = h('div', { class: 'codex-tabs', role: 'tablist', 'aria-label': t('Sections du dossier Bellgrave', 'Bellgrave dossier sections'), 'data-arrow-nav': '1' });
    allTabs.forEach((tb) => {
      const on = this.codexTab === tb.key;
      const b = h('button', {
        class: `codex-tab${on ? ' on' : ''}${tb.key === 'secondlisten' ? ' codex-tab--secondlisten' : ''}${tb.key === 'plan' ? ' codex-tab--plan' : ''}${tb.key === 'anomalies' ? ' codex-tab--anomalies' : ''}${tb.key === 'board' ? ' codex-tab--board' : ''}${tb.key === 'missed' ? ' codex-tab--missed' : ''}${tb.key === 'outgoing' ? ' codex-tab--outgoing' : ''}${tb.key === 'redthread' ? ' codex-tab--redthread' : ''}`,
        type: 'button',
        role: 'tab',
        id: `codex-tab-${tb.key}`,
        'aria-selected': on ? 'true' : 'false',
        'aria-controls': 'codex-grid',
        'aria-label': `${tb.label} — ${foundSets[tb.key].size} / ${tb.total}`,
        'data-codex-tab': tb.key,
      }, [
        h('span', { class: 'codex-tab__label', text: tb.label }),
        h('span', { class: 'codex-tab__count', text: `${foundSets[tb.key].size}/${tb.total}` }),
      ]);
      b.addEventListener('click', () => {
        Audio.sfx('click');
        void this.showCodex(tb.key);
      });
      tabbar.appendChild(b);
    });
    page.appendChild(tabbar);
    const searchSlot = h('div', { class: 'codex-search-slot' });
    page.appendChild(searchSlot);

    interface CardOpts {
      id: string;
      found: boolean;
      no: number;
      title: string;
      sub?: string;
      body?: string;
      extra?: string[];
      tags?: string[];
      hint: string;
      night?: number;
    }
    const normCodex = (v: string): string => v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const section = this.codexTab;
    const sectionIndex = entryTabs.findIndex((tb) => tb.key === section);
    const sectionLabel = allTabs.find((tb) => tb.key === section)?.label ?? t('Entrées', 'Entries');
    const sectionNo = String(Math.max(0, sectionIndex) + 1).padStart(2, '0');
    const card = (o: CardOpts): HTMLElement => {
      const tr = (v: string | undefined): string | undefined => (v === undefined ? undefined : translateText(v));
      const title = tr(o.title) ?? o.title;
      const sub = tr(o.sub);
      const body = tr(o.body);
      const num = `${sectionNo}·${String(o.no + 1).padStart(2, '0')}`;
      const nightText = o.night !== undefined ? `nuit ${o.night} night ${o.night}` : '';
      if (!o.found) {
        return h('article', { class: 'codex-card locked', 'data-found': '0', 'data-search': normCodex([o.hint, t('entrée non découverte', 'undiscovered entry')].join(' ')), 'aria-label': t('Entrée non découverte', 'Undiscovered entry') }, [
          h('div', { class: 'codex-blur', 'aria-hidden': 'true' }, [
            h('div', { class: 'codex-card__no', text: num }),
            h('div', { class: 'codex-card__title', text: t('Entrée masquée', 'Hidden entry') }),
            h('div', { class: 'codex-blur__line' }),
            h('div', { class: 'codex-blur__line short' }),
            h('div', { class: 'codex-blur__line' }),
          ]),
          h('span', { class: 'tag', text: t('À DÉCOUVRIR', 'UNDISCOVERED') }),
          h('p', { class: 'codex-hint', text: o.hint }),
        ]);
      }
      return h('article', { class: 'codex-card found', 'data-codex-id': o.id, 'data-found': '1', 'data-search': normCodex([title, sub, body, ...(o.extra ?? []), ...(o.tags ?? []), nightText].join(' ')), ...(o.night !== undefined ? { 'data-night': String(o.night) } : {}), 'aria-label': `${title}${sub ? `, ${sub}` : ''}` }, [
        h('div', { class: 'codex-card__no', text: num }),
        h('div', { class: 'codex-card__title', text: title }),
        sub ? h('div', { class: 'codex-card__sub', text: sub }) : null,
        ...(o.tags ?? []).map((tg) => h('span', { class: `tag${tg === 'SECRET' ? ' amber' : ''}`, text: tg })),
        body ? h('p', { class: 'codex-card__text', text: body }) : null,
        ...(o.extra ?? []).map((line) => h('p', { class: 'codex-card__extra', text: translateText(line) })),
      ]);
    };
    const order = <T,>(items: T[], isFound: (item: T) => boolean): T[] => [...items].sort((a, b) => Number(isFound(b)) - Number(isFound(a)));
    const grid = h('div', { class: 'codex-grid', id: 'codex-grid', role: 'tabpanel', 'aria-labelledby': `codex-tab-${section}` });

    if (section === 'plan') {
      // v5.2 — plan interactif de l'immeuble : marque la visite et débloque le succès Cartographe.
      markPlanVisited();
      const model = mapMod.buildMapModel({
        calls: discovery.calls,
        clues: discovery.clues,
        recordings: discovery.recordings,
        docs: discovery.docs,
        places: discovery.places,
      });
      grid.classList.add('codex-grid--plan');
      planMod.renderPlan(grid, {
        model,
        onOpenEntry: (entryTab, id) => {
          Audio.sfx('click');
          void this.showCodex(entryTab, id);
        },
      });
    } else if (section === 'board') {
      // v5.4 — tableau d'enquête : fiches, fils, hypothèses, étoiles, fautes.
      boardUiMod?.renderBoard(grid, {
        owned: [...foundSets.clues],
        onAchievement: (id) => this.actions.onAchievement?.(id),
      });
    } else if (section === 'missed') {
      // v5.4 — les six appels manqués, débloqués par nuit terminée.
      missedUiMod?.renderMissed(grid, {
        completedNights: completedNightsForProfile(),
        onPlayed: (callId, clueId) => this.actions.onMissedPlayed?.(callId, clueId),
        onAchievement: (id) => this.actions.onAchievement?.(id),
      });
    } else if (section === 'outgoing') {
      // v5.7 — six numéros composables et journal des appels sortants.
      grid.classList.add('codex-grid--outgoing');
      const clues = new Set<string>([...discovery.clues, ...career.uniqueClues, ...missedStore.clues, ...outgoingStore.clues]);
      const completed = completedNightsForProfile();
      outgoingUiMod?.renderOutgoing(grid, {
        night: 0,
        isUnlocked: (def) => outgoingMod.outgoingUnlocked(def, { completedNights: completed, clues }),
        onCall: (def) => {
          const res = outgoingMod.playOutgoing(def, { night: 0 });
          for (const id of outgoingMod.outgoingAchievements()) this.actions.onAchievement?.(id);
          return res;
        },
        onAchievement: (id) => this.actions.onAchievement?.(id),
      });
    } else if (section === 'redthread') {
      // v5.8 — Fil rouge : relier deux indices, hypothèse juste ou fausse (15 s).
      grid.classList.add('codex-grid--redthread');
      const { renderRedThread } = await import('../ui/red-thread');
      renderRedThread(grid, { owned: [...foundSets.clues] });
    } else if (section === 'characters') {
      order(CODEX_CHARACTERS, (c) => foundSets.characters.has(c.id)).forEach((c, i) => {
        grid.appendChild(card({ id: c.id, found: foundSets.characters.has(c.id), no: i, title: c.name, sub: c.role, body: c.text, hint: t('Rencontrez ou écoutez ce personnage au fil des nuits.', 'Meet or hear this character across the nights.') }));
      });
    } else if (section === 'places') {
      order(CODEX_PLACES, (p) => foundSets.places.has(p.id)).forEach((p, i) => {
        grid.appendChild(card({ id: p.id, found: foundSets.places.has(p.id), no: i, title: p.name, sub: p.floor, body: p.text, hint: t('Visitez cette pièce du centre pendant une nuit.', 'Visit this room of the centre during a night.') }));
      });
    } else if (section === 'calls') {
      order(CODEX_CALLS, (c) => foundSets.calls.has(c.id)).forEach((c, i) => {
        grid.appendChild(card({ id: c.id, found: foundSets.calls.has(c.id), no: i, title: c.title, sub: `${t('NUIT', 'NIGHT')} ${c.night} — ${translateText(c.from)}`, body: c.text, hint: t('Traitez cet appel au poste 911 pour l’inscrire au dossier.', 'Handle this call at the 911 desk to add it to the dossier.'), night: c.night }));
      });
    } else if (section === 'clues') {
      const clues = Object.values(CLUES);
      order(clues, (c) => foundSets.clues.has(c.id)).forEach((c, i) => {
        grid.appendChild(card({ id: c.id, found: foundSets.clues.has(c.id), no: i, title: c.title, sub: c.secret ? t('Indice secret', 'Secret clue') : t('Indice du carnet', 'Notebook clue'), body: c.text, tags: c.optional ? ['SECRET'] : [], hint: t('Explorez, écoutez les bandes et décidez pour trouver cet indice.', 'Explore, listen to tapes and decide to find this clue.') }));
      });
    } else if (section === 'secondlisten') {
      // v6.3 — Deuxième écoute : 8 fiches classées + registre complet des 105 couches.
      const { SECOND_LAYERS, SECOND_LAYER_KIND_LABELS } = await import('../data/second-listen');
      const { buildFreeListenCatalog } = await import('./free-listen');
      const catalog = await buildFreeListenCatalog();
      const revealedCount = secondStore.revealed.length;
      const clueCount = secondListenClueCount(secondStore);
      const openSl = button(t('Ouvrir l’écoute libre', 'Open free listen'), 'primary small', () => {
        Audio.sfx('click');
        void this.showFreeListen(undefined, true);
      });
      openSl.dataset.codexSecondListenOpen = '1';
      grid.appendChild(
        h('div', { class: 'codex-sl-progress', 'data-sl-codex-progress': '1' }, [
          h('span', {}, [
            h('b', { text: `${revealedCount} / ${SECOND_LISTEN_LAYERS_TOTAL}` }),
            h('span', { text: ` ${t('couches révélées', 'layers revealed')} · ` }),
            h('b', { text: `${clueCount} / 3` }),
            h('span', { text: ` ${t('indices cachés', 'hidden clues')}` }),
          ]),
          h('div', { class: 'codex-sl-progress__bar', 'aria-hidden': 'true' }, [
            h('i', { style: `width:${Math.round((revealedCount / SECOND_LISTEN_LAYERS_TOTAL) * 100)}%` }),
          ]),
          openSl,
        ]),
      );
      const notableLabels: Record<string, [string, string]> = {
        n0_c01: ['Le poste 04 — nuit 0', 'Desk 04 — Night 0'],
        n1_c01: ['Le souffle avant Berthe', 'The breath before Berthe'],
        n3_line0: ['La ligne 0 respire', 'Line 0 breathes'],
        n4_c01: ['L’hésitation sur le nom', 'The hesitation over the name'],
        n7_c05: ['Minuit blanc', 'White midnight'],
        n9_c02: ['Le mot à l’envers', 'The backward word'],
        n10_c08: ['La dernière onde', 'The last wave'],
        n11_c10: ['La dernière page', 'The last page'],
      };
      SECOND_LISTEN_NOTABLE_CALLS.forEach((callId, i) => {
        const layer = SECOND_LAYERS[callId];
        if (!layer) return;
        const found = secondStore.revealed.includes(callId);
        const label = notableLabels[callId] ?? [callId, callId];
        const kind = SECOND_LAYER_KIND_LABELS[layer.kind];
        grid.appendChild(
          card({
            id: callId,
            found,
            no: i,
            title: t(label[0], label[1]),
            sub: `${t('NUIT', 'NIGHT')} ${layer.night} — ${t(kind.fr, kind.en)}`,
            body: found ? (getLocale() === 'en' ? layer.en : layer.fr) : undefined,
            tags: found && layer.clueId ? ['SECRET'] : [],
            hint: t('Réécoutez cet appel une deuxième fois en Écoute libre pour révéler sa couche cachée.', 'Replay this call a second time in Free listen to reveal its hidden layer.'),
            night: layer.night,
          }),
        );
      });
      const registry = h('div', { class: 'sl-registry', 'data-sl-registry': '1' });
      for (let n = 0; n <= 11; n++) {
        const entries = catalog.filter((c) => c.night === n);
        if (!entries.length) continue;
        const rev = entries.filter((c) => secondStore.revealed.includes(c.id)).length;
        const nightBox = h('section', { class: 'sl-registry__night', 'data-sl-night': String(n) }, [
          h('div', { class: 'sl-registry__head mono' }, [
            h('span', { text: `${n === 0 ? t('Nuit 0', 'Night 0') : `${t('Nuit', 'Night')} ${n}`}` }),
            h('span', { text: `${rev} / ${entries.length} ${t('couches', 'layers')}` }),
          ]),
        ]);
        entries.forEach((call) => {
          const layer = SECOND_LAYERS[call.id];
          const isRev = secondStore.revealed.includes(call.id);
          const kindLabel = layer ? SECOND_LAYER_KIND_LABELS[layer.kind] : null;
          const layerText = isRev && layer ? (getLocale() === 'en' ? layer.en : layer.fr) : t('Couche cachée — réécoutez cet appel une deuxième fois pour la révéler.', 'Hidden layer — replay this call a second time to reveal it.');
          nightBox.appendChild(
            h('div', { class: `sl-registry__row${isRev ? ' is-revealed' : ' is-locked'}`, 'data-sl-registry-call': call.id, 'data-sl-registry-revealed': isRev ? '1' : '0' }, [
              h('b', { text: call.title }),
              h('span', { text: `${isRev && kindLabel ? `[${t(kindLabel.fr, kindLabel.en)}] ` : ''}${layerText}` }),
            ]),
          );
        });
        registry.appendChild(nightBox);
      }
      grid.appendChild(registry);
      grid.appendChild(
        h('div', { class: 'notice codex-sl-note', 'data-codex-secondlisten-note': '1' }, [
          h('strong', { text: t('Deuxième écoute. ', 'Second listen. ') }),
          h('span', {
            text: t(
              'Chaque appel des 12 nuits cache une couche que la première écoute ne donne pas. Rouvrez un appel dans l’Écoute libre : à la 2e écoute, la couche se révèle ici et à l’écran. Trois couches portent un indice caché utilisable dans le plateau d’enquête (§ Plateau) et ouvrent les 21e et 22e fins.',
              'Every call of the 12 nights hides a layer the first listen does not give. Open a call again in Free listen: on the 2nd listen, the layer is revealed here and on screen. Three layers carry a hidden clue usable on the investigation board (§ Board) and open the 21st and 22nd endings.',
            ),
          }),
        ]),
      );
    } else if (section === 'anomalies') {
      // v5.3 — journal des anomalies : 3 par nuit, 21 au total, propre au profil.
      grid.classList.add('codex-grid--anomalies');
      const ines2 = getLocale() === 'en';
      const kindLabel: Record<AnomalyKind, string> = { objet: t('OBJET', 'OBJECT'), appel: t('APPEL', 'CALL'), piece: t('PIÈCE', 'ROOM'), texte: t('TEXTE', 'TEXT') };
      grid.appendChild(
        h('div', { class: 'notice anomaly-journal__intro', style: 'grid-column:1/-1' }, [
          h('strong', { text: t(`${anomalyJournal.length} / ${ANOMALY_NIGHTS.length * ANOMALIES_PER_NIGHT} anomalies repérées dans ce profil. `, `${anomalyJournal.length} / ${ANOMALY_NIGHTS.length * ANOMALIES_PER_NIGHT} anomalies spotted in this profile. `) }),
          h('span', {
            text: t(
              'Le mode Anomalies s’active uniquement quand vous rejouez une nuit déjà terminée : trois anomalies déterministes apparaissent, un clic sur le repère discret donne un indice supplémentaire et coche l’entrée ici. Une nuit jouée pour la première fois n’en contient aucune.',
              'Anomaly mode only activates when you replay a night you already finished: three deterministic anomalies appear, clicking the discreet marker gives an extra clue and ticks the entry here. A night played for the first time has none.',
            ),
          }),
        ]),
      );
      for (const n of ANOMALY_NIGHTS) {
        const night = h('section', { class: 'anomaly-journal__night', 'data-anomaly-night': String(n), 'aria-label': `${t('Anomalies de la nuit', 'Anomalies of night')} ${n}` }, [
          h('h3', { class: 'anomaly-journal__title mono', text: `${t('NUIT', 'NIGHT')} ${String(n).padStart(2, '0')} — ${translateText(NIGHT_TITLES[n] ?? '')}` }),
        ]);
        const list = h('div', { class: 'anomaly-journal__list' });
        for (let i = 1; i <= ANOMALIES_PER_NIGHT; i++) {
          const id = `an_n${n}_${i}`;
          const entry = anomalyJournal.find((e) => e.id === id);
          if (entry) {
            list.appendChild(
              h('article', { class: 'anomaly-entry has', 'data-anomaly-entry': id, 'data-found': '1' }, [
                h('div', { class: 'anomaly-entry__head' }, [
                  h('span', { class: 'tag amber', text: kindLabel[entry.kind] }),
                  h('b', { text: ines2 && entry.titleEn ? entry.titleEn : entry.title }),
                ]),
                h('div', { class: 'anomaly-entry__clue', text: entry.clueTitle }),
                h('p', { class: 'small dim', text: entry.clueText }),
                entry.at ? h('span', { class: 'mono small dim', text: dateString(entry.at) }) : null,
              ]),
            );
          } else {
            list.appendChild(
              h('article', { class: 'anomaly-entry locked', 'data-anomaly-entry': id, 'data-found': '0' }, [
                h('div', { class: 'anomaly-entry__head' }, [
                  h('span', { class: 'tag', text: '???' }),
                  h('b', { text: t('Anomalie non repérée', 'Anomaly not spotted') }),
                ]),
                h('p', { class: 'small dim', text: t(`Rejouez la nuit ${n} et cliquez sur le repère discret pour révéler cet indice.`, `Replay night ${n} and click the discreet marker to reveal this clue.`) }),
              ]),
            );
          }
        }
        night.appendChild(list);
        grid.appendChild(night);
      }
    } else {
      const recs = Object.values(RECORDINGS);
      order(recs, (r) => foundSets.recordings.has(r.id)).forEach((r, i) => {
        const excerpt = r.lines.slice(0, 2).map((l) => `${l.t} — ${tr(l.who)} : ${l.text}`);
        const extra = [...(r.note ? [r.note] : []), ...excerpt];
        grid.appendChild(card({
          id: r.id,
          found: foundSets.recordings.has(r.id),
          no: i,
          title: r.title,
          sub: `${r.date} · ${r.time} · ${r.duration} — ${r.source}`,
          body: `Bande ${r.id}${r.clue ? ` — ${t('indice lié', 'linked clue')} : ${CLUES[r.clue]?.title ?? r.clue}` : ''}.`,
          extra,
          hint: t('Écoutez et archivez cette bande pour la retrouver ici.', 'Listen to and archive this tape to find it here.'),
          night: r.night,
        }));
      });
    }
    // v6.1 — recherche plus fine du Dossier : plusieurs mots (ET), sans accents, filtres nuit:11 / secret.
    const isEntrySection = entryTabs.some((tb) => tb.key === section);
    if (isEntrySection) {
      const input = h('input', {
        type: 'search',
        class: 'codex-search__input',
        'data-codex-search': '1',
        placeholder: t('Rechercher dans le Dossier — mots, nuit:11, secret…', 'Search the Dossier — words, night:11, secret…'),
        'aria-label': t('Rechercher dans le Dossier', 'Search the Dossier'),
        autocomplete: 'off',
        spellcheck: 'false',
      }) as HTMLInputElement;
      const count = h('span', { class: 'gallery-count mono small', 'data-codex-search-count': '1', 'aria-live': 'polite' });
      const clearBtn = button(t('Effacer', 'Clear'), 'ghost small', () => {
        input.value = '';
        apply();
        input.focus();
      });
      clearBtn.dataset.codexSearchClear = '1';
      const allCards = (): HTMLElement[] => Array.from(grid.querySelectorAll<HTMLElement>('.codex-card'));
      const apply = (): void => {
        const terms = normCodex(input.value.trim()).split(/\s+/).filter(Boolean);
        let shown = 0;
        const cards = allCards();
        for (const c of cards) {
          const hay = c.dataset.search ?? '';
          const ok = terms.every((tok) => {
            const m = tok.match(/^(?:nuit|night):(\d+)$/);
            if (m) return hay.includes(`nuit ${m[1]}`);
            if (tok === 'secret' || tok === 'secrets') return hay.includes('secret');
            return hay.includes(tok);
          });
          c.hidden = !ok;
          if (ok) shown += 1;
        }
        count.textContent = terms.length
          ? shown === 0
            ? t('0 résultat — essayez un autre mot ou nuit:11', '0 results — try another word or night:11')
            : `${shown} / ${cards.length} ${t('entrées affichées', 'entries shown')}`
          : `${cards.length} ${t('entrées', 'entries')}`;
      };
      input.addEventListener('input', apply);
      searchSlot.appendChild(
        h('div', { class: 'codex-search', 'data-codex-searchbar': '1', role: 'search' }, [
          input,
          clearBtn,
          count,
          h('span', { class: 'codex-search__hint mono small', text: t('Sans accents · plusieurs mots = tous requis · nuit:11 · secret', 'Accent-free · multiple words = all required · night:11 · secret') }),
        ]),
      );
      apply();
    }
    page.appendChild(grid);
    if (section === 'recordings') {
      page.appendChild(
        h('div', { class: 'listen-cta-row' }, [
          button(t('Mode écoute — relire les bandes', 'Listen mode — replay tapes'), 'primary small listen-open', () => void this.showListen(undefined, true)),
        ]),
      );
    }
    page.appendChild(
      h('div', { class: 'notice codex-notice' }, section === 'board'
        ? [
            h('strong', { text: `${t('Tableau d’enquête', 'Investigation board')} : ${foundSets.board.size} ${t('hypothèses validées', 'validated hypotheses')}, ${boardState.stars} ${t('étoiles', 'stars')}, ${boardState.mistakes} ${t('fautes', 'mistakes')}. ` }),
            h('span', { text: t('Les fiches, les fils, les étoiles et les indices brûlés sont sauvegardés dans ce profil. Une faute coûte un indice ; les étoiles et hypothèses validées restent acquises.', 'Cards, threads, stars and burned clues are saved in this profile. A mistake costs one clue; stars and validated hypotheses stay earned.') }),
          ]
        : section === 'missed'
        ? [
            h('strong', { text: `${t('Appels manqués', 'Missed calls')} : ${foundSets.missed.size} / 6 ${t('écoutés', 'listened')}. ` }),
            h('span', { text: t('Chaque appel manqué écouté ajoute un indice au Dossier et à vos parties, utilisable dans les recoupements et le tableau d’enquête. Aucun ne modifie la fin de l’histoire.', 'Each missed call you listen to adds a clue to the Dossier and to your runs, usable in deductions and on the investigation board. None changes the ending of the story.') }),
          ]
        : section === 'outgoing'
        ? [
            h('strong', { text: `${t('Appels sortants', 'Outgoing calls')} : ${foundSets.outgoing.size} / ${outgoingTab.total} ${t('numéros contactés', 'numbers called')}. ` }),
            h('span', { text: t('Chaque appel coûte du temps sur l’horloge de la nuit. Depuis le menu, le journal s’enrichit sans toucher à vos sauvegardes ; en pleine nuit (bouton « Appels » du HUD), le temps s’écoule sur l’horloge et l’effet rejoint la partie en cours.', 'Each call costs time on the night clock. From the menu, the log fills without touching your saves; during a night (HUD “Calls” button), time runs on the clock and the effect joins the current run.') }),
          ]
        : section === 'secondlisten'
        ? [
            h('strong', { text: `${t('Deuxième écoute', 'Second listen')} : ${secondStore.revealed.length} / ${SECOND_LISTEN_LAYERS_TOTAL} ${t('couches révélées', 'layers revealed')}, ${secondListenClueCount(secondStore)} / 3 ${t('indices cachés', 'hidden clues')}. ` }),
            h('span', { text: t('Chaque réécoute complète d’un appel révèle sa couche. Les indices cachés rejoignent le Dossier et le plateau d’enquête ; les fins 21 et 22 exigent les trois.', 'Each complete replay of a call reveals its layer. Hidden clues join the Dossier and the investigation board; endings 21 and 22 require all three.') }),
          ]
        : section === 'plan'
        ? [
            h('strong', { text: `${t('Plan de l’immeuble', 'Building map')} : ${foundSets.plan.size} / ${planTab.total} ${t('pièces découvertes', 'rooms discovered')}. ` }),
            h('span', { text: t('Chaque pièce montre ses appels, indices, documents et bandes déjà trouvés. Cliquez une entrée pour ouvrir sa fiche, ou un document pour le lire ici. Le plan se remplit à mesure que vous explorez le centre.', 'Each room shows its discovered calls, clues, documents and tapes. Click an entry to open its dossier card, or a document to read it here. The map fills up as you explore the centre.') }),
          ]
        : [
            h('strong', { text: `${sectionLabel} : ${foundSets[section as 'characters' | 'places' | 'calls' | 'clues' | 'recordings' | 'secondlisten'].size} / ${entryTabs.find((tb) => tb.key === section)?.total ?? 0} ${t('découverts', 'discovered')}. ` }),
            h('span', { text: t('Le dossier est conservé dans ce navigateur et se met à jour à chaque partie, à chaque indice et à chaque bande découverts.', 'The dossier is kept in this browser and updates with every run, clue and tape discovered.') }),
          ]),
    );
    root.appendChild(page);
    this.present(root);
    if (focusId) {
      window.setTimeout(() => {
        const el = page.querySelector<HTMLElement>(`[data-codex-id="${focusId}"]`);
        if (!el) return;
        el.classList.add('codex-card--focus');
        el.setAttribute('tabindex', '-1');
        el.scrollIntoView({ block: 'center' });
        el.focus({ preventScroll: true });
      }, 30);
    }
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
    const unlockAudio = (): void => {
      for (const id of audioV62AchievementIds(loadAudioV62Store())) this.actions.onAchievement?.(id);
    };
    const syncA11y = (): void => {
      recordA11ySettings(this.settings);
      for (const id of a11yV63AchievementIds(loadA11yV63Store())) this.actions.onAchievement?.(id);
    };

    // v6.2 — voix, ambiance et effets séparés, avec sourdine dédiée.
    const slider = (label: string, key: 'master' | 'music' | 'sfx' | 'ambience' | 'voice', hint?: string) => {
      const value = h('span', { class: 'mono small', text: `${Math.round(this.settings[key] * 100)} %` });
      const input = h('input', { class: 'range', type: 'range', min: '0', max: '100', step: '1', value: String(Math.round(this.settings[key] * 100)), 'aria-label': label, 'data-audio-slider': key }) as HTMLInputElement;
      input.addEventListener('input', () => {
        this.settings[key] = Number(input.value) / 100;
        value.textContent = `${input.value} %`;
        this.actions.onSettings(this.settings);
        if (key === 'voice' || key === 'ambience' || key === 'sfx') {
          markAudioTweak(key);
          unlockAudio();
        }
      });
      return h('div', { class: 'setting-row', 'data-setting': key }, [
        h('div', { class: 'label' }, [label, hint ? h('small', { text: hint }) : null]),
        h('div', {}, [input, value]),
      ]);
    };

    form.appendChild(slider('Volume général', 'master'));
    form.appendChild(slider('Musique', 'music', 'Boucles discrètes du menu et de la tension'));
    form.appendChild(slider('Effets sonores', 'sfx', 'Téléphones, sons d’appel, pas, portes, bruits du bâtiment'));
    form.appendChild(slider('Ambiance', 'ambience', 'Nappes dédiées à chaque nuit : néon, pluie, vent et bourdonnements'));
    form.appendChild(slider('Voix', 'voice', 'Voix des appels (panoramique stéréo) et textures vocales. Aucune voix n’est enregistrée.'));

    const toggleRow = (
      label: string,
      hint: string,
      key:
        | 'muted'
        | 'reducedAudio'
        | 'vibration'
        | 'newPlayer'
        | 'autoQuality'
        | 'dyslexiaFont'
        | 'reduceEffects'
        | 'reduceShake'
        | 'reduceFlashing'
        | 'untimedMode'
        | 'timeTrial'
        | 'soundSubtitles',
      onText: string,
      disabled = false,
    ) => {
      const input = h('input', { type: 'checkbox', disabled }) as HTMLInputElement;
      input.checked = !!this.settings[key];
      input.dataset.setting = key;
      input.addEventListener('change', () => {
        (this.settings as unknown as Record<string, boolean>)[key] = input.checked;
        this.actions.onSettings(this.settings);
        if (key === 'muted' && input.checked) {
          markAudioMuted();
          unlockAudio();
        }
        if (key === 'dyslexiaFont' || key === 'reduceShake') syncA11y();
      });
      return h('div', { class: 'setting-row', 'data-setting': key }, [
        h('div', { class: 'label' }, [label, h('small', { text: hint })]),
        h('label', { class: `check${disabled ? ' disabled' : ''}` }, [input, h('span', { text: disabled ? 'Indisponible sur cet appareil' : onText })]),
      ]);
    };

    form.appendChild(
      toggleRow('Couper tout le son', 'Sourdine : coupe la musique, les effets et les ambiances. Le jeu reste jouable.', 'muted', 'Son coupé'),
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
        h('div', { class: 'label' }, ['Qualité graphique', h('small', { text: 'Réduit les particules et les effets de lumière sur les appareils modestes. La qualité automatique peut l’abaisser si le matériel peine.' })]),
        quality,
      ]),
    );
    form.appendChild(
      toggleRow(
        'Qualité automatique',
        'Abaisse la résolution puis les effets si les images par seconde passent sous la cible (30 sur téléphone), sans retirer le jeu. Remonte après une longue période fluide.',
        'autoQuality',
        'Activée',
      ),
    );

    const motion = h('input', { type: 'checkbox' }) as HTMLInputElement;
    motion.checked = this.settings.reduceMotion;
    motion.addEventListener('change', () => {
      this.settings.reduceMotion = motion.checked;
      this.actions.onSettings(this.settings);
      syncA11y();
    });
    motion.dataset.setting = 'reduceMotion';
    form.appendChild(
      h('div', { class: 'setting-row', 'data-setting': 'reduceMotion' }, [
        h('div', { class: 'label' }, ['Réduire les animations', h('small', { text: 'Diminue les mouvements de caméra et les transitions.' })]),
        h('label', { class: 'check' }, [motion, h('span', { text: 'Activé' })]),
      ]),
    );
    form.appendChild(
      toggleRow(
        'Réduire les tremblements d’écran',
        'Supprime les secousses de l’écran (dialogues, cinématiques, menu) sans retirer le jeu.',
        'reduceShake',
        'Activé',
      ),
    );

    // v5.0 — accessibilité : police dyslexie, effets réduits, sans minutage, sous-titres sonores.
    form.appendChild(
      toggleRow(
        'Police lisible (dyslexie)',
        'Police sans empattement, lettres et mots plus espacés, interlignes aérés. Sans police à télécharger.',
        'dyslexiaFont',
        'Activée',
      ),
    );
    form.appendChild(
      toggleRow(
        'Réduire les effets',
        'Coupe le grain, les secousses, les flashs et les animations brusques (sans retirer le jeu).',
        'reduceEffects',
        'Activé',
      ),
    );
    form.appendChild(
      toggleRow(
        'Réduire les effets clignotants',
        'Supprime les clignotements et scintillements (néons, cinématiques, flashs du menu) sans retirer le jeu.',
        'reduceFlashing',
        'Activé',
      ),
    );
    form.appendChild(
      toggleRow(
        'Mode sans minutage',
        'Les appels et les choix attendent le joueur : aucun compte à rebours ne fait perdre un appel ni ne met le correspondant en attente de force.',
        'untimedMode',
        'Activé',
      ),
    );
    form.appendChild(
      toggleRow(
        'Sous-titres sonores',
        'Affiche un sous-titre pour les sons importants : sirène, porte, coup de téléphone, ligne, murmures.',
        'soundSubtitles',
        'Activés',
      ),
    );

    // v5.2 — mode contre-la-montre (aucune difficulté modifiée).
    form.appendChild(
      toggleRow(
        t('Mode contre-la-montre', 'Stopwatch mode'),
        t('Affiche le chronomètre par nuit et par partie complète dans le HUD et enregistre vos records personnels. Aucune difficulté n’est modifiée.', 'Shows the per-night and full-run stopwatch in the HUD and records your personal bests. Difficulty is not changed.'),
        'timeTrial',
        t('Chronomètre affiché', 'Stopwatch shown'),
      ),
    );

    // v5.4 — langue complète FR/EN, mémorisée par profil et appliquée partout.
    const profileLocale = getProfileLocale(getActiveProfileId());
    const lang = h('div', { class: 'seg', 'data-lang': '1', role: 'group', 'aria-label': t('Langue / Language', 'Language / Langue') });
    ([
      { v: 'fr', l: 'Français' },
      { v: 'en', l: 'English' },
    ] as const).forEach((sL) => {
      const b = h('button', { class: profileLocale === sL.v ? 'on' : '', type: 'button', text: sL.l, 'data-set-locale': sL.v, 'aria-pressed': profileLocale === sL.v ? 'true' : 'false' });
      b.addEventListener('click', () => {
        void (async () => {
          if (getProfileLocale(getActiveProfileId()) === sL.v) return;
          setProfileLocale(getActiveProfileId(), sL.v);
          this.settings.locale = sL.v;
          setLocale(sL.v);
          this.actions.onSettings(this.settings);
          const mod = await import('../core/content-runtime');
          await mod.applyContentLocale(sL.v);
          this.showSettings();
        })();
      });
      lang.appendChild(b);
    });
    form.appendChild(
      h('div', { class: 'setting-row' }, [
        h('div', { class: 'label' }, [
          t('Langue / Language', 'Language / Langue'),
          h('small', { text: t('Langue de l’interface, des appels, des indices, des fins et de tout le contenu. Mémorisée pour chaque profil.', 'Language of the interface, calls, clues, endings and all content. Saved for each profile.') }),
        ]),
        lang,
      ]),
    );

    const size = h('div', { class: 'seg', 'data-arrow-nav': '1', role: 'group', 'aria-label': 'Taille du texte' });
    ([
      { v: 'xs', l: t('Petit', 'Small') },
      { v: 'm', l: t('Normal', 'Normal') },
      { v: 'l', l: t('Grand', 'Large') },
      { v: 'xl', l: t('Très grand', 'Extra large') },
    ] as const).forEach((s) => {
      const b = h('button', { class: this.settings.textSize === s.v ? 'on' : '', type: 'button', text: s.l, 'data-set-text-size': s.v, 'aria-pressed': this.settings.textSize === s.v ? 'true' : 'false' });
      b.addEventListener('click', () => {
        this.settings.textSize = s.v;
        this.actions.onSettings(this.settings);
        Array.from(size.children).forEach((c) => {
          c.classList.remove('on');
          c.setAttribute('aria-pressed', 'false');
        });
        b.classList.add('on');
        b.setAttribute('aria-pressed', 'true');
        syncA11y();
      });
      size.appendChild(b);
    });
    form.appendChild(
      h('div', { class: 'setting-row setting-row--size' }, [
        h('div', { class: 'label' }, ['Taille du texte', h('small', { text: 'Quatre tailles — petit, normal, grand, très grand : agrandit toute l’interface, les appels et les dialogues, sans changer le monde.' })]),
        size,
      ]),
    );

    // v5.4 — sous-titres sonores agrandissables (petit, grand, très grand).
    const capSize = h('div', { class: 'seg', 'data-caption-size': '1', 'data-arrow-nav': '1', role: 'group', 'aria-label': t('Taille des sous-titres', 'Subtitle size') });
    ([
      { v: 'm', l: t('Normal', 'Normal') },
      { v: 'l', l: t('Grand', 'Large') },
      { v: 'xl', l: t('Très grand', 'Extra large') },
    ] as const).forEach((s) => {
      const b = h('button', { class: this.settings.captionSize === s.v ? 'on' : '', type: 'button', text: s.l, 'data-caption-size-btn': s.v });
      b.addEventListener('click', () => {
        this.settings.captionSize = s.v;
        this.actions.onSettings(this.settings);
        Array.from(capSize.children).forEach((c) => c.classList.remove('on'));
        b.classList.add('on');
      });
      capSize.appendChild(b);
    });
    form.appendChild(
      h('div', { class: 'setting-row setting-row--captions' }, [
        h('div', { class: 'label' }, [
          t('Taille des sous-titres', 'Subtitle size'),
          h('small', { text: t('Agrandit les sous-titres des sons importants (sirène, porte, téléphone, murmures).', 'Enlarges the subtitles for important sounds (siren, door, phone, whispers).') }),
        ]),
        capSize,
      ]),
    );

    const contrast = h('input', { type: 'checkbox' }) as HTMLInputElement;
    contrast.checked = this.settings.highContrast;
    contrast.dataset.setting = 'highContrast';
    contrast.addEventListener('change', () => {
      this.settings.highContrast = contrast.checked;
      this.actions.onSettings(this.settings);
      syncA11y();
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
          text: 'Navigation complète au clavier dans les menus, le poste 911, les appels, les documents et les épilogues : Tab pour passer d’un contrôle à l’autre, Entrée ou Espace pour valider, Échap pour revenir ou fermer, flèches pour parcourir les groupes de boutons et les onglets. En jeu : ZQSD ou WASD pour marcher (sur QWERTZ, Z avance et Q va à gauche), Maj pour courir, Ctrl ou C pour s’accroupir, souris pour regarder, clic ou E pour interagir, F pour la lampe torche, Échap pour la pause. Manette : stick gauche pour marcher, stick droit pour regarder, A pour interagir, X pour la lampe. Écran tactile : moitié gauche pour marcher, glisser à droite pour regarder, boutons à l’écran pour interagir et allumer la lampe.',
        }),
      ]),
    );
    page.appendChild(
      h('div', { class: 'settings-links' }, [
        button(t('Guide du poste 04', 'Desk 04 guide'), 'ghost small', () => this.actions.onGuide()),
        button(t('L’histoire jusqu’ici', 'Story so far'), 'ghost small', () => this.actions.onStory()),
        button(t('Crédits', 'Credits'), 'ghost small', () => this.showCredits()),
        button(t('Retour au menu', 'Back to menu'), 'ghost small', () => this.showMain()),
      ]),
    );
    root.appendChild(page);
    this.present(root);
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
      h('div', {}, [h('h2', { class: 'display', style: 'font-size:2.2rem', text: 'THE LAST CALL' }), h('p', { class: 'mono small', text: 'Un jeu d’horreur psychologique 3D à la première personne — v6.4 Le plateau d’enquête · Nightmare Cut' })]),
      h('div', {}, [
        h('h3', { text: 'Conception & écriture' }),
        h('p', { text: 'Scénario original, personnages, treize nuits (de la nuit 0 à la nuit 11, puis la nuit 13 « La relève »), vingt-quatre fins, 105 couches cachées de la Deuxième écoute, le plateau d’enquête et le mode Doute écrits pour ce jeu. Toute ressemblance avec un centre 911 existant serait une coïncidence regrettable.' }),
      ]),
      h('div', {}, [
        h('h3', { text: 'Programmation' }),
        h('p', { text: 'TypeScript, moteur 3D WebGL 2 maison sans bibliothèque 3D, Vite. Interface HTML/CSS maison, sauvegardes IndexedDB avec secours localStorage, synthèse audio WebAudio. Service worker et préchargement complet pour l’installation et le jeu hors ligne.' }),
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
        h('p', { text: 'Quatre tailles de texte (petit, normal, grand, très grand), police lisible pour la dyslexie, contraste élevé, réduction du grain, des secousses, des tremblements d’écran et des flashs, mode sans minutage où les appels attendent le joueur, sous-titres sonores des sons importants, navigation complète au clavier (Tab, Entrée, Échap, flèches) dans les menus, le Dossier et le lecteur de la Deuxième écoute, et annonces lecteur d’écran des écrans et des appels entrants. Commandes tactiles complètes (joystick, regard, rotation des objets au doigt, plan de présence), qualité automatique, vitesse de texte et volumes séparés. Le jeu ne bloque jamais l’orientation de l’appareil et reste lisible en portrait comme en paysage.' }),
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
    this.present(root);
  }
}
