/**
 * v5.0 — accessibilité : sous-titres sonores, annonces lecteur d'écran,
 * navigation aux flèches et audit automatique des écrans.
 * v5.9 — sous-titres bilingues FR/EN étendus aux sons de la nuit 10.
 */
import { getLocale } from './i18n';

/** Libellés des sons importants affichés en sous-titres (et lus par le lecteur d'écran). */
export const SOUND_CAPTIONS: Record<string, string> = {
  door: 'Porte qui claque',
  alarm: 'Sirène',
  ringback: 'Téléphone qui sonne dans le combiné',
  ring: 'Téléphone qui sonne',
  pickup: 'Combiné décroché',
  hangup: 'Combiné raccroché',
  static: 'Grésillement sur la ligne',
  fire: 'Crépitements de flammes',
  thunder: 'Tonnerre',
  scream: 'Cri lointain',
  whisper: 'Murmures',
  switch: 'Interrupteur',
  unplug: 'Prise arrachée',
  lineon: 'Ligne ouverte',
  hold: 'Mise en attente',
  chime: 'Carillon',
  metal: 'Métal qui grince',
  drip: 'Goutte d’eau',
  child: 'Voix d’enfant lointaine',
  ending: 'Accord de fin',
  error: 'Bip d’erreur',
  dial: 'Cadran téléphonique qui tourne',
  carrier: 'Tonalité de porteuse radio',
  linecut: 'Ligne qui se coupe',
  ringfar: 'Sonnerie lointaine',
  breath: 'Souffle dans le combiné',
  click: 'Clic',
  nightmare: 'Cor grave du Cauchemar',
  dawn: 'Accord clair de l’aube',
  nappe_cauchemar: 'Nappe du Cauchemar',
  nappe_aube: 'Nappe de l’aube claire',
};

/** v5.9 — libellés anglais des sons importants. */
export const SOUND_CAPTIONS_EN: Record<string, string> = {
  door: 'Door slamming',
  alarm: 'Siren',
  ringback: 'Phone ringing in the handset',
  ring: 'Phone ringing',
  pickup: 'Handset picked up',
  hangup: 'Handset hung up',
  static: 'Static on the line',
  fire: 'Crackling flames',
  thunder: 'Thunder',
  scream: 'Distant scream',
  whisper: 'Whispers',
  switch: 'Light switch',
  unplug: 'Plug pulled out',
  lineon: 'Line open',
  hold: 'On hold',
  chime: 'Chime',
  metal: 'Groaning metal',
  drip: 'Water drop',
  child: 'Distant child’s voice',
  ending: 'Ending chord',
  error: 'Error beep',
  dial: 'Rotary phone dial turning',
  carrier: 'Radio carrier tone',
  linecut: 'Line cutting off',
  ringfar: 'Distant ringing',
  breath: 'Breath on the handset',
  click: 'Click',
  nightmare: 'Deep Nightmare horn',
  dawn: 'Clear dawn chord',
  nappe_cauchemar: 'Nightmare drone',
  nappe_aube: 'Clear dawn pad',
};

export function registerSoundCaptions(fr: Record<string, string>, en: Record<string, string>): void {
  Object.assign(SOUND_CAPTIONS, fr);
  Object.assign(SOUND_CAPTIONS_EN, en);
}

export function captionFor(name: string): string {
  if (getLocale() === 'en') return SOUND_CAPTIONS_EN[name] ?? '';
  return SOUND_CAPTIONS[name] ?? '';
}

/** Diffuse un sous-titre sonore ; App l'affiche quand l'option est active. */
export function emitSoundCaption(name: string): void {
  if (typeof window === 'undefined') return;
  const text = captionFor(name);
  if (!text) return;
  window.dispatchEvent(new CustomEvent('tlc:sound-caption', { detail: { name, text } }));
}

export interface Announcement {
  text: string;
  urgent: boolean;
  at: number;
}

const announcements: Announcement[] = [];

/** v5.0 — journal des annonces (diagnostic et tests navigateur). */
export function getAnnouncements(): Announcement[] {
  return [...announcements];
}

export function resetAnnouncements(): void {
  announcements.length = 0;
}

function ensureLiveRegion(id: string, urgent: boolean): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    el.className = 'sr-only';
    el.setAttribute('role', urgent ? 'alert' : 'status');
    el.setAttribute('aria-live', urgent ? 'assertive' : 'polite');
    el.setAttribute('aria-atomic', 'true');
    document.body.appendChild(el);
  }
  return el;
}

/** Installe les deux zones d'annonce (polie et urgente) dans le document. */
export function installLiveRegions(): void {
  ensureLiveRegion('tlc-sr-live', false);
  ensureLiveRegion('tlc-sr-alert', true);
}

/**
 * Annonce un changement d'écran, un appel entrant ou un résultat au lecteur
 * d'écran. Le texte est aussi conservé pour le test navigateur.
 */
export function announce(text: string, urgent = false): void {
  const clean = text.trim();
  if (!clean) return;
  announcements.push({ text: clean, urgent, at: Date.now() });
  if (announcements.length > 60) announcements.shift();
  const el = ensureLiveRegion(urgent ? 'tlc-sr-alert' : 'tlc-sr-live', urgent);
  if (!el) return;
  // Deux écritures dans la même zone ne sont pas toujours relues : on vide d'abord.
  el.textContent = '';
  window.setTimeout(() => {
    if (el.isConnected) el.textContent = clean;
  }, 30);
}

/** Index suivant/précédent dans une liste pour les flèches (boucle). */
export function arrowNeighbor(count: number, current: number, key: string): number {
  if (count <= 0) return -1;
  if (key === 'ArrowRight' || key === 'ArrowDown') return (current + 1 + count) % count;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (current - 1 + count) % count;
  return -1;
}

function isVisible(el: HTMLElement): boolean {
  if (el.hidden || el.getAttribute('aria-hidden') === 'true') return false;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  const cs = getComputedStyle(el);
  // Pendant les animations d'entrée, un bouton encore transparent reste focusable au clavier.
  return cs.display !== 'none' && cs.visibility !== 'hidden';
}

/**
 * Navigation complète aux flèches : dans un groupe `[data-arrow-nav]` (ou le
 * parent direct), Gauche/Haut et Droite/Bas déplacent le focus entre boutons.
 */
export function bindArrowNavigation(root: HTMLElement): void {
  root.addEventListener('keydown', (e) => {
    if (!e.key.startsWith('Arrow')) return;
    const target = e.target as HTMLElement | null;
    if (!target || !target.matches('button, [role="tab"], [role="button"]')) return;
    if ((target as HTMLButtonElement).disabled) return;
    const scope = (target.closest('[data-arrow-nav]') ?? target.parentElement) as HTMLElement | null;
    if (!scope) return;
    const items = Array.from(
      scope.querySelectorAll<HTMLElement>('button:not([disabled]), [role="tab"]:not([aria-disabled="true"]), [role="button"]:not([aria-disabled="true"])'),
    ).filter((el) => !el.hasAttribute('data-arrow-skip') && isVisible(el));
    if (items.length < 2) return;
    const idx = items.indexOf(target);
    if (idx < 0) return;
    const next = arrowNeighbor(items.length, idx, e.key);
    if (next < 0) return;
    e.preventDefault();
    items[next].focus();
  });
}

/** Échap ramène à l'écran précédent sur les écrans de menu (hors champs de saisie). */
export function bindScreenBack(root: HTMLElement, onBack: () => void): void {
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    e.preventDefault();
    e.stopPropagation();
    onBack();
  });
}

function accessibleName(el: HTMLElement): string {
  const aria = el.getAttribute('aria-label');
  if (aria && aria.trim()) return aria.trim();
  const labelledby = el.getAttribute('aria-labelledby');
  if (labelledby) {
    const txt = labelledby
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.textContent ?? '')
      .join(' ')
      .trim();
    if (txt) return txt;
  }
  if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
    const labels = Array.from(el.labels ?? [])
      .map((l) => l.textContent ?? '')
      .join(' ')
      .trim();
    if (labels) return labels;
    if (el instanceof HTMLInputElement && (el.type === 'submit' || el.type === 'button') && el.value) return el.value;
  }
  const title = el.getAttribute('title');
  if (title && title.trim()) return title.trim();
  const text = (el.textContent ?? '').trim();
  if (text) return text;
  const img = el.querySelector('img[alt]');
  if (img) {
    const alt = img.getAttribute('alt')?.trim();
    if (alt) return alt;
  }
  return '';
}

export interface A11yAudit {
  ok: boolean;
  issues: string[];
  focusables: number;
  unnamed: number;
  hasLiveRegion: boolean;
  hasMain: boolean;
}

/** Contrôle automatique : commandes nommées, focusables, ordre de tabulation, zones live. */
export function auditA11y(root: ParentNode = document.body): A11yAudit {
  const issues: string[] = [];
  const nodes = Array.from(
    root.querySelectorAll<HTMLElement>('button, a[href], input:not([type="hidden"]), select, textarea, [tabindex], [role="button"], [role="tab"]'),
  );
  let focusables = 0;
  let unnamed = 0;
  for (const el of nodes) {
    if ((el as HTMLButtonElement).disabled) continue;
    if (!isVisible(el)) continue;
    focusables += 1;
    const name = accessibleName(el);
    if (!name) {
      unnamed += 1;
      const cls = el.className && typeof el.className === 'string' ? `.${el.className.split(/\s+/)[0]}` : '';
      issues.push(`unnamed:${el.tagName.toLowerCase()}${cls}`);
    }
    const tabindex = Number(el.getAttribute('tabindex') ?? '0');
    if (Number.isFinite(tabindex) && tabindex > 0) issues.push(`positive-tabindex:${el.tagName.toLowerCase()}`);
  }
  const hasLiveRegion = !!document.getElementById('tlc-sr-live') && !!document.getElementById('tlc-sr-alert');
  if (!hasLiveRegion) issues.push('missing-live-region');
  const hasMain = !!document.querySelector('[role="main"], main');
  if (!hasMain) issues.push('missing-main-landmark');
  return { ok: issues.length === 0, issues, focusables, unnamed, hasLiveRegion, hasMain };
}

declare global {
  interface Window {
    __TLC_A11Y__?: {
      audit: typeof auditA11y;
      announce: typeof announce;
      getAnnouncements: typeof getAnnouncements;
      resetAnnouncements: typeof resetAnnouncements;
      captions: Record<string, string>;
      captionsEn: Record<string, string>;
      captionFor: typeof captionFor;
    };
  }
}

export function exposeA11yTestApi(): void {
  if (typeof window === 'undefined') return;
  window.__TLC_A11Y__ = {
    audit: auditA11y,
    announce,
    getAnnouncements,
    resetAnnouncements,
    captions: SOUND_CAPTIONS,
    captionsEn: SOUND_CAPTIONS_EN,
    captionFor,
  };
}
