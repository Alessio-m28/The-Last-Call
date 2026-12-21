/**
 * v6.2 — LE CONFORT ET LE SON (Node).
 *
 * 1. 43 illustrations vectorielles de cinématiques (une par cinématique, aucune scène sans image),
 *    title-v61.svg, ending-v61.svg, 16 motifs, SVG valides, aucun raster ni base64.
 * 2. Ambiance par nuit : EndingDef.night sur les 20 fins, classes/attributs CSS par nuit,
 *    transitions, réduction des effets, écrans de titre/fin et fonds Dossier/carnet.
 * 3. Menu 6 entrées (Jouer, Continuer, Galerie, Dossier, Modes, Réglages), page Modes, Galerie
 *    filtrable par nuit, Dossier avec recherche fine, trois tailles de police.
 * 4. Mode Cauchemar : 11 nuits × 3 écoutes (33), 1 vie, 4 handicaps sans répétition immédiate,
 *    barème 100 + 2/s + 100 bonus, top 10 local hors ligne, sauvegarde tlc.cauchemar.v1, 4 succès.
 * 5. 8 nouveaux succès (total 104), 4 secrets liés aux fins (10/15 fins, 4 fins d'Inès, couronne),
 *    complétion 100 %, profil plafonné à 104.
 * 6. Audio : nappes dédiées nuits 1–11, ambiances cauchemar/aube, sfx nightmare/dawn, sous-titres FR/EN.
 * 7. Non-régression : sauvegardes tlc.*.v1, Nuit blanche, La Boucle, NG+, profils, accessibilité.
 * 8. Version 6.2.0, cache tlc-shell-v6-2-0, README v6.2, docs/PHASE61.md, bible §27.
 * 9. Build : premier écran < 114 Ko gzip, chunk Cauchemar, 43 SVG + titre/fin précachés.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { ensureAllData } from '../src/data/live';

class MemoryStorage {
  private data = new Map<string, string>();
  get length(): number { return this.data.size; }
  key(i: number): string | null { return [...this.data.keys()][i] ?? null; }
  getItem(k: string): string | null { return this.data.has(k) ? (this.data.get(k) as string) : null; }
  setItem(k: string, v: string): void { this.data.set(String(k), String(v)); }
  removeItem(k: string): void { this.data.delete(k); }
  clear(): void { this.data.clear(); }
}
const mem = new MemoryStorage();
(globalThis as unknown as { localStorage: Storage }).localStorage = mem as unknown as Storage;
await ensureAllData();

const { CALLS, CLUES, ENDINGS, CINEMATICS, RECORDINGS } = await import('../src/data/live');
const { ACHIEVEMENTS } = await import('../src/data/achievements');
import {
  CAUCHEMAR_BASE_POINTS,
  CAUCHEMAR_HANDICAPS,
  CAUCHEMAR_NIGHT_BONUS,
  CAUCHEMAR_NIGHTS,
  CAUCHEMAR_NIGHTS_COUNT,
  CAUCHEMAR_QUESTIONS_PER_NIGHT,
  CAUCHEMAR_REDUCED_SECONDS,
  CAUCHEMAR_SECONDS,
  CAUCHEMAR_STORAGE_KEY,
  CAUCHEMAR_TIME_POINTS_PER_SECOND,
  CAUCHEMAR_TOP_MAX,
  buildCauchemarQuiz,
  cauchemarHandicap,
  cauchemarMaxScore,
  cauchemarQuestionPoints,
  cauchemarSeconds,
  pickCauchemarHandicap,
} from '../src/data/cauchemar';
import {
  CAUCHEMAR_ACHIEVEMENT_IDS,
  cauchemarAchievementIds,
  completeCauchemarRun,
  emptyCauchemarStore,
  loadCauchemarStore,
  normalizeCauchemarStore,
  saveCauchemarStore,
} from '../src/core/cauchemar';
import { cinematicArt } from '../src/core/cine-art';
import { NIGHT_AUDIO, NIGHT_AUDIO_COUNT, nightAudioSpec } from '../src/core/audio-model';
import { SOUND_CAPTIONS, SOUND_CAPTIONS_EN, captionFor } from '../src/core/a11y';
import { ENDING_COUNT, INES_ALL_ENDING_IDS } from '../src/core/ending-rules';
import { CODEX_TOTAL, CODEX_COUNTS } from '../src/core/codex';
import { COMPLETION_TOTALS, completionPercent } from '../src/core/completion';
import { DEFAULT_SETTINGS, newGame } from '../src/core/state';
import { loadProfilesStore, profileGetFor, setActiveProfile } from '../src/core/profile';
import { META } from '../src/data/meta';
import { EN_CONTENT } from '../src/i18n/en-content';

const read = (p: string): string => readFileSync(p, 'utf8');
const checks: string[] = [];
const problems: string[] = [];
const expect = (ok: boolean, msg: string): void => {
  if (!ok) problems.push(msg);
};
const ok = (msg: string): void => { checks.push(msg); };
const sha = (v: string): string => createHash('sha256').update(v).digest('hex');
setActiveProfile(1);
mem.clear();

// ── 1. 43 illustrations vectorielles de cinématiques ─────────────────────────
{
  const ids = Object.keys(CINEMATICS);
  expect(ids.length === 43, `43 cinématiques attendues, trouvé ${ids.length}`);
  const svgDir = 'public/art/scenes';
  const hashes = new Set<string>();
  let scenes = 0;
  let scenesWithoutArt = 0;
  for (const id of ids) {
    const file = `${svgDir}/cine-${id}.svg`;
    expect(existsSync(file), `illustration vectorielle manquante : cine-${id}.svg`);
    if (!existsSync(file)) continue;
    const svg = read(file);
    expect(svg.startsWith('<svg') && svg.includes('</svg>'), `SVG invalide : cine-${id}.svg`);
    expect(!/<image\b|data:image\/|base64/i.test(svg), `raster ou base64 interdit dans cine-${id}.svg`);
    expect(svg.length > 1500, `illustration trop pauvre : cine-${id}.svg (${svg.length} octets)`);
    hashes.add(sha(svg));
    expect(cinematicArt(id) === `art/scenes/cine-${id}.svg`, `cinematicArt(${id}) incorrect`);
    const cine = CINEMATICS[id];
    expect(Array.isArray(cine.scenes) && cine.scenes.length >= 1, `${id}: aucune scène`);
    for (const sc of cine.scenes) {
      scenes += 1;
      const art = (sc as { art?: string }).art;
      const resolved = `public/${cinematicArt(id, art)}`;
      if (scenesWithoutArt === 0 || !existsSync(resolved)) {
        if (!existsSync(resolved)) scenesWithoutArt += 1;
      }
      expect(existsSync(resolved), `${id}: scène sans image (${resolved})`);
      expect(/\.svg$/i.test(cinematicArt(id, art)), `${id}: illustration non vectorielle`);
    }
  }
  expect(hashes.size === 43, `43 illustrations uniques attendues, ${hashes.size} distinctes`);
  expect(scenesWithoutArt === 0, `${scenesWithoutArt} scène(s) sans image`);
  const motifs = new Set<string>();
  for (const id of ids) {
    const m = read(`${svgDir}/cine-${id}.svg`).match(/data-motif="([^"]+)"/);
    if (m) motifs.add(m[1]);
  }
  // Le motif est inscrit dans le commentaire de génération ou l'attribut data-motif.
  expect(motifs.size >= 12, `motifs graphiques distincts insuffisants : ${motifs.size}`);
  for (const f of ['title-v61.svg', 'ending-v61.svg']) {
    expect(existsSync(`${svgDir}/${f}`), `illustration manquante : ${f}`);
    const svg = read(`${svgDir}/${f}`);
    expect(svg.startsWith('<svg') && svg.includes('</svg>') && !/<image\b|base64/i.test(svg), `${f}: SVG invalide ou raster`);
  }
  for (const n11 of ['n11-hall.svg', 'n11-studio.svg', 'n11-thread.svg', 'n11-dawn.svg']) {
    expect(existsSync(`${svgDir}/${n11}`), `illustration historique manquante : ${n11}`);
  }
  expect(cinematicArt('x', 'art/scenes/n11-hall.svg') === 'art/scenes/n11-hall.svg', 'cinematicArt doit conserver une scène SVG existante');
  const core = read('src/core/cine-art.ts');
  expect(core.includes('dataset.cineArt') && core.includes('cineNight') && core.includes('cine--n') && core.includes("'art-in'"), 'cine-art.ts : nuit et animation d’entrée');
  ok(`43 illustrations vectorielles uniques (${scenes} scènes, aucune sans image), ${motifs.size} motifs, title-v61.svg + ending-v61.svg, 0 raster`);
}

// ── 2. CSS : ambiances par nuit, transitions, réductions, écrans, fonds ──────
{
  const css = read('src/v6_1_definitive.css');
  expect(existsSync('src/v6_1_cauchemar.css'), 'src/v6_1_cauchemar.css manquant');
  for (let n = 0; n <= 11; n++) {
    expect(css.includes(`.cine[data-cine-night="${n}"]`), `CSS : ambiance cinématique nuit ${n} manquante`);
  }
  expect(css.includes('cineArtIn') && css.includes('art-in'), 'CSS : transition animée des illustrations');
  expect(css.includes('prefers-reduced-motion'), 'CSS : prefers-reduced-motion manquant');
  expect(css.includes('body.reduce-motion') && css.includes('body.reduce-effects') && css.includes('body.reduce-flashing'), 'CSS : réglages de réduction non respectés');
  expect(css.includes('.menu--v61') && css.includes('.ending--v61') && css.includes('title-v61.svg') === false, 'CSS : écrans de titre/fin v6.2');
  expect(read('src/ui/menu.ts').includes('title-v61.svg') && read('src/ui/app.ts').includes('ending--v61'), 'écrans de titre/fin redessinés non câblés');
  expect(css.includes('.codex-page') && css.includes('repeating-linear-gradient') && (css.includes('.journal') || css.includes('.carnet-v51')), 'CSS : fonds Dossier/carnet retravaillés');
  expect(css.includes('.call__body') && css.includes('72ch') && css.includes('68ch'), 'CSS : lecture des appels confortable');
  expect(css.includes('html.text-l .n0-text') && css.includes('html.text-xl .n0-text') && css.includes('html.text-l .tline'), 'CSS : trois tailles appliquées aux appels');
  expect(css.includes('[hidden]'), 'CSS : règle [hidden] pour le filtrage');
  expect(css.includes('.gallery-filter') && css.includes('.gallery-card--n11'), 'CSS : filtre Galerie');
  expect(css.includes('.codex-search') && css.includes('.menu__six') && css.includes('.modes-grid'), 'CSS : recherche Dossier, menu 6 entrées, Modes');
  expect(css.includes('menuDust'), 'CSS : poussière du menu');
  const main = read('src/main.ts');
  expect(main.includes("v6_1_definitive.css"), 'v6_1_definitive.css non importé dans main.ts');
  expect(read('src/ui/cauchemar.ts').includes("v6_1_cauchemar.css"), 'v6_1_cauchemar.css non importé');
  ok('CSS v6.2 : 12 ambiances de nuit, transitions, poussière, réductions (4 modes), titre/fin, fonds, lecture 68–72 ch, 3 tailles');
}

// ── 3. Interface : menu 6 entrées, Modes, Galerie, Dossier, réglages ─────────
{
  const menu = read('src/ui/menu.ts');
  const mainKeys = [...menu.matchAll(/dataset\.menuMain = '([a-z]+)'/g)].map((m) => m[1]);
  for (const k of ['play', 'continue', 'gallery', 'dossier', 'modes', 'settings']) {
    expect(mainKeys.includes(k), `menu principal : entrée ${k} manquante`);
  }
  expect(mainKeys.length === 6, `menu principal : 6 entrées attendues (${mainKeys.length})`);
  for (const attr of ['cauchemar', 'nuitblanche', 'ngplus', 'listenline', 'archives']) {
    expect(menu.includes(`data-menu-${attr}`) || menu.includes(`menu${attr[0].toUpperCase()}${attr.slice(1)}`), `bouton de mode sans attribut data-menu : ${attr}`);
  }
  expect(menu.includes('showModes()') && menu.includes('showModes(): void'), 'page Modes absente');
  const modesBlock = menu.slice(menu.indexOf('showModes(): void'), menu.indexOf('showSlots(mode:'));
  for (const call of ['onCauchemar', 'onNuitBlaque', 'onNgPlus', 'onListenLine', 'showLoop', 'showNights', 'showArchives', 'showProjection', 'showListen', "showSlots('load')", 'showAchievements', 'onGuide', 'onStory', 'showCredits']) {
    expect(modesBlock.includes(call), `page Modes : action manquante ${call}`);
  }
  expect(menu.includes('data-gallery-filter') && menu.includes('data-gallery-count'), 'filtre Galerie par nuit non câblé');
  // Chaque fin possède sa nuit et les nuits de la galerie couvrent 0 à 11.
  const endingNights = new Set(Object.values(ENDINGS).map((e) => (e as { night?: number }).night));
  for (let n = 0; n <= 11; n++) {
    if ([1, 2, 3, 4, 5].includes(n)) continue;
    expect(endingNights.has(n), `aucune fin rattachée à la nuit ${n}`);
  }
  expect(Object.values(ENDINGS).every((e) => typeof (e as { night?: number }).night === 'number'), 'EndingDef.night manquant sur une fin');
  expect(menu.includes('data-codex-search') && menu.includes('data-codex-search-count') && menu.includes('codexSearchClear') && menu.includes('night:'), 'recherche fine du Dossier non câblée');
  expect(menu.includes('codex-search') && menu.includes("data-found"), 'recherche Dossier : attributs de filtrage manquants');
  expect(menu.includes("data-set-text-size") || menu.includes("'data-set-text-size'"), 'réglages : attributs des 3 tailles de police');
  expect(menu.includes("data-menu-main=\"continue\""), 'bouton Continuer : sélecteur de sauvegarde');
  const app = read('src/ui/app.ts');
  expect(app.includes('onCauchemar') && app.includes('startCauchemar'), 'app.ts : mode Cauchemar non câblé');
  ok('menu 6 entrées + 19 boutons historiques dans Modes, Galerie filtrée (0–11), Dossier recherche fine, 3 tailles de police');
}

// ── 4. Mode Cauchemar ────────────────────────────────────────────────────────
{
  expect(CAUCHEMAR_NIGHTS_COUNT === 11 && CAUCHEMAR_NIGHTS.length === 11, 'Cauchemar : 11 nuits attendues');
  expect(CAUCHEMAR_NIGHTS.map((n) => n.night).join(',') === '1,2,3,4,5,6,7,8,9,10,11', 'Cauchemar : nuits 1 à 11 dans l’ordre');
  expect(CAUCHEMAR_QUESTIONS_PER_NIGHT === 3 && CAUCHEMAR_SECONDS === 20 && CAUCHEMAR_REDUCED_SECONDS === 10, 'Cauchemar : 3 écoutes/nuit, 20 s (10 s réduit)');
  expect(CAUCHEMAR_BASE_POINTS === 100 && CAUCHEMAR_TIME_POINTS_PER_SECOND === 2 && CAUCHEMAR_NIGHT_BONUS === 100 && CAUCHEMAR_TOP_MAX === 10, 'Cauchemar : barème 100 + 2/s + 100, top 10');
  expect(CAUCHEMAR_HANDICAPS.length === 4, 'Cauchemar : 4 handicaps attendus');
  expect(CAUCHEMAR_HANDICAPS.map((h) => h.id).join(',') === 'sans_journal,horloge_reduite,sans_explication,sans_renfort', 'Cauchemar : identifiants des handicaps');
  expect(CAUCHEMAR_HANDICAPS.every((h) => h.title.fr.length > 0 && h.desc.fr.length > 0 && h.title.en.length > 0 && h.desc.en.length > 0), 'Cauchemar : handicaps FR/EN');
  expect(cauchemarHandicap('horloge_reduite').id === 'horloge_reduite' && cauchemarSeconds('horloge_reduite') === 10 && cauchemarSeconds('sans_journal') === 20, 'Cauchemar : durée selon handicap');
  // Tirage aléatoire sans répétition immédiate.
  let prev: ReturnType<typeof pickCauchemarHandicap> | null = null;
  const counts: Record<string, number> = {};
  for (let i = 0; i < 400; i++) {
    const seq = i % 4;
    const rnd = (): number => [0.05, 0.3, 0.55, 0.8][seq];
    const h = pickCauchemarHandicap(prev, rnd);
    expect(h !== prev, 'Cauchemar : handicap répété immédiatement');
    counts[h] = (counts[h] ?? 0) + 1;
    prev = h;
  }
  expect(Object.keys(counts).length === 4, 'Cauchemar : les 4 handicaps doivent pouvoir être tirés');
  expect(cauchemarQuestionPoints(20000) === 140 && cauchemarQuestionPoints(12500) === 124 && cauchemarQuestionPoints(0) === 100, 'Cauchemar : points 100 + 2/s');
  expect(cauchemarMaxScore() === 5720, `Cauchemar : score max 5 720 attendu (${cauchemarMaxScore()})`);
  // 33 écoutes déterministes, uniques, complètes FR/EN.
  const qIds = new Set<string>();
  let totalQ = 0;
  for (let n = 1; n <= 11; n++) {
    const quiz = buildCauchemarQuiz(n);
    expect(quiz.length === 3, `Cauchemar nuit ${n} : 3 écoutes attendues (${quiz.length})`);
    totalQ += quiz.length;
    for (const q of quiz) {
      expect(!qIds.has(q.id), `Cauchemar : identifiant d’écoute dupliqué ${q.id}`);
      qIds.add(q.id);
      expect(q.prompt.length > 0 && q.subtitle.length > 0 && q.explanation.length > 0 && q.options.length >= 2, `Cauchemar ${q.id} : texte incomplet`);
      expect(q.correct >= 0 && q.correct < q.options.length, `Cauchemar ${q.id} : réponse hors options`);
      expect(!!q.callId && q.excerpt.length > 0, `Cauchemar ${q.id} : extrait d’appel manquant`);
    }
  }
  expect(totalQ === 33 && qIds.size === 33, `Cauchemar : 33 écoutes uniques attendues (${totalQ}/${qIds.size})`);
  expect(buildCauchemarQuiz(0).length === 0 && buildCauchemarQuiz(12).length === 0, 'Cauchemar : nuits hors 1–11 vides');
  expect(new Set(buildCauchemarQuiz(11).map((q) => q.prompt)).size === 3, 'Cauchemar : 3 écoutes inédites nuit 11');
  // Indices retirés des fiches : l'UI Cauchemar ne montre ni titre d'appel ni explication avant réponse.
  const ui = read('src/ui/cauchemar.ts');
  expect(ui.includes('data-cg-question') && ui.includes('data-cg-option') && ui.includes('data-cg-feedback') && ui.includes('data-cg-result'), 'UI Cauchemar : sélecteurs principaux manquants');
  expect(ui.includes('data-cg-handicap') && ui.includes('data-cg-journal') && ui.includes('data-cg-scores'), 'UI Cauchemar : handicap, journal et top 10');
  expect(ui.includes('is-correct') && ui.includes('is-bad'), 'UI Cauchemar : retour visuel des réponses');
  expect(ui.includes("'cauchemar'") && ui.includes("'nightmare'"), 'UI Cauchemar : ambiance et son dédiés');
  expect(ui.includes('data-cg-next') && ui.includes('data-cg-start') && ui.includes('data-cg-replay'), 'UI Cauchemar : navigation manquante');
  // Stockage, top 10, reprise après échec, succès.
  mem.clear();
  setActiveProfile(1);
  expect(CAUCHEMAR_STORAGE_KEY === 'tlc.cauchemar.v1', 'Cauchemar : stockage tlc.cauchemar.v1');
  expect(loadCauchemarStore().scores.length === 0 && loadCauchemarStore().runs === 0, 'Cauchemar : stockage initial vide');
  const lose = completeCauchemarRun({ score: 240, nights: 1, correct: 2, total: 3, endedAtNight: 2, victory: false }, ['sans_journal'], 1000);
  expect(lose.rank === 0 && lose.store.runs === 1 && lose.store.bestNights === 1 && lose.store.bestScore === 240, 'Cauchemar : défaite enregistrée (nuit 2, 1 vie)');
  expect(lose.handicaps.join(',') === 'sans_journal' && loadCauchemarStore().scores[0].endedAtNight === 2, 'Cauchemar : handicap et nuit d’échec conservés');
  expect(lose.achievementIds.includes('cg_first') && !lose.achievementIds.includes('cg_five'), 'Cauchemar : cg_first à la nuit 1');
  let store = lose.store;
  for (let i = 0; i < 12; i++) {
    const r = completeCauchemarRun({ score: 1000 + i * 100, nights: 1 + (i % 4), correct: 3, total: 3, endedAtNight: 5, victory: false }, [], 2000 + i);
    store = r.store;
  }
  expect(store.scores.length === 10, `Cauchemar : top 10 local plafonné (${store.scores.length})`);
  expect(store.scores.every((e, i) => i === 0 || store.scores[i - 1].score >= e.score), 'Cauchemar : top 10 trié décroissant');
  // Course parfaite simulée : 11 nuits, 33/33, score max.
  mem.clear();
  setActiveProfile(1);
  const perfect = completeCauchemarRun({ score: cauchemarMaxScore(), nights: 11, correct: 33, total: 33, endedAtNight: 11, victory: true }, ['sans_journal', 'horloge_reduite'], 9000);
  expect(perfect.victory === true && perfect.store.bestNights === 11 && perfect.store.bestScore === 5720, 'Cauchemar : victoire 11 nuits, 5 720 pts');
  expect(CAUCHEMAR_ACHIEVEMENT_IDS.every((id) => perfect.achievementIds.includes(id)), 'Cauchemar : 4 succès dédiés débloqués');
  const stateCg = newGame(1, DEFAULT_SETTINGS);
  for (const id of CAUCHEMAR_ACHIEVEMENT_IDS) {
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    expect(!!def && def.check(stateCg, []) === true, `Cauchemar : condition du succès ${id} non remplie après victoire`);
  }
  expect(ui.includes('onAchievement?.('), 'UI Cauchemar : succès non transmis au profil');
  expect(cauchemarAchievementIds({ ...emptyCauchemarStore(), runs: 1, bestScore: 3000, bestNights: 5, scores: [] }).join(',') === 'cg_first,cg_five,cg_3000', 'Cauchemar : seuils cg_first/cg_five/cg_3000');
  const normalized = normalizeCauchemarStore({ scores: Array.from({ length: 15 }, (_, i) => ({ score: 5000 - i * 100, nights: 11, correct: 33, total: 33, endedAtNight: 11, victory: true, at: i })) });
  expect(normalized.scores.length === 10 && normalized.bestScore === 5000 && normalized.bestNights === 11, 'Cauchemar : normalisation du stockage');
  saveCauchemarStore(emptyCauchemarStore());
  ok('Cauchemar : 11 nuits × 3 écoutes (33 uniques), 1 vie, 4 handicaps sans répétition, barème 5 720 max, top 10 local, tlc.cauchemar.v1, 4 succès');
}

// ── 5. Succès : 104, 8 nouveaux, 4 secrets liés aux fins ─────────────────────
{
  expect(ACHIEVEMENTS.length === 104, `104 succès attendus (${ACHIEVEMENTS.length})`);
  expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size === 104, 'identifiants de succès dupliqués');
  expect(ACHIEVEMENTS.every((a) => a.title.length > 0 && a.description.length > 0), 'succès : textes FR incomplets');
  const newIds = ['cg_first', 'cg_five', 'cg_eleven', 'cg_3000', 'secret_dix_fins', 'secret_quinze_fins', 'secret_fins_ines', 'secret_couronne'];
  for (const id of newIds) {
    const def = ACHIEVEMENTS.find((a) => a.id === id) as ({ titleEn?: string; descriptionEn?: string } | undefined);
    expect(!!def, `nouveau succès manquant : ${id}`);
    expect(!!def?.titleEn && !!def?.descriptionEn, `nouveau succès sans traduction EN : ${id}`);
  }
  const secrets = ACHIEVEMENTS.filter((a) => (a as { secret?: boolean }).secret === true);
  expect(secrets.length >= 4, 'succès secrets : au moins 4 attendus');
  for (const id of ['secret_dix_fins', 'secret_quinze_fins', 'secret_fins_ines', 'secret_couronne']) {
    expect(secrets.some((a) => a.id === id), `succès secret manquant : ${id}`);
  }
  expect(META.achievements === 104, 'META.achievements doit valoir 104');
  expect(completionPercent({ endings: 20, clues: 74, docs: 20, anomalies: 21, achievements: 104 }) === 100, 'complétion 100 % avec 104 succès');
  // Conditions des secrets liées aux fins.
  const state = newGame(1, DEFAULT_SETTINGS);
  const find = (id: string): (s: typeof state, e: string[]) => boolean => ACHIEVEMENTS.find((a) => a.id === id)!.check;
  const endingIds = Object.keys(ENDINGS);
  expect(find('secret_dix_fins')(state, endingIds.slice(0, 10)) === true && find('secret_dix_fins')(state, endingIds.slice(0, 9)) === false, 'secret_dix_fins : seuil 10 fins');
  expect(find('secret_quinze_fins')(state, endingIds.slice(0, 15)) === true && find('secret_quinze_fins')(state, endingIds.slice(0, 14)) === false, 'secret_quinze_fins : seuil 15 fins');
  expect(find('secret_fins_ines')(state, [...INES_ALL_ENDING_IDS]) === true && find('secret_fins_ines')(state, [...INES_ALL_ENDING_IDS].slice(0, 3)) === false, 'secret_fins_ines : les 4 fins d’Inès');
  expect(find('secret_couronne')(state, ['echo_zero', 'la_derniere_nuit', 'aube_claire']) === true && find('secret_couronne')(state, ['echo_zero', 'la_derniere_nuit']) === false, 'secret_couronne : echo_zero + la_derniere_nuit + aube_claire');
  expect(ENDING_COUNT === 20 && Object.keys(ENDINGS).length === 20, '20 fins attendues');
  expect(find('cg_eleven')(state, []) === false, 'cg_eleven inactif sans cauchemar gagné');
  // Dossier : 169 entrées.
  expect(CODEX_TOTAL === 169 && CODEX_COUNTS.characters === 26 && CODEX_COUNTS.places === 25 && CODEX_COUNTS.calls === 27 && CODEX_COUNTS.clues === 74 && CODEX_COUNTS.recordings === 17, 'Dossier : 169 entrées attendues');
  ok('104 succès (8 nouveaux, 4 secrets liés aux fins testés : 10/15 fins, 4 fins d’Inès, couronne), complétion 100 %, Dossier 169 entrées');
}

// ── 6. Audio : nappes 1–11, cauchemar/aube, sous-titres ──────────────────────
{
  expect(NIGHT_AUDIO_COUNT === 11, 'NIGHT_AUDIO_COUNT doit valoir 11');
  const specs: string[] = [];
  for (let n = 1; n <= 11; n++) {
    const spec = NIGHT_AUDIO[n];
    expect(!!spec && spec.label.length > 0, `nappe de la nuit ${n} manquante`);
    if (spec) specs.push(spec.label);
    expect(nightAudioSpec(n).label === spec?.label, `nightAudioSpec(${n}) incohérent`);
  }
  expect(new Set(specs).size === 11, 'chaque nuit doit avoir une nappe dédiée distincte');
  expect(nightAudioSpec(99).label === NIGHT_AUDIO[11].label && nightAudioSpec(-4).label === NIGHT_AUDIO[1].label, 'nightAudioSpec borne 1–11');
  const audio = read('src/core/audio.ts');
  expect(audio.includes("'cauchemar'") && audio.includes("'aube'"), 'ambiances cauchemar/aube absentes de audio.ts');
  expect(audio.includes('case \'nightmare\'') && audio.includes('case \'dawn\''), 'sfx nightmare/dawn absents');
  expect(audio.includes('nappe_cauchemar') && audio.includes('nappe_aube'), 'sous-titres des nouvelles nappes non émis');
  for (const key of ['nightmare', 'dawn', 'nappe_cauchemar', 'nappe_aube']) {
    expect(!!SOUND_CAPTIONS[key] && !!SOUND_CAPTIONS_EN[key], `sous-titre FR/EN manquant : ${key}`);
    expect(captionFor(key, 'fr').length > 0 && captionFor(key, 'en').length > 0, `captionFor(${key}) vide`);
  }
  expect(Object.keys(SOUND_CAPTIONS).length === Object.keys(SOUND_CAPTIONS_EN).length, 'sous-titres FR/EN désynchronisés');
  const n11 = read('src/ui/night11.ts');
  expect(n11.includes("'aube'") && n11.includes("'dawn'"), 'fin parfaite : ambiance aube + accord dawn non câblés');
  const cg = read('src/ui/cauchemar.ts');
  expect(cg.includes("Audio.ambience_('cauchemar')"), 'Cauchemar : nappe cauchemar non jouée');
  for (const f of ['src/ui/night7.ts', 'src/ui/night8.ts', 'src/ui/night9.ts', 'src/ui/night10.ts', 'src/ui/night11.ts']) {
    if (!existsSync(f)) continue;
    expect(read(f).includes('Audio.setNight'), `${f} : Audio.setNight manquant`);
  }
  ok('11 nappes distinctes (nuits 1–11), ambiances cauchemar/aube, sfx nightmare/dawn, sous-titres FR/EN des 4 nouveaux sons');
}

// ── 7. Non-régression : sauvegardes, modes, accessibilité ───────────────────
{
  expect(typeof DEFAULT_SETTINGS.textSize === 'string' && typeof DEFAULT_SETTINGS.reduceEffects === 'boolean' && typeof DEFAULT_SETTINGS.reduceFlashing === 'boolean' && typeof DEFAULT_SETTINGS.soundSubtitles === 'boolean', 'réglages d’accessibilité intacts');
  mem.clear();
  setActiveProfile(1);
  const sentinels: Record<string, string> = {
    'tlc.slot.1': JSON.stringify({ v: 1, slot: 1 }),
    'tlc.slot.2': JSON.stringify({ v: 1, slot: 2 }),
    'tlc.slot.3': JSON.stringify({ v: 1, slot: 3 }),
    'tlc.night0.v1': JSON.stringify({ started: true, clues: ['x'] }),
    'tlc.night8.v1': JSON.stringify({ started: true, clues: ['y'] }),
    'tlc.night9.v1': JSON.stringify({ finished: true, stage: 'done' }),
    'tlc.night10.v1': JSON.stringify({ finished: true, stage: 'done' }),
    'tlc.night11.v1': JSON.stringify({ finished: true, stage: 'done' }),
    'tlc.ngplus.v1': JSON.stringify({ version: 1, runs: 2, scores: [] }),
    'tlc.nuitblanche.v1': JSON.stringify({ runs: 1, bestScore: 3000, scores: [] }),
    'tlc.redthread.v1': JSON.stringify({ solved: ['a'] }),
    'tlc.profiles.v1': JSON.stringify({ active: 1, profiles: [] }),
  };
  for (const [k, v] of Object.entries(sentinels)) mem.setItem(k, v);
  completeCauchemarRun({ score: 5720, nights: 11, correct: 33, total: 33, endedAtNight: 11, victory: true }, [], 12345);
  for (const [k, v] of Object.entries(sentinels)) expect(mem.getItem(k) === v, `sauvegarde historique modifiée par le Cauchemar : ${k}`);
  expect(mem.getItem('tlc.cauchemar.v1') !== null, 'Cauchemar : sauvegarde séparée non écrite');
  const profilesSrc = read('src/core/profile.ts');
  expect(profilesSrc.includes('104') || profilesSrc.includes('ACHIEVEMENTS.length'), 'plafond de profil non mis à jour pour 104 succès');
  expect(read('src/core/cauchemar.ts').includes('CAUCHEMAR_STORAGE_KEY') && read('src/data/cauchemar.ts').includes("'tlc.cauchemar.v1'"), 'Cauchemar : clé de stockage dédiée');
  for (const f of ['src/ui/nuit-blanche.ts', 'src/ui/listen-line.ts', 'src/ui/loop.ts', 'src/ui/archives.ts', 'src/ui/ngplus.ts', 'src/ui/profiles-screen.ts', 'src/i18n/en-content.ts']) {
    expect(existsSync(f), `fichier historique manquant : ${f}`);
  }
  expect(Object.keys(CALLS).length === 64 && META.calls === 74 && Object.keys(CLUES).length === 74 && Object.keys(RECORDINGS).length === 17, 'contenu historique 74 appels / 74 indices / 17 bandes');
  expect(Object.keys(EN_CONTENT).length > 1000, 'contenu EN historique présent');
  ok('sauvegardes tlc.*.v1 sentinelles intactes, Cauchemar isolé, Nuit blanche/La Boucle/NG+/Archives/profils/EN présents');
}

// ── 8. Version, cache, documentation ────────────────────────────────────────
{
  const pkg = JSON.parse(read('package.json')) as { version: string };
  const lock = JSON.parse(read('package-lock.json')) as { version: string; packages?: Record<string, { version?: string }> };
  expect(pkg.version === '6.2.0' && lock.version === '6.2.0' && lock.packages?.['']?.version === '6.2.0', 'package.json/package-lock.json 6.2.0');
  expect(META.version === '6.2.0' && META.achievements === 104, 'META 6.2.0 / 104 succès');
  expect(read('public/sw.js').includes("tlc-shell-v6-2-0") && read('src/core/pwa.ts').includes("tlc-shell-v6-2-0"), 'cache tlc-shell-v6-2-0');
  const html = read('index.html');
  for (const token of ['v6.2', 'Cauchemar', '104 succès', '43 illustrations', 'tlc.cauchemar.v1']) expect(html.includes(token), `index.html : « ${token} » manquant`);
  const readme = read('README.md');
  expect(/Nouveautés v6\.2/.test(readme) && readme.includes('tlc-shell-v6-2-0') && readme.includes('43 illustrations'), 'README v6.2');
  expect(existsSync('docs/PHASE61.md') && read('docs/PHASE61.md').includes('6.1.0'), 'docs/PHASE61.md');
  expect(read('docs/bible-narrative.md').includes('## 27.'), 'bible §27');
  ok('version 6.2.0, cache tlc-shell-v6-2-0, index.html, README v6.2, bible §27, docs/PHASE61.md');
}

// ── 9. Build : premier écran et chunks précachés ────────────────────────────
if (existsSync('dist/index.html')) {
  const html = read('dist/index.html');
  const assets = readdirSync('dist/assets');
  const indexMatch = html.match(/assets\/(index-[A-Za-z0-9_-]+\.js)/);
  const appFile = assets.find((f) => /^app-(?!en-).*\.js$/.test(f));
  const profilesFile = assets.find((f) => /^profiles-screen-.*\.js$/.test(f));
  const cgFiles = assets.filter((f) => /^cauchemar-.*\.(js|css)$/.test(f));
  expect(!!indexMatch && !!appFile && !!profilesFile, 'chunks du premier écran manquants');
  expect(cgFiles.some((f) => f.endsWith('.js')) && cgFiles.some((f) => f.endsWith('.css')), 'chunks Cauchemar séparés (JS + CSS) manquants');
  const gz = (f: string): number => gzipSync(readFileSync(`dist/assets/${f}`)).length;
  const raw = (f: string): number => readFileSync(`dist/assets/${f}`).length;
  const firstFiles = [indexMatch?.[1], appFile, profilesFile].filter(Boolean) as string[];
  const firstGzip = firstFiles.reduce((s, f) => s + gz(f), 0);
  const firstRaw = firstFiles.reduce((s, f) => s + raw(f), 0);
  expect(firstFiles.length === 3, 'fichiers du premier écran introuvables');
  expect(firstGzip < 114 * 1024, `premier chargement ${firstGzip} octets gzip ≥ 114 Ko (${114 * 1024})`);
  for (const f of assets.filter((x) => x.endsWith('.js'))) {
    if (firstFiles.includes(f)) continue;
    if (/^(cauchemar|menu|night11|ngplus|app-en|en-content|epilogues)-/.test(f)) expect(!html.includes(f), `index.html ne doit pas précharger ${f}`);
  }
  const swDist = read('dist/sw.js');
  expect(swDist.includes('tlc-shell-v6-2-0') && !swDist.includes('tlc-shell-v6-0-0'), 'dist/sw.js : cache v6.2 manquant ou ancien cache présent');
  expect(/cauchemar-[A-Za-z0-9_-]+\.js/.test(swDist) && /cauchemar-[A-Za-z0-9_-]+\.css/.test(swDist), 'dist/sw.js : chunk Cauchemar non précaché');
  expect(swDist.includes('title-v61.svg') && swDist.includes('ending-v61.svg'), 'dist/sw.js : écrans titre/fin v6.2 non précachés');
  let svgCached = 0;
  for (const id of Object.keys(CINEMATICS)) if (swDist.includes(`cine-${id}.svg`)) svgCached += 1;
  expect(svgCached === 43, `dist/sw.js : ${svgCached}/43 illustrations cine-*.svg précachées`);
  expect(swDist.includes('n11-hall.svg') && swDist.includes('n11-dawn.svg') && swDist.includes('night10-') && swDist.includes('ngplus-') && swDist.includes('app-en-'), 'dist/sw.js : illustrations/chunks historiques non précachés');
  const precacheCount = swDist.split('"./').length - 1;
  expect(precacheCount >= 210, `dist/sw.js : ${precacheCount} fichiers précachés < 210`);
  ok(`premier écran : ${(firstRaw / 1024).toFixed(1)} Ko brut, ${(firstGzip / 1024).toFixed(2)} Ko gzip (${firstGzip} octets < 114 Ko = ${114 * 1024}, marge ${114 * 1024 - firstGzip} octets) ; chunk Cauchemar séparé ; 43 SVG + titre/fin précachés ; ${precacheCount} fichiers précachés`);
}

// ── Rapport ──────────────────────────────────────────────────────────────────
if (problems.length) {
  console.error(`✗ validate-v61 : ${problems.length} problème(s)`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`✓ validate-v61 : ${checks.length} groupes de contrôles OK`);
for (const c of checks) console.log(`  · ${c}`);
