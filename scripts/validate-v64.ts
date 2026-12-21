/**
 * v6.4 — LE PLATEAU D'ENQUÊTE (Node).
 *
 * 1. Plateau refondu : liège zoomable/déplaçable, ficelle, 5 thèmes, disposition
 *    par profil dans tlc.plateau.v1, clavier/tactile, hors ligne.
 * 2. Mode Doute : fiabilité faible/moyen/solide, 2 indices faux, déduction
 *    fragile sans étoile, conséquence narrative, correction et retour en arrière.
 * 3. Nuit 13 « La relève » : 6 appels, 6 indices, 2 lieux, piste des indices
 *    cachés de la Deuxième écoute, dialogue différent et piste perdue.
 * 4. Fins 23 « La relève » et 24 « Le fil réparé » (doute corrigé requis).
 * 5. 8 nouveaux succès (120 au total), complétion 100 %, META à jour.
 * 6. Dossier 190 entrées, 26 hypothèses / 26 déductions, 83 indices.
 * 7. Non-régression : 12 nuits, 22 fins historiques, 105 couches, clés tlc.*.v1 ;
 *    version 6.4.0, cache tlc-shell-v6-4-0, README, PHASE64, bible §30, 6 captures.
 * 8. Build : premier écran < 114 Ko gzip, chunks différés précachés, 43 SVG.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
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

const { CALLS, CLUES, ENDINGS, RECORDINGS, DOCS } = await import('../src/data/live');
const { ACHIEVEMENTS } = await import('../src/data/achievements');
const { NIGHT0_CALLS } = await import('../src/data/night0');
const { NIGHT8_CALLS } = await import('../src/data/night8');
const { NIGHT9_CALLS } = await import('../src/data/night9');
const { NIGHT10_CALLS } = await import('../src/data/night10');
const { NIGHT11_CALLS, NIGHT11_CLUES } = await import('../src/data/night11');
const { emptyNight11State, saveNight11State } = await import('../src/core/night11');
const {
  NIGHT13_META,
  NIGHT13_BRIEFING,
  NIGHT13_CALLS,
  NIGHT13_CLUES,
  NIGHT13_CALL_COUNT,
  NIGHT13_CLUE_COUNT,
  NIGHT13_PLACE_IDS,
  NIGHT13_FINAL_CALL_ID,
  NIGHT13_DOUBT_CALL_ID,
  NIGHT13_DOUBT_NODE_ID,
  night13Node,
} = await import('../src/data/night13');
const {
  NIGHT13_STORAGE_KEY,
  NIGHT13_CALLS_TOTAL,
  NIGHT13_CLUES_TOTAL,
  NIGHT13_ACHIEVEMENT_IDS,
  emptyNight13State,
  normalizeNight13State,
  loadNight13State,
  saveNight13State,
  night13Unlocked,
  night13InProgress,
  night13SecretReady,
  night13RepairedReady,
  unlockNight13Ending,
  unlockNight13RepairedEnding,
  night13AchievementIds,
  refreshNight13Achievements,
  completeNight13ForUi,
} = await import('../src/core/night13');
const { DEDUCTIONS } = await import('../src/data/deductions');
const {
  BOARD_HYPOTHESES,
  emptyBoard,
  linkClues,
  validateHypothesis,
  correctDoubtfulHypothesis,
  doubtedHypotheses,
  correctedHypotheses,
  saveBoard,
  loadBoard,
  boardAchievementFlags,
} = await import('../src/core/board');
const {
  RELIABILITY_ORDER,
  RELIABILITY_LABELS,
  FALSE_CLUES,
  isFalseClue,
  clueReliability,
  reliabilityLabel,
  deductionReliability,
  deductionUsesFalseClue,
  falseCluesIn,
  doubtConsequence,
} = await import('../src/core/doubt');
const {
  PLATEAU_STORAGE_KEY,
  PLATEAU_VERSION,
  PLATEAU_THEMES,
  PLATEAU_THEME_LABELS,
  PLATEAU_ZOOM_MIN,
  PLATEAU_ZOOM_MAX,
  PLATEAU_ACHIEVEMENT_IDS,
  clueTheme,
  groupCluesByTheme,
  emptyPlateauState,
  clampZoom,
  clampPan,
  normalizePlateauState,
  loadPlateauState,
  savePlateauState,
  defaultCardPosition,
  cardPosition,
  setCardPosition,
  setPlateauViewport,
  setPlateauTheme,
  markPlateauDoubtCorrected,
  resetPlateauLayout,
  plateauAchievementIds,
  recordPlateau,
} = await import('../src/core/plateau');
const {
  CODEX_TOTAL,
  CODEX_COUNTS,
  emptyCodexStored,
  collectCodexDiscovery,
  loadCodexStored,
  persistCodexDiscovery,
} = await import('../src/core/codex');
const { CODEX_CALLS, CODEX_PLACES, CODEX_CHARACTERS } = await import('../src/data/codex');
const {
  ENDING_COUNT,
  NIGHT13_FINAL_ENDING_ID,
  NIGHT13_REPAIRED_ENDING_ID,
  NIGHT11_SECOND_ENDING_ID,
  NIGHT11_DOUBLE_ENDING_ID,
} = await import('../src/core/ending-rules');
const { SECOND_LISTEN_CLUE_IDS, SECOND_LISTEN_LAYERS_TOTAL, loadSecondListenStore, saveSecondListenStore, emptySecondListenStore, secondListenEndingReady, recordSecondListenListen } = await import('../src/core/second-listen');
const { SECOND_LAYERS } = await import('../src/data/second-listen');
const { COMPLETION_TOTALS, completionPercent, profileCompletion } = await import('../src/core/completion');
const { profileGetFor, profileSetFor, setActiveProfile, profileSummary } = await import('../src/core/profile');
const { META, GAME_VERSION, GAME_CODENAME } = await import('../src/data/meta');
const { EN_CONTENT } = await import('../src/i18n/en-content');
const { setLocale } = await import('../src/core/i18n');

const read = (p: string): string => readFileSync(p, 'utf8');
const checks: string[] = [];
const problems: string[] = [];
const expect = (ok: boolean, msg: string): void => {
  if (!ok) problems.push(msg);
};
const ok = (msg: string): void => { checks.push(msg); };
setLocale('fr');
setActiveProfile(1);

const readProfileJson = <T,>(id: number, key: string, fallback: T): T => {
  try {
    const raw = profileGetFor(id as never, key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

// ── 1. Plateau d'enquête : zoom, pan, thèmes, disposition, clavier/tactile ──
{
  expect(PLATEAU_STORAGE_KEY === 'tlc.plateau.v1' && PLATEAU_VERSION === 1, 'stockage tlc.plateau.v1 v1');
  expect(PLATEAU_THEMES.length === 5 && ['origine', 'voix', 'lignes', 'suture', 'releve'].every((t) => (PLATEAU_THEMES as readonly string[]).includes(t)), '5 thèmes du plateau');
  for (const key of ['all', ...PLATEAU_THEMES]) {
    const label = PLATEAU_THEME_LABELS[key as keyof typeof PLATEAU_THEME_LABELS];
    expect(!!label?.fr && !!label?.en && label.fr !== label.en, `libellé de thème FR/EN manquant : ${key}`);
  }
  expect(PLATEAU_ZOOM_MIN === 0.6 && PLATEAU_ZOOM_MAX === 1.8, 'bornes de zoom 0,6–1,8');
  expect(clampZoom(0.2) === 0.6 && clampZoom(9) === 1.8 && clampZoom(1.25) === 1.25 && clampZoom(Number.NaN) === 1, 'clampZoom');
  expect(clampPan(-99999) === -1800 && clampPan(99999) === 1800 && clampPan(12.6) === 13, 'clampPan');
  const grouped = groupCluesByTheme(Object.keys(CLUES));
  expect(Object.values(grouped).reduce((s, list) => s + list.length, 0) === Object.keys(CLUES).length, 'regroupement par thème : tous les indices classés');
  expect((PLATEAU_THEMES as readonly string[]).every((t) => grouped[t as keyof typeof grouped].length > 0), 'chaque thème doit contenir au moins un indice');
  expect(Object.keys(NIGHT13_CLUES).every((id) => clueTheme(id) === 'releve'), 'les indices de la nuit 13 sont dans le thème releve');
  expect(SECOND_LISTEN_CLUE_IDS.every((id) => clueTheme(id) === 'voix'), 'les indices cachés sont dans le thème voix');

  mem.clear();
  setActiveProfile(1);
  const p1 = emptyPlateauState();
  expect(p1.version === 1 && p1.zoom === 1 && p1.theme === 'all' && Object.keys(p1.positions).length === 0 && !p1.moved && !p1.zoomed && !p1.themed, 'état de plateau initial');
  const def = defaultCardPosition('voss_disparu', 0, 0);
  setCardPosition(p1, 'voss_disparu', 410, 260);
  setPlateauViewport(p1, 1.4, 120, -80);
  setPlateauTheme(p1, 'suture');
  const saved = savePlateauState(p1, 1);
  expect(saved.moved && saved.zoomed && saved.themed && saved.zoom === 1.4 && saved.theme === 'suture' && saved.positions.voss_disparu.x === 410, 'sauvegarde de la disposition');
  const loaded = loadPlateauState(1);
  expect(loaded.zoom === 1.4 && loaded.panX === 120 && loaded.panY === -80 && loaded.theme === 'suture' && loaded.positions.voss_disparu.y === 260, 'relecture de la disposition');
  expect(cardPosition(loaded, 'voss_disparu', def).x === 410 && cardPosition(loaded, 'inconnu', def).x === def.x, 'position par fiche + repli par défaut');
  // Isolation par profil : le profil 2 ne voit pas la disposition du profil 1.
  const p2 = loadPlateauState(2);
  expect(Object.keys(p2.positions).length === 0 && p2.zoom === 1 && p2.theme === 'all', 'disposition isolée par profil');
  expect(profileGetFor(2 as never, 'tlc.plateau.v1') === null || Object.keys(loadPlateauState(2).positions).length === 0, 'profil 2 sans tlc.plateau.v1 hérité');
  savePlateauState(setPlateauTheme(emptyPlateauState(), 'releve'), 2);
  expect(loadPlateauState(2).theme === 'releve' && loadPlateauState(1).theme === 'suture', 'thème propre à chaque profil');

  // Normalisation : valeurs invalides, positions inconnues, zoom/pan bornés.
  const rawBad = normalizePlateauState({
    positions: { voss_disparu: { x: 99999, y: -40 }, inexistant: { x: 10, y: 10 }, casse: { x: 'x', y: 2 } },
    zoom: 12,
    panX: -99999,
    panY: 99999,
    theme: 'inconnu',
    moved: false,
    zoomed: false,
    themed: false,
    doubtCorrected: true,
  });
  expect(Object.keys(rawBad.positions).length === 1 && rawBad.positions.voss_disparu.x === 2600 && rawBad.positions.voss_disparu.y === 0, 'normalisation des positions');
  expect(rawBad.zoom === 1.8 && rawBad.panX === -1800 && rawBad.panY === 1800 && rawBad.theme === 'all' && rawBad.doubtCorrected === true, 'normalisation zoom/pan/thème');
  expect(rawBad.moved && rawBad.zoomed, 'indicateurs déduits de la disposition');
  expect(normalizePlateauState(null).zoom === 1 && normalizePlateauState('x').theme === 'all', 'normalisation tolérante');

  // Réinitialisation : positions, zoom, pan, thème remis à zéro ; indicateurs de succès conservés.
  const beforeReset = normalizePlateauState({ ...saved, doubtCorrected: true });
  const reset = resetPlateauLayout(beforeReset);
  expect(Object.keys(reset.positions).length === 0 && reset.zoom === 1 && reset.panX === 0 && reset.panY === 0 && reset.theme === 'all', 'réinitialisation de la disposition');
  expect(reset.moved && reset.zoomed && reset.themed && reset.doubtCorrected, 'succès du plateau conservés après réinitialisation');

  // Succès du plateau.
  const fresh = emptyPlateauState();
  expect(plateauAchievementIds(fresh).length === 0, 'aucun succès de plateau sur un état vierge');
  const z = emptyPlateauState();
  setPlateauViewport(z, 1.2, 0, 0);
  expect(plateauAchievementIds(z).includes('pl_zoom') && !plateauAchievementIds(z).includes('pl_layout'), 'pl_zoom sans pl_layout');
  const m = emptyPlateauState();
  setCardPosition(m, 'voss_disparu', 100, 100);
  expect(plateauAchievementIds(m).includes('pl_zoom') && plateauAchievementIds(m).includes('pl_layout'), 'pl_zoom + pl_layout après déplacement');
  const t = emptyPlateauState();
  setPlateauTheme(t, 'lignes');
  expect(plateauAchievementIds(t).includes('pl_theme') && recordPlateau(t, { save: false }).includes('pl_theme'), 'pl_theme');
  const d = markPlateauDoubtCorrected(emptyPlateauState());
  expect(plateauAchievementIds(d).includes('doute_corrige') && plateauAchievementIds(emptyPlateauState(), true).includes('doute_corrige'), 'doute_corrige sur le plateau');
  expect(PLATEAU_ACHIEVEMENT_IDS.length === 4, '4 succès propres au plateau');

  const boardUi = read('src/ui/board.ts');
  const plateauCss = read('src/v6_4_plateau.css');
  const night13Css = read('src/v6_4_night13.css');
  for (const token of ['data-board', 'data-board-canvas', 'data-board-cork', 'data-board-theme', 'data-board-zoom-in', 'data-board-zoom-out', 'data-board-reset', 'data-board-recenter', 'data-board-layout-reset', 'data-card-grip', 'data-card-theme', 'data-x', 'data-y', 'data-thread', 'data-hypothesis-id', 'data-validate-hypothesis', 'data-correct-hypothesis', 'data-doubt-narrative', 'data-card-reliability', 'data-hypothesis-reliability', 'data-board-doubted', 'data-board-validated', 'data-board-stars', 'pointerdown', 'pointermove', 'pointerup', 'keydown', 'ArrowLeft', 'ArrowRight', 'aria-pressed']) {
    expect(boardUi.includes(token), `plateau UI : ${token} manquant`);
  }
  for (const token of ['loadPlateauState', 'setCardPosition', 'setPlateauViewport', 'setPlateauTheme', 'recordPlateau', 'markPlateauDoubtCorrected', 'resetPlateauLayout']) {
    expect(boardUi.includes(token), `plateau UI : ${token} non câblé`);
  }
  for (const token of ['board-canvas', 'board-card__grip', 'board-thread', 'board-theme', 'board-doubt', 'board-card__rel--weak', 'board-doubt-narrative', 'n13-doubt-banner', 'touch-action']) {
    expect(plateauCss.includes(token), `v6_4_plateau.css : ${token} manquant`);
  }
  expect(night13Css.includes("v6_4_plateau.css") && night13Css.includes("v5_9_night11.css"), 'v6_4_night13.css doit embarquer les styles du plateau et de la nuit 11');
  expect(boardUi.includes("from '../core/plateau'") && boardUi.includes("from '../data/clues'"), 'plateau UI : imports plateau/données');
  ok('plateau : liège zoomable 0,6–1,8 et déplaçable, ficelle, 5 thèmes, disposition par profil tlc.plateau.v1, réinitialisation, clavier/tactile, 4 succès');
}

// ── 2. Mode Doute : fiabilité, indices faux, déduction fragile, correction ───
{
  expect(RELIABILITY_ORDER.join(',') === 'weak,medium,solid', 'ordre de fiabilité faible/moyen/solide');
  for (const level of RELIABILITY_ORDER) {
    const l = RELIABILITY_LABELS[level];
    expect(!!l?.fr && !!l?.en && reliabilityLabel(level) === l, `libellé de fiabilité ${level}`);
    expect(!/faux|false/i.test(l.fr) && !/faux|false/i.test(l.en), `libellé ${level} ne doit pas spoiler un indice faux`);
  }
  expect(FALSE_CLUES.length === 2 && FALSE_CLUES.includes('n13_faux_relais') && FALSE_CLUES.includes('n13_voix_poste15'), '2 indices faux attendus');
  expect(FALSE_CLUES.every((id) => !!CLUES[id] && isFalseClue(id)), 'les indices faux existent et sont reconnus');
  expect(!isFalseClue('n13_souffle_relais') && !isFalseClue('sl_souffle'), 'les indices faibles ne sont pas faux');
  // Aucun indice faux dans les recoupements historiques.
  const historicalDeductions = DEDUCTIONS.filter((d) => !d.id.startsWith('n13_'));
  expect(historicalDeductions.length === 24 && historicalDeductions.every((d) => !deductionUsesFalseClue(d.a, d.b)), 'les indices faux n’entrent dans aucun recoupement historique');
  expect(deductionUsesFalseClue('n13_faux_relais', 'n13_voix_poste15') && falseCluesIn('n13_faux_relais', 'n13_voix_poste15').length === 2, 'recoupement des deux indices faux');
  expect(deductionUsesFalseClue('n13_faux_relais', 'sl_souffle') && falseCluesIn('n13_faux_relais', 'sl_souffle').join(',') === 'n13_faux_relais', 'falseCluesIn ne renvoie que les indices faux');

  // Niveaux de fiabilité par défaut et explicites.
  expect(clueReliability('n13_faux_relais') === 'weak' && clueReliability('n13_voix_poste15') === 'weak' && clueReliability('n13_souffle_relais') === 'weak', 'indices faux et souffle de la relève : faible');
  expect(clueReliability('n13_relais_ordre') === 'solid' && clueReliability('n13_heure_relève') === 'solid', 'ordre de relève et heure de la relève : solide');
  expect(clueReliability('n13_tilleuls_relais') === 'medium', 'Tilleuls de la relève : moyen');
  expect(clueReliability('sl_souffle') === 'weak' && clueReliability('sl_hesitation') === 'weak' && clueReliability('sl_mot_inverse') === 'weak', 'indices cachés : faible');
  expect(clueReliability('mf_ferrand_appel') === 'medium' && clueReliability('out_ines_pause') === 'medium' && clueReliability('opt_cafe_minuit') === 'medium', 'appels manqués/sortants/optionnels : moyen');
  expect(clueReliability('voss_disparu') === 'solid' && clueReliability('n11_dossier_final') === 'solid' && clueReliability('ronde_silhouette') === 'solid', 'indices historiques : solide');
  expect(deductionReliability('n13_faux_relais', 'n13_voix_poste15') === 'weak' && deductionReliability('n13_relais_ordre', 'n13_heure_relève') === 'solid' && deductionReliability('n13_relais_ordre', 'n13_tilleuls_relais') === 'medium', 'fiabilité d’une déduction = la plus faible des deux');
  for (const id of Object.keys(CLUES)) expect(RELIABILITY_ORDER.includes(clueReliability(id)), `fiabilité invalide pour ${id}`);

  // Conséquence narrative visible.
  const weakNarr = doubtConsequence('n13_faux_relais', 'n13_voix_poste15');
  const medNarr = doubtConsequence('n13_relais_ordre', 'n13_tilleuls_relais');
  expect(weakNarr.fr.includes('fragile') && weakNarr.fr.includes('corriger') && weakNarr.en.includes('Fragile') && weakNarr.en.includes('repair'), 'conséquence narrative faible FR/EN');
  expect(medNarr.fr.includes('incertaine') && medNarr.en.includes('Uncertain') && medNarr.fr !== weakNarr.fr, 'conséquence narrative moyenne distincte');

  // Plateau : une déduction fragile ne donne pas d'étoile, puis se corrige.
  mem.clear();
  setActiveProfile(1);
  const owned = ['n13_faux_relais', 'n13_voix_poste15', 'n13_relais_ordre', 'n13_heure_relève', 'n13_souffle_relais', 'n13_tilleuls_relais'];
  const board = emptyBoard();
  expect(BOARD_HYPOTHESES.length === 26 && BOARD_HYPOTHESES.filter((h) => h.id.startsWith('n13_')).length === 2, '26 hypothèses dont 2 de la nuit 13');
  const linkFalse = linkClues(board, 'n13_faux_relais', 'n13_voix_poste15', owned);
  expect(linkFalse.ok && linkFalse.kind === 'link' && linkFalse.hypothesis?.id === 'n13_rumeur_poste15', 'fil posé entre les deux indices faux');
  const doubtRes = validateHypothesis(board, 'n13_rumeur_poste15', owned);
  expect(doubtRes.ok && doubtRes.kind === 'doubt' && doubtRes.hypothesis?.id === 'n13_rumeur_poste15', 'déduction sur indice faux : kind doubt');
  expect(!!doubtRes.narrative && doubtRes.narrative.fr === weakNarr.fr && doubtRes.falseClues?.join(',') === 'n13_faux_relais,n13_voix_poste15', 'déduction fragile : conséquence narrative + indices faux révélés');
  expect(board.validated.length === 0 && board.stars === 0 && board.doubted.join(',') === 'n13_rumeur_poste15' && board.mistakes === 0, 'déduction fragile : pas d’étoile, pas de faute, doute enregistré');
  expect(doubtedHypotheses(board).length === 1 && doubtedHypotheses(board)[0].id === 'n13_rumeur_poste15' && correctedHypotheses(board).length === 0, 'hypothèses douteuses listées');
  // La même déduction ne peut pas être re-validée comme une simple validation.
  const again = validateHypothesis(board, 'n13_rumeur_poste15', owned);
  expect(again.kind === 'doubt' && board.stars === 0 && board.doubted.length === 1, 're-valider une déduction fragile reste un doute');
  // Persistance du doute.
  saveBoard(board);
  const reloaded = loadBoard();
  expect(reloaded.doubted.join(',') === 'n13_rumeur_poste15' && reloaded.validated.length === 0 && reloaded.stars === 0, 'doute persisté dans tlc.board.v1');
  // Retour en arrière : correction.
  const fixRes = correctDoubtfulHypothesis(reloaded, 'n13_rumeur_poste15', owned);
  expect(fixRes.ok && fixRes.kind === 'corrected' && fixRes.starGain === 1, 'correction de la déduction fragile');
  expect(reloaded.validated.includes('n13_rumeur_poste15') && reloaded.corrected.includes('n13_rumeur_poste15') && reloaded.doubted.length === 0 && reloaded.stars === 1 && reloaded.mistakes === 0, 'déduction corrigée : validée, corrigée, +1 étoile');
  expect(correctedHypotheses(reloaded).length === 1 && doubtedHypotheses(reloaded).length === 0, 'listes doute/corrigé après correction');
  saveBoard(reloaded);
  expect(loadBoard().corrected.join(',') === 'n13_rumeur_poste15' && loadBoard().stars === 1 && loadBoard().doubted.length === 0, 'correction persistée');
  expect(correctDoubtfulHypothesis(reloaded, 'n13_rumeur_poste15', owned).kind === 'already' && reloaded.stars === 1, 'correction non rejouable');
  // Un indice seulement faible (non faux) ne bloque pas la validation.
  const b2 = emptyBoard();
  linkClues(b2, 'n13_souffle_relais', 'n13_tilleuls_relais', owned);
  const weakOk = validateHypothesis(b2, 'n13_souffle_tilleuls', owned);
  expect(weakOk.ok && weakOk.kind === 'validated' && weakOk.starGain === 1 && b2.validated.includes('n13_souffle_tilleuls') && b2.doubted.length === 0, 'indice faible non faux : déduction validée normalement');
  expect(validateHypothesis(emptyBoard(), 'inconnue', owned).kind === 'invalid', 'hypothèse inconnue invalide');
  // Normalisation : doubted/corrected filtrés sur les hypothèses connues, doubted exclut les validées.
  const normalized = normalizePlateauState({ positions: {} });
  expect(normalized.version === 1, 'normalisation plateau indépendante du doute');
  const boardNorm = loadBoard();
  expect(Array.isArray(boardNorm.doubted) && Array.isArray(boardNorm.corrected), 'tableau rétrocompatible sans doubted/corrected');
  expect(boardAchievementFlags(reloaded).hypothesis && boardAchievementFlags(reloaded).stars === false, 'succès de tableau : hypothèse validée, étoiles < 5');
  ok('doute : fiabilité faible/moyen/solide, 2 indices faux, déduction fragile sans étoile + narration, correction +1 étoile, persistance doubted/corrected');
}

// ── 3. Nuit 13 « La relève » : contenu, piste cachée, doute, fins 23/24 ──────
{
  expect(NIGHT13_META.night === 13 && !!NIGHT13_META.title.fr && !!NIGHT13_META.title.en && NIGHT13_META.title.fr === 'LA RELÈVE', 'métadonnées de la nuit 13');
  expect(NIGHT13_CALL_COUNT === 6 && NIGHT13_CALLS.length === 6, '6 appels attendus pour la nuit 13');
  expect(NIGHT13_CALLS.map((c) => c.id).join(',') === 'n13_c01,n13_c02,n13_c03,n13_c04,n13_c05,n13_c06', 'identifiants n13_c01..n13_c06');
  expect(NIGHT13_CLUE_COUNT === 6 && Object.keys(NIGHT13_CLUES).length === 6, '6 indices attendus pour la nuit 13');
  expect(NIGHT13_PLACE_IDS.length === 2 && NIGHT13_PLACE_IDS.includes('poste_15') && NIGHT13_PLACE_IDS.includes('quai_relève'), '2 nouveaux lieux poste_15 et quai_relève');
  expect(NIGHT13_CALLS_TOTAL === 6 && NIGHT13_CLUES_TOTAL === 6, 'constantes 6 appels / 6 indices');
  expect(NIGHT13_CALLS.some((c) => c.place === 'poste_15') && NIGHT13_CALLS.some((c) => c.place === 'quai_relève'), 'les deux lieux sont mis en avant par des appels');
  // Tous les indices de la nuit 13 sont dans CLUES, collectés par les appels, bilingues, traduits EN.
  const callClues = NIGHT13_CALLS.flatMap((c) => c.clues);
  for (const id of Object.keys(NIGHT13_CLUES)) {
    expect(!!CLUES[id], `indice nuit 13 absent de CLUES : ${id}`);
    expect(callClues.includes(id), `indice nuit 13 jamais accordé par un appel : ${id}`);
    const c = NIGHT13_CLUES[id];
    expect(c.id === id && !!c.title.fr && !!c.title.en && c.title.fr !== c.title.en && c.text.fr.length >= 40 && c.text.en.length >= 40 && c.text.fr !== c.text.en, `indice ${id} : FR/EN incomplet`);
    const cc = CLUES[id];
    expect(!!cc && !!EN_CONTENT[cc.title] && !!EN_CONTENT[cc.text], `indice ${id} : traduction EN_CONTENT manquante`);
  }
  expect(new Set(callClues).size === 6 && callClues.every((id) => id in NIGHT13_CLUES), 'chaque appel accorde un indice valide, tous distincts');
  // Structure des appels : lignes FR/EN, nœuds atteignables, pas de cul-de-sac.
  for (const call of NIGHT13_CALLS) {
    expect(!!call.label.fr && !!call.label.en && call.label.fr !== call.label.en && !!call.from.fr && !!call.from.en && !!call.clock && !!call.number, `appel ${call.id} : métadonnées bilingues`);
    expect(call.nodes.length >= 3, `appel ${call.id} : nœuds manquants`);
    const ids = new Set(call.nodes.map((n) => n.id));
    expect(ids.has(call.start), `appel ${call.id} : nœud de départ inconnu`);
    for (const n of call.nodes) {
      expect(n.lines.length >= 1, `appel ${call.id}/${n.id} : lignes vides`);
      for (const line of n.lines) {
        expect(!!line.who && !!line.text.fr && !!line.text.en && line.text.fr !== line.text.en, `appel ${call.id}/${n.id} : ligne non bilingue`);
      }
      for (const ch of n.choices ?? []) {
        expect(ids.has(ch.next), `appel ${call.id}/${n.id} : choix vers nœud inconnu ${ch.next}`);
        expect(!!ch.label.fr && !!ch.label.en && ch.label.fr !== ch.label.en, `appel ${call.id}/${n.id} : choix non bilingue`);
        if (ch.note) expect(!!ch.note.fr && !!ch.note.en, `appel ${call.id}/${n.id} : note non bilingue`);
      }
      if (!n.choices || n.choices.length === 0) expect(!n.next || ids.has(n.next), `appel ${call.id}/${n.id} : suite vers nœud inconnu`);
    }
    // Parcours exhaustif : tous les nœuds sont atteignables depuis le départ.
    const seen = new Set<string>();
    const stack = [call.start];
    while (stack.length) {
      const id = stack.pop() as string;
      if (seen.has(id)) continue;
      seen.add(id);
      const node = call.nodes.find((n) => n.id === id);
      if (!node) continue;
      if (node.next) stack.push(node.next);
      for (const ch of node.choices ?? []) stack.push(ch.next);
    }
    expect(seen.size === ids.size, `appel ${call.id} : nœuds inatteignables (${[...ids].filter((id) => !seen.has(id)).join(', ')})`);
    expect(call.nodes.some((n) => (!n.choices || n.choices.length === 0) && !n.next), `appel ${call.id} : aucun nœud terminal`);
  }
  // Appel 2 : choix verrouillé par les indices cachés de la Deuxième écoute.
  const c2 = NIGHT13_CALLS.find((c) => c.id === 'n13_c02');
  const c2choices = c2?.nodes.flatMap((n) => n.choices ?? []) ?? [];
  const guarded = c2choices.find((ch) => ch.requiresHiddenClues === true);
  expect(!!guarded && !!guarded.note?.fr.includes('Deuxième écoute'), 'appel 2 : choix « Écouter le souffle » verrouillé par les indices cachés');
  expect(c2?.nodes.some((n) => n.lines.some((l) => l.text.fr.includes('deuxième écoute'))), 'appel 2 : piste appuyée sur les indices cachés de la Deuxième écoute');
  // Appel 4 : déduction fausse → piste perdue, dialogue différent, retour en arrière.
  const c4 = NIGHT13_CALLS.find((c) => c.id === NIGHT13_DOUBT_CALL_ID);
  expect(!!c4, 'appel 4 du doute présent');
  const c4choices = c4?.nodes.flatMap((n) => n.choices ?? []) ?? [];
  const doubtChoice = c4choices.find((ch) => ch.doubt === true);
  expect(!!doubtChoice && doubtChoice.next === NIGHT13_DOUBT_NODE_ID, 'appel 4 : choix de la piste fausse vers b_doute');
  const doubtNode = c4 ? night13Node(c4, NIGHT13_DOUBT_NODE_ID) : undefined;
  expect(!!doubtNode && doubtNode.lines.some((l) => /PISTE PERDUE/.test(l.text.fr) && /LEAD LOST/.test(l.text.en)), 'nœud b_doute : piste perdue visible');
  expect(doubtNode?.lines.some((l) => /dialogue.*chang/i.test(l.text.fr) && /dialogue.*chang/i.test(l.text.en)), 'nœud b_doute : dialogue différent annoncé');
  const backChoice = (doubtNode?.choices ?? []).find((ch) => ch.correctDoubt === true);
  expect(!!backChoice && backChoice.next === 'b_verif', 'retour en arrière possible depuis b_doute');
  const lostChoice = (doubtNode?.choices ?? []).find((ch) => ch.doubtLost === true);
  expect(!!lostChoice && lostChoice.next === 'end_corrompu' && !lostChoice.correctDoubt, 'continuer malgré la piste perdue');
  expect(c4?.nodes.some((n) => n.id === 'b_verif' && n.lines.some((l) => /rumeur/i.test(l.text.fr))), 'nœud b_verif : vérification de la rumeur');
  // Appel 6 : deux choix finaux, dont « corrige » réservé au doute corrigé.
  const c6 = NIGHT13_CALLS.find((c) => c.id === NIGHT13_FINAL_CALL_ID);
  const finals = c6?.nodes.flatMap((n) => n.choices ?? []).filter((ch) => !!ch.final) ?? [];
  expect(finals.length === 2 && finals.some((ch) => ch.final === 'relais') && finals.some((ch) => ch.final === 'corrige'), 'appel 6 : choix finaux relais et corrige');
  const corrigeChoice = finals.find((ch) => ch.final === 'corrige');
  expect(!!corrigeChoice && /corrig/i.test(corrigeChoice.label.fr) && /repaired/i.test(corrigeChoice.label.en), 'choix final corrige : libellé explicite');
  expect(NIGHT13_BRIEFING.every((b) => !!b.fr && !!b.en && b.fr !== b.en), 'briefing nuit 13 bilingue');

  // Core : stockage, déverrouillage, normalisation.
  mem.clear();
  setActiveProfile(1);
  expect(NIGHT13_STORAGE_KEY === 'tlc.night13.v1', 'sauvegarde séparée tlc.night13.v1');
  expect(!night13Unlocked(1) && !night13InProgress(1) && !night13SecretReady(1) && !night13RepairedReady(1), 'nuit 13 verrouillée au départ');
  const st0 = emptyNight13State();
  expect(st0.version === 1 && !st0.started && !st0.finished && st0.clues.length === 0 && !st0.doubtRoute && !st0.doubtCorrected && !st0.doubtLost, 'état nuit 13 initial');
  const st11 = emptyNight11State();
  st11.started = true;
  st11.finished = true;
  st11.stage = 'done';
  saveNight11State(st11, 1);
  expect(night13Unlocked(1), 'nuit 13 débloquée après la nuit 11 terminée');
  expect(!night13Unlocked(2), 'nuit 13 verrouillée pour un autre profil');
  expect(saveNight13State({ ...st0, started: true, stage: 'calls', callIndex: 2, nodeId: 'a', lineIndex: 1, clues: ['n13_relais_ordre'] }, 1).started, 'sauvegarde nuit 13 en cours');
  expect(loadNight13State(1).callIndex === 2 && loadNight13State(1).clues.join(',') === 'n13_relais_ordre', 'relecture nuit 13 en cours');
  expect(loadNight13State(2).callIndex === 0 && loadNight13State(2).clues.length === 0, 'sauvegarde nuit 13 isolée par profil');
  const bad = normalizeNight13State({ callIndex: 99, stage: 'x', clues: ['inconnu', 'n13_relais_ordre', 'n13_relais_ordre', 4], callsDone: ['n13_c01', '', 3], errors: -5, doubtCorrected: 'oui' });
  expect(bad.callIndex === 6 && bad.stage === 'briefing' && bad.clues.join(',') === 'n13_relais_ordre' && bad.callsDone.join(',') === 'n13_c01' && bad.errors === 0 && bad.doubtCorrected === false, 'normalisation nuit 13');
  expect(normalizeNight13State({ finished: true, stage: 'calls' }).stage === 'done', 'finished force stage done');

  // Piste cachée : secondListenEndingReady exige les 3 indices cachés.
  saveSecondListenStore(emptySecondListenStore(), 1);
  expect(!secondListenEndingReady(1), 'indices cachés absents : piste verrouillée');
  const sl = emptySecondListenStore();
  sl.clues = [...SECOND_LISTEN_CLUE_IDS];
  sl.revealed = ['n1_c01', 'n4_c01', 'n9_c02'];
  saveSecondListenStore(sl, 1);
  expect(secondListenEndingReady(1), '3 indices cachés réunis : piste secrète disponible');
  expect(secondListenEndingReady(1) && !secondListenEndingReady(2), 'indices cachés isolés par profil');
  // La 2e écoute du bon appel accorde bien un indice caché.
  const sl2 = emptySecondListenStore();
  saveSecondListenStore(sl2, 2);
  recordSecondListenListen('n1_c01', 1, 11, 'sl_souffle', 2);
  recordSecondListenListen('n1_c01', 1, 11, 'sl_souffle', 2);
  expect(loadSecondListenStore(2).clues.length === 1 && !secondListenEndingReady(2), '1 indice caché ne suffit pas pour la piste');
  saveSecondListenStore(sl, 1);

  // 23e fin : garde terminée, 6 appels, 6 indices, choix final « relais ».
  const readyNight = (patch: Partial<ReturnType<typeof emptyNight13State>>) => {
    const st = {
      ...emptyNight13State(),
      started: true,
      finished: true,
      stage: 'done' as const,
      callIndex: 6,
      callsDone: NIGHT13_CALLS.map((c) => c.id),
      clues: Object.keys(NIGHT13_CLUES),
      choices: { n13_final: 'relais' },
      finishedAt: 3,
      ...patch,
    };
    return saveNight13State(st, 1);
  };
  profileSetFor(1, 'tlc.endings', JSON.stringify([]));
  profileSetFor(1, 'tlc.achievements', JSON.stringify([]));
  // Cas 1 : sans doute corrigé, fin « relais » uniquement.
  readyNight({});
  expect(night13SecretReady(1) && !night13RepairedReady(1), 'fin 23 prête, fin 24 non prête sans doute corrigé');
  const r23 = completeNight13ForUi(1);
  expect(r23.ready && r23.isNew && !r23.repairedReady && !r23.repairedNew && r23.finalChoice === 'relais', 'completeNight13ForUi : fin 23 seule');
  expect(readProfileJson<string[]>(1, 'tlc.endings', []).join(',') === 'relais_tenu', '23e fin débloquée : relais_tenu');
  expect(r23.unlocked.sort().join(',') === 'n13_fin,n13_indices,n13_relais,n13_six', 'succès nuit 13 débloqués (hors doute_corrige)');
  expect(readProfileJson<string[]>(1, 'tlc.achievements', []).includes('n13_fin') && !readProfileJson<string[]>(1, 'tlc.achievements', []).includes('doute_corrige'), 'succès n13_fin sans doute_corrige');
  expect(!night13RepairedReady(1), 'piste perdue non corrigée : fin 24 inaccessible');
  // Cas 2 : choix « corrige » sans doute corrigé → la 24e fin reste verrouillée.
  readyNight({ choices: { n13_final: 'corrige' } });
  expect(night13SecretReady(1) && !night13RepairedReady(1), 'choix corrige sans doute corrigé : fin 24 verrouillée');
  const rNoFix = completeNight13ForUi(1);
  expect(!rNoFix.repairedReady && !rNoFix.repairedNew && !rNoFix.message.includes('24 / 24'), 'choix corrige sans doute corrigé : uniquement la fin 23');
  expect(!readProfileJson<string[]>(1, 'tlc.endings', []).includes('fil_repare'), 'fil_repare non débloquée sans doute corrigé');
  // Cas 3 : doute corrigé + choix « corrige » + 6 appels + 6 indices → 24e fin.
  readyNight({ doubtRoute: true, doubtCorrected: true, hiddenRoute: true, choices: { n13_final: 'corrige', n13_c04: 'revenir' } });
  expect(night13SecretReady(1) && night13RepairedReady(1), 'fin 24 prête avec doute corrigé');
  const r24 = completeNight13ForUi(1);
  expect(r24.ready && r24.repairedReady && r24.repairedNew && r24.isNew === false && r24.doubtCorrected === true && r24.callsDone === 6 && r24.missingClues === 0, 'completeNight13ForUi : fin 24 débloquée');
  expect(readProfileJson<string[]>(1, 'tlc.endings', []).sort().join(',') === 'fil_repare,relais_tenu', 'fins 23 et 24 dans la galerie');
  expect(readProfileJson<string[]>(1, 'tlc.achievements', []).includes('doute_corrige') && r24.unlocked.includes('doute_corrige'), 'succès doute_corrige débloqué');
  expect(r24.message.includes('24 / 24') && r24.chime === true, 'message 24 / 24 et chime');
  // Rejouer la nuit 13 ne redonne pas les fins.
  const rAgain = completeNight13ForUi(1);
  expect(!rAgain.isNew && !rAgain.repairedNew && rAgain.unlocked.length === 0, 'fins déjà acquises : pas de doublon');
  // Manque d'un indice : aucune fin.
  readyNight({ clues: Object.keys(NIGHT13_CLUES).slice(0, 5), doubtCorrected: true, choices: { n13_final: 'corrige' } });
  expect(!night13SecretReady(1) && !night13RepairedReady(1), '5 indices : fins verrouillées');
  const rMiss = completeNight13ForUi(1);
  expect(!rMiss.ready && rMiss.missingClues === 1 && !rMiss.message.includes('Fin débloquée') && rMiss.message.includes('indice'), '5 indices : message de manque');
  // Fin 23 acquise par night13AchievementIds / refreshNight13Achievements.
  profileSetFor(1, 'tlc.endings', JSON.stringify(['relais_tenu', 'fil_repare']));
  profileSetFor(1, 'tlc.achievements', JSON.stringify([]));
  readyNight({ doubtCorrected: true, choices: { n13_final: 'corrige' } });
  const wanted = night13AchievementIds(loadNight13State(1), ['relais_tenu', 'fil_repare']);
  expect(wanted.length === 5 && NIGHT13_ACHIEVEMENT_IDS.every((id) => wanted.includes(id)), '5 succès de la nuit 13 (dont doute_corrige)');
  const refreshed = refreshNight13Achievements(1);
  expect(refreshed.length === 5 && refreshNight13Achievements(1).length === 0, 'refreshNight13Achievements idempotent');
  unlockNight13Ending(1);
  unlockNight13RepairedEnding(1);
  expect(new Set(readProfileJson<string[]>(1, 'tlc.endings', [])).size === 2, 'déblocages de fins idempotents');

  // UI nuit 13 : sélecteurs et câblage.
  const n13ui = read('src/ui/night13.ts');
  for (const token of ['data-night13-screen', 'data-n13-start', 'data-n13-take-desk', 'data-n13-call', 'data-n13-choice', 'data-n13-final', 'n13Back', 'data-n13-doubt-status', 'data-n13-award-next', 'n13EndCall', 'data-night13-done', 'data-n13-ending', 'data-n13-repaired', 'data-n13-replay', 'data-n13-exit', 'secondListenEndingReady', 'requiresHiddenClues', 'correctDoubt', 'doubtRoute', 'doubtCorrected', 'doubtLost', 'markPlateauDoubtCorrected', 'recordPlateau', 'hiddenRoute']) {
    expect(n13ui.includes(token), `UI nuit 13 : ${token} manquant`);
  }
  expect(n13ui.includes("from '../core/night13'") && n13ui.includes("from '../core/second-listen'") && n13ui.includes("from '../core/plateau'"), 'UI nuit 13 : imports core/plateau');
  expect(n13ui.includes('data-n13-doubt-choice') || n13ui.includes('doubt'), 'UI nuit 13 : choix de doute câblé');
  const appSrc = read('src/ui/app.ts');
  const menuSrc = read('src/ui/menu.ts');
  for (const token of ['startNight13', "import('./night13')", "'n13'", 'completeNight13ForUi', 'onNight13']) expect(appSrc.includes(token), `app.ts : ${token} manquant`);
  for (const token of ['onNight13', 'loadNight13State', 'night13Unlocked', "data-night-card': '13'", 'night13Launch', 'data-night13-status', 'La relève']) expect(menuSrc.includes(token), `menu.ts : ${token} manquant`);
  ok('nuit 13 : 6 appels, 6 indices, 2 lieux, piste des indices cachés, doute (piste perdue + retour), fins 23/24 conditionnelles, 5 succès, UI câblée');
}

// ── 4. Fins 23 et 24 : galerie complète, 24 fins, rien de cassé ──────────────
{
  expect(ENDING_COUNT === 24 && Object.keys(ENDINGS).length === 24, '24 fins dans la galerie');
  expect(NIGHT13_FINAL_ENDING_ID === 'relais_tenu' && NIGHT13_REPAIRED_ENDING_ID === 'fil_repare', 'identifiants des fins 23/24');
  const ids = Object.keys(ENDINGS);
  expect(ids[22] === 'relais_tenu' && ids[23] === 'fil_repare', 'les fins 23 et 24 sont les deux dernières');
  const e23 = ENDINGS.relais_tenu;
  const e24 = ENDINGS.fil_repare;
  expect(!!e23 && !!e24 && e23.night === 13 && e24.night === 13 && e23.secret === true && e24.secret === true, 'fins 23/24 rattachées à la nuit 13');
  expect(e23.title === 'LA RELÈVE' && e24.title === 'LE FIL RÉPARÉ' && e23.subtitle !== e24.subtitle, 'titres des fins 23/24');
  expect(e23.lines.length >= 5 && e24.lines.length >= 6 && e23.lines.every((l) => l.length > 30) && e24.lines.every((l) => l.length > 30), 'textes des fins 23/24');
  expect((e24.condition.includes('corrigé') || e24.condition.includes('corriger')) && e24.condition.includes('6 indices') && e23.condition.includes('6 appels'), 'conditions explicites des fins 23/24');
  for (const [id, def] of [['relais_tenu', e23], ['fil_repare', e24]] as const) {
    expect(!!EN_CONTENT[def.title] && !!EN_CONTENT[def.subtitle], `fin ${id} : traduction EN du titre/sous-titre manquante`);
  }
  expect(!!ENDINGS[NIGHT11_SECOND_ENDING_ID] && !!ENDINGS[NIGHT11_DOUBLE_ENDING_ID], 'fins 21/22 conservées');
  const historical = ['disconnect', 'wrongline', 'lastmessage', 'relay', 'firstword', 'taken', 'vigil', 'echo_zero', 'rekindle', 'ines_relais', 'ines_echo', 'ines_manques', 'ines_temoins', 'loop_echo', 'premier_appel', 'dernier_operateur', 'le_fil', 'l_emetteur', 'la_derniere_nuit', 'aube_claire', 'seconde_ecoute', 'aube_double'];
  expect(historical.length === 22 && historical.every((id) => !!ENDINGS[id]), '22 fins historiques intactes');
  expect(Object.keys(ENDINGS).length - historical.length === 2, 'seulement 2 nouvelles fins');
  // La 24e fin exige doubtCorrected + choix corrige ; la 23e reste toujours accessible.
  mem.clear();
  setActiveProfile(1);
  const ready23 = saveNight13State({ ...emptyNight13State(), started: true, finished: true, stage: 'done', callsDone: NIGHT13_CALLS.map((c) => c.id), clues: Object.keys(NIGHT13_CLUES), choices: { n13_final: 'relais' } }, 1);
  expect(ready23.finished && night13SecretReady(1) && !night13RepairedReady(1), 'fin 23 accessible sans correction');
  expect(!e23.condition.includes('doute corrigé'), 'fin 23 sans exigence de doute corrigé');
  ok('fins 23 « La relève » et 24 « Le fil réparé » : 24 fins, conditions strictes, 22 fins historiques intactes');
}

// ── 5. 8 nouveaux succès (120), complétion, META ─────────────────────────────
{
  expect(ACHIEVEMENTS.length === 120 && new Set(ACHIEVEMENTS.map((a) => a.id)).size === 120, '120 succès uniques');
  const newIds = ['pl_zoom', 'pl_layout', 'pl_theme', 'doute_corrige', 'n13_relais', 'n13_six', 'n13_indices', 'n13_fin'];
  expect(newIds.length === 8 && newIds.every((id) => ACHIEVEMENTS.some((a) => a.id === id)), '8 nouveaux succès présents');
  for (const id of newIds) {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    expect(!!a && !!a.title && !!a.description && !!a.titleEn && !!a.descriptionEn && !!a.check, `succès ${id} : définition FR/EN + check`);
    expect(!!a && EN_CONTENT[a.title] === a.titleEn && EN_CONTENT[a.description] === a.descriptionEn, `succès ${id} : EN_CONTENT`);
    expect(!!a && typeof a.check === 'function', `succès ${id} : check exécutable`);
  }
  // Les checks des nouveaux succès s'accordent avec l'état réel du profil.
  mem.clear();
  setActiveProfile(1);
  const ach = (id: string): (typeof ACHIEVEMENTS)[number] | undefined => ACHIEVEMENTS.find((a) => a.id === id);
  expect(ach('pl_zoom')?.check({} as never, []) === false && ach('n13_relais')?.check({} as never, []) === false, 'succès vides : non accordés');
  const pb = emptyPlateauState();
  setCardPosition(pb, 'voss_disparu', 120, 140);
  setPlateauViewport(pb, 1.3, 10, 20);
  setPlateauTheme(pb, 'voix');
  markPlateauDoubtCorrected(pb);
  savePlateauState(pb, 1);
  expect(ach('pl_zoom')?.check({} as never, []) === true && ach('pl_layout')?.check({} as never, []) === true && ach('pl_theme')?.check({} as never, []) === true, 'succès du plateau accordés après zoom/déplacement/thème');
  expect(ach('doute_corrige')?.check({} as never, []) === true, 'doute_corrige accordé par le plateau');
  saveNight13State({ ...emptyNight13State(), started: true, finished: true, stage: 'done', callsDone: NIGHT13_CALLS.map((c) => c.id), clues: Object.keys(NIGHT13_CLUES), doubtCorrected: true, choices: { n13_final: 'corrige' } }, 1);
  expect(ach('n13_relais')?.check({} as never, []) === true && ach('n13_six')?.check({} as never, []) === true && ach('n13_indices')?.check({} as never, []) === true, 'succès nuit 13 accordés après garde terminée');
  expect(ach('n13_fin')?.check({} as never, []) === false && ach('n13_fin')?.check({} as never, ['relais_tenu']) === true && ach('n13_fin')?.check({} as never, ['fil_repare']) === true, 'n13_fin dépend des fins 23/24');
  mem.clear();
  setActiveProfile(1);
  expect(COMPLETION_TOTALS.endings === 24 && COMPLETION_TOTALS.clues === 83 && COMPLETION_TOTALS.docs === 20 && COMPLETION_TOTALS.anomalies === 21 && COMPLETION_TOTALS.achievements === 120, 'COMPLETION_TOTALS 24/83/120');
  expect(completionPercent({ endings: 24, clues: 83, docs: 20, anomalies: 21, achievements: 120 }) === 100, 'complétion 100 %');
  expect(completionPercent({ endings: 22, clues: 77, docs: 20, anomalies: 21, achievements: 112 }) < 100, 'anciens seuils < 100 %');
  mem.clear();
  setActiveProfile(1);
  profileSetFor(1, 'tlc.endings', JSON.stringify(Object.keys(ENDINGS)));
  profileSetFor(1, 'tlc.achievements', JSON.stringify(ACHIEVEMENTS.map((a) => a.id)));
  profileSetFor(1, 'tlc.codex.v1', JSON.stringify({ clues: Object.keys(CLUES), docs: Object.keys(DOCS) }));
  profileSetFor(1, 'tlc.anomalies.v1', JSON.stringify(Array.from({ length: 21 }, (_, i) => ({ id: `an_${i}`, night: 1, at: i }))));
  const comp = profileCompletion(1);
  expect(comp.endings === 24 && comp.clues === 83 && comp.docs === 20 && comp.anomalies === 21 && comp.achievements === 120 && comp.overall === 100, `profil complet : ${JSON.stringify(comp)}`);
  expect(profileSummary(1).completion === 100 && profileSummary(1).endings === 24 && profileSummary(1).achievements === 120, 'profileSummary 100 %');
  expect(META.version === '6.4.0' && GAME_VERSION === '6.4.0' && GAME_CODENAME === "LE PLATEAU D'ENQUÊTE", 'META version/codename 6.4.0');
  expect(META.achievements === 120 && META.endings === 24 && META.clues === 83 && META.boardHypotheses === 26 && META.codexTotal === 190, 'META compteurs 120/24/83/26/190');
  expect(META.calls === 74 && META.night13Calls === 6 && META.callsHistorical === 52, 'META appels : 74 historiques + 6 nuit 13');
  ok('succès : 120 (8 nouveaux FR/EN), complétion 100 %, profil 24/83/20/21/120, META 6.4.0');
}

// ── 6. Dossier 190 entrées, 26 hypothèses, 83 indices ────────────────────────
{
  expect(CODEX_TOTAL === 190, `Dossier : 190 entrées attendues (${CODEX_TOTAL})`);
  expect(CODEX_COUNTS.characters === 26 && CODEX_COUNTS.places === 27 && CODEX_COUNTS.calls === 29 && CODEX_COUNTS.clues === 83 && CODEX_COUNTS.recordings === 17 && CODEX_COUNTS.secondlisten === 8, 'CODEX_COUNTS : 26 / 27 / 29 / 83 / 17 / 8');
  expect(CODEX_CHARACTERS.length === 26 && CODEX_PLACES.length === 27 && CODEX_CALLS.length === 29, 'listes du Dossier à jour');
  expect(CODEX_PLACES.some((p) => p.id === 'poste_15') && CODEX_PLACES.some((p) => p.id === 'quai_relève'), '2 nouveaux lieux au Dossier');
  expect(CODEX_CALLS.some((c) => c.id === 'n13_c02' && c.night === 13) && CODEX_CALLS.some((c) => c.id === 'n13_c06' && c.night === 13), '2 nouvelles fiches d’appel au Dossier');
  for (const id of ['poste_15', 'quai_relève']) {
    const p = CODEX_PLACES.find((x) => x.id === id);
    expect(!!p && p.name.length > 2 && p.text.length >= 70 && !!EN_CONTENT[p.name] && !!EN_CONTENT[p.floor] && !!EN_CONTENT[p.text], `lieu ${id} : fiche FR/EN complète`);
  }
  for (const id of ['n13_c02', 'n13_c06']) {
    const c = CODEX_CALLS.find((x) => x.id === id);
    expect(!!c && c.text.length >= 70 && !!EN_CONTENT[c.title] && !!EN_CONTENT[c.text], `appel ${id} : fiche FR/EN complète`);
  }
  expect(Object.keys(CLUES).length === 83 && Object.keys(CLUES).filter((id) => id.startsWith('n13_')).length === 6, '83 indices dont 6 de la nuit 13');
  expect(Object.keys(RECORDINGS).length === 17 && Object.keys(DOCS).length === 20, '17 bandes et 20 documents historiques intacts');
  expect(DEDUCTIONS.length === 26 && BOARD_HYPOTHESES.length === 26, '26 déductions / 26 hypothèses');
  expect(DEDUCTIONS.filter((d) => d.id.startsWith('n13_')).length === 2, '2 recoupements de la nuit 13');
  for (const d of DEDUCTIONS.filter((x) => x.id.startsWith('n13_'))) {
    expect(!!CLUES[d.a] && !!CLUES[d.b] && !!EN_CONTENT[d.title] && !!EN_CONTENT[d.text] && d.text.length >= 70, `recoupement ${d.id} : indices + FR/EN`);
  }
  expect(DEDUCTIONS.every((d) => BOARD_HYPOTHESES.some((h) => h.id === d.id && h.a === d.a && h.b === d.b)), 'toutes les déductions sont des hypothèses du plateau');

  // Découverte : la nuit 13 alimente appels marquants, indices et lieux.
  mem.clear();
  setActiveProfile(1);
  for (const id of Object.keys(NIGHT13_CLUES)) {
    expect(!collectCodexDiscovery({ stored: emptyCodexStored() }).clues.includes(id), `indice ${id} ne doit pas être découvert sans sauvegarde`);
  }
  profileSetFor(1, 'tlc.night13.v1', JSON.stringify({ version: 1, started: true, finished: false, stage: 'calls', callsDone: NIGHT13_CALLS.map((c) => c.id), clues: Object.keys(NIGHT13_CLUES) }));
  const disc = collectCodexDiscovery({ stored: emptyCodexStored() });
  expect(Object.keys(NIGHT13_CLUES).every((id) => disc.clues.includes(id)), 'collectCodexDiscovery : 6 indices de la nuit 13');
  expect(disc.calls.includes('n13_c02') && disc.calls.includes('n13_c06'), 'collectCodexDiscovery : 2 appels marquants de la nuit 13');
  expect(disc.places.includes('poste_15') && disc.places.includes('quai_relève'), 'collectCodexDiscovery : 2 lieux de la nuit 13');
  persistCodexDiscovery(disc);
  const stored = loadCodexStored();
  expect(stored.clues.length >= 6 && stored.calls.includes('n13_c02') && stored.places.includes('poste_15'), 'persistance du Dossier avec la nuit 13');
  setActiveProfile(2);
  const disc2 = collectCodexDiscovery({ stored: emptyCodexStored() });
  expect(!disc2.clues.includes('n13_relais_ordre') && !disc2.places.includes('poste_15') && !disc2.calls.includes('n13_c06'), 'Dossier : découvertes nuit 13 isolées par profil');
  setActiveProfile(1);
  expect(loadCodexStored().clues.includes('n13_relais_ordre'), 'Dossier : stockage profil 1 conservé');
  ok('Dossier : 190 entrées (26 personnages, 27 lieux, 29 appels, 83 indices, 17 bandes, 8 fiches 2e écoute), 26 hypothèses, 83 indices, découvertes nuit 13');
}

// ── 7. Non-régression, clés tlc.*.v1, version, cache, documentation ──────────
{
  // Contenus et modes historiques conservés.
  expect(Object.keys(CALLS).length === 64, `64 appels historiques attendus (${Object.keys(CALLS).length})`);
  expect(NIGHT0_CALLS.length === 6 && NIGHT8_CALLS.length >= 6 && NIGHT9_CALLS.length >= 6 && NIGHT10_CALLS.length >= 6 && NIGHT11_CALLS.length === 10, 'nuits 0, 8, 9, 10, 11 conservées');
  expect(Object.keys(NIGHT11_CLUES).length === 8, '8 indices de la nuit 11 conservés');
  expect(SECOND_LISTEN_LAYERS_TOTAL === 105 && Object.keys(SECOND_LAYERS).length === 105, '105 couches de la Deuxième écoute intactes');
  expect(SECOND_LISTEN_CLUE_IDS.length === 3 && ['sl_souffle', 'sl_hesitation', 'sl_mot_inverse'].every((id) => !!CLUES[id]), '3 indices cachés intacts');
  const legacy = ['src/ui/night0.ts', 'src/ui/night8.ts', 'src/ui/night9.ts', 'src/ui/night10.ts', 'src/ui/night11.ts', 'src/ui/cauchemar.ts', 'src/ui/ngplus.ts', 'src/ui/nuit-blanche.ts', 'src/ui/listen-line.ts', 'src/ui/loop.ts', 'src/ui/free-listen.ts', 'src/ui/profiles-screen.ts'];
  for (const f of legacy) expect(existsSync(f), `module historique manquant : ${f}`);
  const cauchemarSrc = read('src/ui/cauchemar.ts');
  const freeSrc = read('src/ui/free-listen.ts');
  expect(cauchemarSrc.includes('tlc.cauchemar.v1') || read('src/core/cauchemar.ts').includes('tlc.cauchemar.v1'), 'Cauchemar : sauvegarde séparée conservée');
  expect(freeSrc.includes('tlc.freelisten.v1') || read('src/core/free-listen.ts').includes('tlc.freelisten.v1'), 'Écoute libre : sauvegarde conservée');

  // Clés tlc.*.v1 : les nouvelles écritures ne touchent aucune sauvegarde historique.
  mem.clear();
  setActiveProfile(1);
  const sentinels: Record<string, string> = {
    'tlc.save.1': JSON.stringify({ v: 1, sentinel: 'save-1' }),
    'tlc.night0.v1': JSON.stringify({ started: true, clues: ['x'] }),
    'tlc.night8.v1': JSON.stringify({ started: true, clues: ['y'] }),
    'tlc.night9.v1': JSON.stringify({ finished: true, stage: 'done' }),
    'tlc.night10.v1': JSON.stringify({ finished: true, stage: 'done' }),
    'tlc.night11.v1': JSON.stringify({ started: true, finished: true, stage: 'done' }),
    'tlc.cauchemar.v1': JSON.stringify({ version: 1, runs: 3, scores: [] }),
    'tlc.ngplus.v1': JSON.stringify({ version: 1, runs: 2, scores: [] }),
    'tlc.nuitblanche.v1': JSON.stringify({ runs: 1, bestScore: 3000, scores: [] }),
    'tlc.archives.v1': JSON.stringify({ version: 1, opened: ['n1_c01'], notes: {} }),
    'tlc.redthread.v1': JSON.stringify({ solved: ['a'] }),
    'tlc.projection.v1': JSON.stringify({ version: 1, opened: [] }),
    'tlc.secondeecoute.v1': JSON.stringify({ version: 1, listens: { n1_c01: 2 }, revealed: ['n1_c01'], clues: ['sl_souffle'] }),
    'tlc.freelisten.v1': JSON.stringify({ version: 1, played: ['n1_c01'] }),
    'tlc.board.v1': JSON.stringify({ version: 1, links: [], validated: ['x'], failed: [], spent: [], stars: 1, mistakes: 0 }),
    'tlc.codex.v1': JSON.stringify({ version: 1, clues: ['voss_disparu'] }),
    'tlc.settings.v1': JSON.stringify({ version: 1, textSize: 'l' }),
    'tlc.profiles.v1': JSON.stringify({ active: 1, profiles: [] }),
  };
  for (const [k, v] of Object.entries(sentinels)) mem.setItem(k, v);
  const before = { ...sentinels };
  savePlateauState(setPlateauTheme(emptyPlateauState(), 'releve'), 1);
  readyNightLocal();
  expect(Object.keys(before).every((k) => mem.getItem(k) === before[k]), `sauvegardes historiques tlc.*.v1 intactes après écritures plateau/nuit 13 (${Object.keys(before).filter((k) => mem.getItem(k) !== before[k]).join(', ')})`);
  expect(mem.getItem('tlc.plateau.v1') !== null && mem.getItem('tlc.night13.v1') !== null, 'clés dédiées tlc.plateau.v1 et tlc.night13.v1 écrites');
  // Compatibilité : plateau historique sans doubted/corrected se recharge sans perte.
  mem.setItem('tlc.board.v1', before['tlc.board.v1']);
  const legacyBoard = loadBoard();
  expect(legacyBoard.validated.length === 0 && legacyBoard.doubted.length === 0 && legacyBoard.corrected.length === 0 && legacyBoard.stars === 1, 'ancien tlc.board.v1 (validated inconnu) toléré');

  // Version, cache, câblage validateur.
  const pkg = JSON.parse(read('package.json')) as { version: string; scripts: { validate: string } };
  const lock = JSON.parse(read('package-lock.json')) as { version: string; packages?: Record<string, { version?: string }> };
  expect(pkg.version === '6.4.0' && lock.version === '6.4.0' && lock.packages?.['']?.version === '6.4.0', 'package.json/package-lock.json 6.4.0');
  expect(pkg.scripts.validate.includes('validate-v64.ts') && pkg.scripts.validate.includes('validate-v63.ts'), 'validate-v64.ts câblé dans npm run validate');
  const sw = read('public/sw.js');
  const pwa = read('src/core/pwa.ts');
  expect(sw.includes("const CACHE = 'tlc-shell-v6-4-0'") && sw.includes('service worker v6.4'), 'sw.js : cache tlc-shell-v6-4-0');
  expect(pwa.includes("CACHE_VERSION = 'tlc-shell-v6-4-0'"), 'pwa.ts : CACHE_VERSION tlc-shell-v6-4-0');
  if (existsSync('dist/sw.js')) expect(read('dist/sw.js').includes("const CACHE = 'tlc-shell-v6-4-0'"), 'dist/sw.js : cache tlc-shell-v6-4-0');
  const html = read('index.html');
  for (const token of ['v6.4', "LE PLATEAU D'ENQUÊTE", '24 fins', '120 succès', '190 entrées', '26 hypothèses', '83 indices', '80 appels', 'Nuit 13', 'tlc.plateau.v1', 'tlc.night13.v1', 'tlc-shell-v6-4-0', "LA DEUXIÈME ÉCOUTE", 'Cauchemar', 'Nouvelle partie +', 'Écoute libre', '360x640', '390x844', '844x390']) {
    expect(html.toLowerCase().includes(token.toLowerCase()), `index.html : « ${token} » manquant`);
  }
  const readme = read('README.md');
  expect(readme.includes('## Nouveautés v6.4') && readme.includes('## Nouveautés v6.3'), 'README.md : sections v6.4 et v6.3');
  for (const token of ['6.4.0', 'tlc-shell-v6-4-0', 'validate-v64.ts', 'LE PLATEAU D\'ENQUÊTE', 'Le plateau', 'mode Doute', 'tlc.plateau.v1', 'tlc.night13.v1', '24 fins', '120 succès', '190 entrées', '26 hypothèses', '83 indices', '80 appels', '105 couches', '114 Ko gzip', 'docs/PHASE64.md', 'limites']) {
    expect(readme.toLowerCase().includes(token.toLowerCase()), `README.md : « ${token} » manquant`);
  }
  expect(existsSync('docs/PHASE64.md'), 'docs/PHASE64.md manquant');
  if (existsSync('docs/PHASE64.md')) {
    const phase = read('docs/PHASE64.md');
    for (const token of ['6.4.0', 'tlc-shell-v6-4-0', 'validate-v64.ts', 'LE PLATEAU D\'ENQUÊTE', 'tlc.plateau.v1', 'tlc.night13.v1', '6 appels', '6 indices', '2 lieux', 'faux', 'faible', 'moyen', 'solide', '24 fins', '23e', '24e', '120 succès', '190 entrées', '26 hypothèses', '83 indices', '80 appels', '114 Ko gzip', 'captures-v6.4', 'limites', 'déployé']) {
      expect(phase.toLowerCase().includes(token.toLowerCase()), `docs/PHASE64.md : « ${token} » manquant`);
    }
  }
  const bible = read('docs/bible-narrative.md');
  expect(bible.includes('## 29.') && bible.includes('## 30.') && bible.includes('v6.4'), 'bible §30 v6.4 manquant');
  for (const token of ['6.4.0', 'tlc-shell-v6-4-0', 'validate-v64.ts', '23e', '24e', '24 fins', '120 succès', '190 entrées', '26 déductions', '83 indices', '80 appels', '105 couches', 'limites']) {
    expect(bible.toLowerCase().includes(token.toLowerCase()), `docs/bible-narrative.md : « ${token} » manquant`);
  }
  // 6 captures dans docs/captures-v6.4.
  expect(existsSync('docs/captures-v6.4'), 'dossier docs/captures-v6.4 manquant');
  if (existsSync('docs/captures-v6.4')) {
    const pngs = readdirSync('docs/captures-v6.4').filter((f) => f.endsWith('.png')).sort();
    expect(pngs.length === 6, `6 captures PNG attendues dans docs/captures-v6.4 (${pngs.length})`);
    for (const png of pngs) expect(readFileSync(`docs/captures-v6.4/${png}`).length > 10_000, `capture ${png} trop petite`);
  }
  ok('non-régression : 12 nuits, 22 fins historiques, 105 couches, 3 indices cachés, modes et clés tlc.*.v1 intacts ; version 6.4.0, cache tlc-shell-v6-4-0, README, PHASE64, bible §30, 6 captures');
}

function readyNightLocal(): void {
  saveNight13State({ ...emptyNight13State(), started: true, finished: false, stage: 'calls', callsDone: ['n13_c01'], clues: ['n13_relais_ordre'] }, 1);
}

// ── 8. Build : premier écran < 114 Ko gzip, chunks différés, précache ────────
if (existsSync('dist/index.html')) {
  const html = read('dist/index.html');
  const assets = readdirSync('dist/assets');
  const indexMatch = html.match(/assets\/(index-[A-Za-z0-9_-]+\.js)/);
  const appFile = assets.find((f) => /^app-(?!en-).*\.js$/.test(f));
  const profilesFile = assets.find((f) => /^profiles-screen-.*\.js$/.test(f));
  const night13Lazy = assets.filter((f) => /^night13-.*\.js$/.test(f));
  const plateauLazy = assets.find((f) => /^plateau-.*\.js$/.test(f));
  const night13Css = assets.find((f) => /^night13-.*\.css$/.test(f));
  const menuCss = assets.find((f) => /^menu-.*\.css$/.test(f));
  const indexCss = assets.find((f) => /^index-.*\.css$/.test(f));
  const night11Css = assets.find((f) => /^night11-.*\.css$/.test(f));
  const enFile = assets.find((f) => /^en-content-.*\.js$/.test(f));
  expect(!!indexMatch && !!appFile && !!profilesFile && !!enFile, 'chunks du premier écran manquants');
  expect(night13Lazy.length >= 2 && !!plateauLazy && !!night13Css, 'chunks/CSS v6.4 (night13 données + UI, plateau, CSS) manquants');
  expect(!!menuCss && !!indexCss && !!night11Css, 'CSS menu/index/nuit 11 manquants');
  const gz = (f: string): number => gzipSync(readFileSync(`dist/assets/${f}`)).length;
  const raw = (f: string): number => readFileSync(`dist/assets/${f}`).length;
  const firstFiles = [indexMatch?.[1], appFile, profilesFile].filter(Boolean) as string[];
  expect(firstFiles.length === 3, 'fichiers du premier écran introuvables');
  expect(!firstFiles.includes(plateauLazy ?? '') && !night13Lazy.some((f) => firstFiles.includes(f)), 'les modules v6.4 ne doivent pas être dans le premier écran');
  const firstGzip = firstFiles.reduce((s, f) => s + gz(f), 0);
  const firstRaw = firstFiles.reduce((s, f) => s + raw(f), 0);
  expect(firstGzip < 114 * 1024, `premier chargement ${firstGzip} octets gzip ≥ 114 Ko (${114 * 1024})`);
  expect(!html.includes(plateauLazy ?? '\u0000') && !night13Lazy.some((f) => html.includes(f)), 'index.html ne doit pas précharger les modules v6.4');
  // Le contenu de la nuit 13 ne doit pas fuiter dans le chunk app du premier écran.
  const appSrc = read(`dist/assets/${appFile ?? ''}`);
  expect(!appSrc.includes('n13_faux_relais') && !appSrc.includes('tlc.night13.v1'), 'le chunk app ne doit pas embarquer le contenu de la nuit 13');
  const swDist = existsSync('dist/sw.js') ? read('dist/sw.js') : '';
  expect(swDist.includes("const CACHE = 'tlc-shell-v6-4-0'"), 'dist/sw.js : cache tlc-shell-v6-4-0');
  const pm = swDist.match(/PRECACHE\s*=\s*(\[[^\]]*\])/);
  let precacheCount = 0;
  if (pm) {
    try { precacheCount = (JSON.parse(pm[1]) as string[]).length; } catch { /* ignore */ }
  }
  expect(precacheCount >= 224, `précache : ${precacheCount} fichiers (≥ 224 attendus)`);
  for (const token of ['night13-', 'plateau-', 'second-listen-', 'a11y-v63-', 'free-listen-', 'title-v61.svg', 'ending-v61.svg']) expect(swDist.includes(token), `dist/sw.js : ${token} absent du précache`);
  for (const f of [...night13Lazy, plateauLazy, night13Css].filter(Boolean) as string[]) expect(swDist.includes(f), `dist/sw.js : ${f} absent du précache`);
  const svgs = readdirSync('dist/art/scenes').filter((f) => /^cine-.*\.svg$/.test(f));
  expect(svgs.length === 43, `43 SVG de cinématiques attendus dans dist (${svgs.length})`);
  for (const svg of svgs) expect(swDist.includes(`art/scenes/${svg}`), `dist/sw.js : ${svg} absent du précache`);
  ok(`build : ${precacheCount} fichiers précachés, 43 SVG ; premier écran ${(firstRaw / 1024).toFixed(1)} Ko brut, ${(firstGzip / 1024).toFixed(2)} Ko gzip (${firstGzip} octets < 114 Ko = ${114 * 1024}, marge ${114 * 1024 - firstGzip} octets) ; chunks night13 ${night13Lazy.join(', ')}, plateau ${plateauLazy}, CSS ${night13Css}`);
} else {
  problems.push('dist/index.html absent : lancer npm run build avant npm run validate');
}

if (problems.length) {
  console.error(`✗ validate-v64 : ${problems.length} problème(s)`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`✓ validate-v64 : ${checks.length} groupes OK`);
for (const c of checks) console.log(`  · ${c}`);
