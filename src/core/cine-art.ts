/**
 * v6.1 — illustrations vectorielles des cinématiques.
 * Chaque cinématique possède une scène SVG dédiée (`cine-<id>.svg`).
 * Les scènes qui portent déjà une illustration vectorielle (n11-*.svg) la
 * gardent ; toutes les autres utilisent la scène vectorielle de la cinématique.
 * Aucune scène ne reste sans image.
 */
export function cinematicArt(defId: string, sceneArt?: string): string {
  if (sceneArt && /\.svg(\?.*)?$/i.test(sceneArt)) return sceneArt;
  return `art/scenes/cine-${defId}.svg`;
}

type ArtEl = HTMLElement & { dataset: DOMStringMap };

/** Applique l'illustration et l'ambiance de nuit à une scène de cinématique. */
export function paintCineArt(el: ArtEl, defId: string, night: number, sceneArt?: string): string {
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
  const path = cinematicArt(defId, sceneArt);
  el.style.backgroundImage = `url("${base}${path}")`;
  el.dataset.cineArt = path;
  el.dataset.cineNight = String(night);
  el.classList.remove('art-in');
  void el.offsetWidth;
  el.classList.add('art-in');
  return path;
}

/** Marque la racine d'une cinématique avec sa nuit pour l'ambiance CSS. */
export function markCineNight(root: HTMLElement, night: number): void {
  root.dataset.cineNight = String(night);
  root.classList.add(`cine--n${night}`);
}
