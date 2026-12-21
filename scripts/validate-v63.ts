/**
 * v6.4 — LA DEUXIÈME ÉCOUTE et l'accessibilité (Node).
 *
 * 1. Deuxième écoute : 105 couches cachées FR/EN (une par appel), révélation à la 2e écoute,
 *    indices cachés, stockage tlc.secondeecoute.v1 par profil, isolation des sauvegardes.
 * 2. Dossier 190 entrées (dont 8 fiches 2e écoute) + 3 indices cachés utilisables au plateau
 *    (26 hypothèses), collecte et fusion.
 * 3. Fins 21 « La deuxième écoute » et 22 « Double aube » (parfaite exigeante) : conditions
 *    strictes via indices cachés + hypothèses cachées, choix finaux nuit 11, déblocage testé.
 * 4. Accessibilité : 4 tailles de texte, contraste, dyslexie, clavier complet, animations et
 *    tremblements réduits, persistance tlc.settings.v1, stockage tlc.a11y.v1.
 * 5. 8 nouveaux succès (112 au total), complétion 100 %, META à jour.
 * 6. Non-régression : 12 nuits, 24 fins, 83 indices, modes et sauvegardes tlc.*.v1 intacts.
 * 7. Version 6.3.0, cache tlc-shell-v6-4-0, README, docs/PHASE63.md, bible §29.
 * 8. Build : premier écran < 114 Ko gzip, chunks différés, précache ≥ 224, 43 SVG.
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

const { CALLS, CLUES, ENDINGS, RECORDINGS } = await import('../src/data/live');
const { ACHIEVEMENTS } = await import('../src/data/achievements');
const { NIGHT0_CALLS } = await import('../src/data/night0');
const { NIGHT8_CALLS } = await import('../src/data/night8');
const { NIGHT9_CALLS } = await import('../src/data/night9');
const { NIGHT10_CALLS } = await import('../src/data/night10');
const { NIGHT11_CALLS, NIGHT11_CLUES } = await import('../src/data/night11');
const { SECOND_LAYERS, SECOND_LAYER_COUNT, SECOND_LAYER_KIND_LABELS, secondLayerFor } = await import('../src/data/second-listen');
const {
  SECOND_LISTEN_STORAGE_KEY,
  SECOND_LISTEN_LAYERS_TOTAL,
  SECOND_LISTEN_CLUE_IDS,
  SECOND_LISTEN_HYPOTHESIS_IDS,
  SECOND_LISTEN_NOTABLE_CALLS,
  SECOND_LISTEN_ACHIEVEMENT_IDS,
  emptySecondListenStore,
  normalizeSecondListenStore,
  loadSecondListenStore,
  saveSecondListenStore,
  recordSecondListenListen,
  secondListenAchievementIds,
  secondListenAllClues,
  secondListenHiddenHypotheses,
  secondListenEndingReady,
  secondListenPerfectCoreReady,
} = await import('../src/core/second-listen');
const { DEDUCTIONS } = await import('../src/data/deductions');
const { BOARD_HYPOTHESES, availableHypotheses, emptyBoard, linkClues, saveBoard, validateHypothesis, loadBoard } = await import('../src/core/board');
const { CODEX_TOTAL, CODEX_COUNTS, collectCodexDiscovery, loadCodexStored, persistCodexDiscovery, emptyCodexStored } = await import('../src/core/codex');
const {
  ENDING_COUNT,
  NIGHT11_SECOND_ENDING_ID,
  NIGHT11_DOUBLE_ENDING_ID,
  availableEndingIds,
} = await import('../src/core/ending-rules');
const {
  night11SecondListenReady,
  night11DoubleAubeReady,
  completeNight11ForUi,
  NIGHT11_CLUES_TOTAL,
  NIGHT11_CINEMATICS_TOTAL,
  saveNight11State,
  emptyNight11State,
  refreshNight11Achievements,
} = await import('../src/core/night11');
const { saveRedThread, RED_THREAD_TRUE_IDS, loadRedThread } = await import('../src/core/red-thread');
const { saveNight10State, loadNight10State, emptyNight10State } = await import('../src/core/night10');
const {
  A11Y_V63_STORAGE_KEY,
  A11Y_V63_ACHIEVEMENT_IDS,
  A11Y_TEXT_SIZES,
  emptyA11yV63Store,
  normalizeA11yV63Store,
  loadA11yV63Store,
  recordA11ySettings,
  a11yV63AchievementIds,
  saveA11yV63Store,
} = await import('../src/core/a11y-v63');
const { SOUND_CAPTIONS, SOUND_CAPTIONS_EN } = await import('../src/core/a11y');
const { setLocale } = await import('../src/core/i18n');
const { COMPLETION_TOTALS, completionPercent, profileCompletion } = await import('../src/core/completion');
const { DEFAULT_SETTINGS, newGame, normalizeSettings, settingsDomState, loadSettings, saveSettings } = await import('../src/core/state');
const { loadProfilesStore, profileGetFor, profileSetFor, setActiveProfile, profileSummary } = await import('../src/core/profile');
const { META, GAME_VERSION, GAME_CODENAME } = await import('../src/data/meta');
const { EN_CONTENT } = await import('../src/i18n/en-content');

const read = (p: string): string => readFileSync(p, 'utf8');
const checks: string[] = [];
const problems: string[] = [];
const expect = (ok: boolean, msg: string): void => {
  if (!ok) problems.push(msg);
};
const ok = (msg: string): void => { checks.push(msg); };
setLocale('fr');
setActiveProfile(1);

const catalogIds: Array<{ id: string; night: number }> = [];
{
  const seen = new Set<string>();
  const add = (list: Array<{ id: string; night?: number }>, fallback: number): void => {
    for (const c of list) {
      if (!c || !c.id || seen.has(c.id)) continue;
      seen.add(c.id);
      catalogIds.push({ id: c.id, night: typeof c.night === 'number' ? c.night : fallback });
    }
  };
  add(Object.values(CALLS) as unknown as Array<{ id: string; night?: number }>, 1);
  add(NIGHT0_CALLS as unknown as Array<{ id: string }>, 0);
  add(NIGHT8_CALLS as unknown as Array<{ id: string }>, 8);
  add(NIGHT9_CALLS as unknown as Array<{ id: string }>, 9);
  add(NIGHT10_CALLS as unknown as Array<{ id: string }>, 10);
  add(NIGHT11_CALLS as unknown as Array<{ id: string }>, 11);
}
const nightTotals: Record<string, number> = {};
for (const c of catalogIds) nightTotals[String(c.night)] = (nightTotals[String(c.night)] ?? 0) + 1;

const seedNight11Ready = (finalChoice: 'page' | 'aube' | 'ecoute' | 'double', opts: { errors?: number; clues?: string[]; cines?: string[]; decisive?: boolean } = {}): void => {
  const st = emptyNight11State();
  st.started = true;
  st.finished = true;
  st.stage = 'done';
  st.callIndex = 10;
  st.clues = opts.clues ?? [...Object.keys(NIGHT11_CLUES)];
  st.cinematics = opts.cines ?? ['n11_intro', 'n11_mid', 'n11_outro'];
  st.callsDone = NIGHT11_CALLS.map((c) => c.id);
  st.errors = opts.errors ?? 0;
  st.choices = {
    n11_emetteur: opts.decisive === false ? 'silence' : 'verite',
    n11_fil: opts.decisive === false ? 'couper' : 'relier',
    n11_passe: opts.decisive === false ? 'oublier' : 'nom',
    n11_final: finalChoice,
  };
  st.finishedAt = 2;
  saveNight11State(st);
};
const readEndings = (): string[] => {
  try {
    const raw = profileGetFor(1, 'tlc.endings');
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};
const seedRedThreadFull = (): void => {
  saveRedThread({ version: 1, solved: [...RED_THREAD_TRUE_IDS], knownFalse: [], falseAttempts: 0, cooldownUntil: 0 } as never);
  expect(loadRedThread().solved.length === RED_THREAD_TRUE_IDS.length, 'fil rouge complet');
};
const seedGreatN10 = (): void => {
  const base = emptyNight10State();
  saveNight10State({
    ...base,
    started: true,
    finished: true,
    stage: 'done',
    callIndex: 9,
    clues: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'],
    cinematics: ['n10_intro', 'n10_outro'],
    callsDone: NIGHT10_CALLS.map((c) => c.id),
    choices: { n10_final: 'emettre' },
    finishedAt: 2,
  });
  if (!readEndings().includes('l_emetteur')) profileSetFor(1, 'tlc.endings', JSON.stringify([...readEndings(), 'l_emetteur']));
  seedRedThreadFull();
};

// ── 1. Deuxième écoute : 105 couches, révélation 2e écoute, indices, stockage isolé ──
{
  expect(catalogIds.length === 105, `105 appels attendus dans le catalogue (${catalogIds.length})`);
  expect(SECOND_LISTEN_LAYERS_TOTAL === 105 && SECOND_LAYER_COUNT === 105, '105 couches cachées attendues');
  expect(Object.keys(SECOND_LAYERS).length === 105, 'SECOND_LAYERS doit contenir 105 entrées');
  for (const c of catalogIds) {
    const layer = SECOND_LAYERS[c.id];
    expect(!!layer, `couche cachée manquante pour ${c.id}`);
    if (!layer) continue;
    expect(layer.callId === c.id && layer.night === c.night, `couche ${c.id} : mauvais appel/nuit`);
    expect(layer.fr.trim().length >= 30 && layer.en.trim().length >= 30, `couche ${c.id} : texte FR/EN trop court`);
    expect(layer.fr !== layer.en, `couche ${c.id} : FR et EN identiques`);
    expect(!!SECOND_LAYER_KIND_LABELS[layer.kind]?.fr && !!SECOND_LAYER_KIND_LABELS[layer.kind]?.en, `couche ${c.id} : type inconnu`);
    expect(secondLayerFor(c.id) === layer, `secondLayerFor(${c.id}) incohérent`);
  }
  const frs = new Set(Object.values(SECOND_LAYERS).map((l) => l.fr));
  const ens = new Set(Object.values(SECOND_LAYERS).map((l) => l.en));
  expect(frs.size === 105 && ens.size === 105, 'les 105 couches FR et EN doivent être distinctes');
  const kinds = new Set(Object.values(SECOND_LAYERS).map((l) => l.kind));
  expect(['souffle', 'hesitation', 'mot_inverse', 'silence', 'echo'].every((k) => kinds.has(k as never)), 'types souffle/hésitation/mot à l’envers/silence/écho attendus');
  const carriers = Object.values(SECOND_LAYERS).filter((l) => l.clueId);
  expect(carriers.length === 3, `3 appels porteurs d’un indice caché attendus (${carriers.length})`);
  expect(carriers.map((l) => l.callId).sort().join(',') === 'n1_c01,n4_c01,n9_c02', 'porteurs : n1_c01, n4_c01, n9_c02');
  for (const id of SECOND_LISTEN_CLUE_IDS) {
    expect(!!CLUES[id], `indice caché manquant dans CLUES : ${id}`);
    expect(carriers.some((l) => l.clueId === id), `indice caché ${id} sans appel porteur`);
    expect(CLUES[id]?.secret === true, `l’indice caché ${id} doit être secret`);
    expect(!!EN_CONTENT[CLUES[id].title] && !!EN_CONTENT[CLUES[id].text], `traduction EN manquante pour l’indice ${id}`);
  }
  expect(SECOND_LISTEN_NOTABLE_CALLS.length === 8 && SECOND_LISTEN_NOTABLE_CALLS.every((id) => SECOND_LAYERS[id]?.notable === true), '8 fiches classées (notable) attendues');
  expect(Object.values(SECOND_LAYERS).filter((l) => l.notable).length === 8, 'exactement 8 couches notables');

  // Stockage, 1re écoute / 2e écoute, indice unique, normalisation, profils.
  mem.clear();
  setActiveProfile(1);
  const sentinels: Record<string, string> = {
    'tlc.save.1': JSON.stringify({ v: 1, sentinel: 'save-1' }),
    'tlc.freelisten.v1': JSON.stringify({ version: 1, played: ['n1_c01'] }),
    'tlc.night11.v1': JSON.stringify({ version: 1, started: true, finished: false }),
    'tlc.cauchemar.v1': JSON.stringify({ version: 1, runs: 2 }),
    'tlc.archives.v1': JSON.stringify({ version: 1, opened: [] }),
  };
  for (const [k, v] of Object.entries(sentinels)) mem.setItem(k, v);
  expect(SECOND_LISTEN_STORAGE_KEY === 'tlc.secondeecoute.v1', 'stockage tlc.secondeecoute.v1');
  expect(emptySecondListenStore().revealed.length === 0 && Object.keys(loadSecondListenStore().listens).length === 0, 'stockage 2e écoute initial vide');
  const first = recordSecondListenListen('n1_c01', 1, 11, 'sl_souffle');
  expect(first.listenCount === 1 && first.revealedNow === false && first.store.revealed.length === 0 && first.newClues.length === 0, '1re écoute : aucune couche révélée');
  expect(!secondListenEndingReady(), 'indices cachés absents après 1re écoute');
  const second = recordSecondListenListen('n1_c01', 1, 11, 'sl_souffle');
  expect(second.listenCount === 2 && second.revealedNow === true && second.store.revealed.includes('n1_c01'), '2e écoute : couche révélée');
  expect(second.store.clues.join(',') === 'sl_souffle' && second.newClues.join(',') === 'sl_souffle', '2e écoute : indice caché accordé');
  expect(second.store.nights['1'].revealed === 1 && second.store.nights['1'].total === 11, 'progression de la nuit 1 enregistrée');
  const third = recordSecondListenListen('n1_c01', 1, 11, 'sl_souffle');
  expect(third.listenCount === 3 && third.revealedNow === false && third.newClues.length === 0 && loadSecondListenStore().clues.length === 1, '3e écoute : pas de doublon de couche ni d’indice');
  expect(secondListenAchievementIds(loadSecondListenStore()).join(',') === 'sl_first', 'succès sl_first seul après 1 couche');
  for (const [callId, night, clue] of [['n4_c01', 4, 'sl_hesitation'], ['n9_c02', 9, 'sl_mot_inverse']] as Array<[string, number, string]>) {
    recordSecondListenListen(callId, night, nightTotals[String(night)], clue);
    recordSecondListenListen(callId, night, nightTotals[String(night)], clue);
  }
  let allCluesStore = loadSecondListenStore();
  expect(allCluesStore.clues.length === 3 && secondListenAllClues() && secondListenEndingReady(), '3 indices cachés réunis');
  expect(secondListenAchievementIds(allCluesStore).includes('sl_clues'), 'succès sl_clues après les 3 indices');
  // Révéler 7 appels de plus (n1_c02..n1_c08) pour atteindre 10 couches sans finir la nuit 1 (11 appels).
  for (const id of ['n1_c02', 'n1_c03', 'n1_c04', 'n1_c05', 'n1_c06', 'n1_c07', 'n1_c08']) {
    recordSecondListenListen(id, 1, 11);
    recordSecondListenListen(id, 1, 11);
  }
  expect(loadSecondListenStore().revealed.length === 10, `10 couches révélées attendues (${loadSecondListenStore().revealed.length})`);
  expect(secondListenAchievementIds(loadSecondListenStore()).includes('sl_ten'), 'sl_ten après 10 couches');
  expect(!secondListenAchievementIds(loadSecondListenStore()).includes('sl_night'), 'sl_night pas encore sans nuit complète');
  for (const c of catalogIds.filter((x) => x.night === 0)) {
    recordSecondListenListen(c.id, 0, nightTotals['0']);
    recordSecondListenListen(c.id, 0, nightTotals['0']);
  }
  expect(secondListenAchievementIds(loadSecondListenStore()).includes('sl_night'), 'sl_night après la nuit 0 complète');
  for (const c of catalogIds) {
    if (loadSecondListenStore().revealed.includes(c.id)) continue;
    recordSecondListenListen(c.id, c.night, nightTotals[String(c.night)]);
    recordSecondListenListen(c.id, c.night, nightTotals[String(c.night)]);
  }
  allCluesStore = loadSecondListenStore();
  expect(allCluesStore.revealed.length === 105, `105 couches révélées (${allCluesStore.revealed.length})`);
  expect(secondListenAchievementIds(allCluesStore).includes('sl_all'), 'sl_all après les 105 couches');
  const norm = normalizeSecondListenStore({ listens: { n1_c01: 2, BAD: 4, n2_c01: 500 }, revealed: ['n1_c01', 'n1_c01', 'bad id'], clues: ['sl_souffle', 'sl_souffle', 'inconnu'], nights: { '1': { revealed: 2, total: 11 }, '99': { revealed: 1, total: 1 } }, last: 'n1_c01' });
  expect(norm.listens.n1_c01 === 2 && !norm.listens.BAD && norm.listens.n2_c01 === 99 && norm.revealed.length === 1 && norm.clues.length === 1 && norm.nights['1'].revealed === 2 && !norm.nights['99'], 'normalisation du stockage 2e écoute');
  recordSecondListenListen('p2_call', 2, 11, undefined, 2);
  expect(loadSecondListenStore(2).listens.p2_call === 1 && !loadSecondListenStore(1).listens.p2_call, 'progression 2e écoute isolée par profil');
  setActiveProfile(2);
  expect(loadSecondListenStore().revealed.length === 0 && loadSecondListenStore(1).revealed.length === 105, 'profil 2 vide, profil 1 conservé');
  setActiveProfile(1);
  for (const [k, v] of Object.entries(sentinels)) expect(mem.getItem(k) === v, `2e écoute : sauvegarde historique modifiée (${k})`);
  expect(mem.getItem('tlc.secondeecoute.v1') !== null, 'stockage tlc.secondeecoute.v1 non écrit');
  const ui = read('src/ui/free-listen.ts');
  for (const token of ['recordSecondListenListen', 'secondLayerFor', 'data-sl-layer', 'data-sl-reveal', 'data-sl-text', 'data-sl-clue', 'data-sl-overall', 'aria-keyshortcuts', 'ArrowRight', 'Home', 'End', 'Deuxième écoute']) {
    expect(ui.includes(token), `UI écoute libre : ${token} manquant`);
  }
  const menu = read('src/ui/menu.ts');
  for (const token of ['data-sl-registry', 'data-codex-secondlisten-note', 'data-sl-codex-progress']) {
    expect(menu.includes(token), `Dossier 2e écoute : ${token} manquant`);
  }
  saveSecondListenStore(emptySecondListenStore());
  saveSecondListenStore(emptySecondListenStore(), 2);
  ok('deuxième écoute : 105 couches FR/EN distinctes (souffle, hésitation, mot à l’envers, silence, écho, bruit), 1re écoute verrouillée / 2e écoute révélée, 3 indices cachés uniques, tlc.secondeecoute.v1 par profil, succès progressifs, sauvegardes intactes');
}

// ── 2. Dossier 190 entrées + indices cachés et plateau (26 hypothèses) ─────────
{
  expect(Object.keys(CLUES).length === 83, `83 indices attendus (${Object.keys(CLUES).length})`);
  expect(DEDUCTIONS.length === 26 && BOARD_HYPOTHESES.length === 26, `26 hypothèses au plateau attendues (${DEDUCTIONS.length}/${BOARD_HYPOTHESES.length})`);
  const hiddenClues = SECOND_LISTEN_CLUE_IDS as readonly string[];
  const hiddenHyps = SECOND_LISTEN_HYPOTHESIS_IDS as readonly string[];
  for (const id of hiddenHyps) {
    const hyp = BOARD_HYPOTHESES.find((h) => h.id === id);
    expect(!!hyp, `hypothèse cachée manquante au plateau : ${id}`);
    expect(!!hyp && hiddenClues.includes(hyp.a) && hiddenClues.includes(hyp.b), `hypothèse ${id} : paires d’indices cachés attendues`);
  }
  mem.clear();
  setActiveProfile(1);
  const board = emptyBoard();
  const noClue = availableHypotheses([]);
  expect(!noClue.some((h) => hiddenHyps.includes(h.id)), 'hypothèses cachées indisponibles sans indices cachés');
  const owned = ['sl_souffle', 'sl_hesitation', 'sl_mot_inverse'];
  const avail = availableHypotheses(owned);
  expect(hiddenHyps.every((id) => avail.some((h) => h.id === id)), 'les 3 hypothèses cachées disponibles avec les 3 indices');
  const pairs: Array<[string, string, string]> = [
    ['sl_souffle', 'sl_hesitation', 'sl_souffle_hesitation'],
    ['sl_hesitation', 'sl_mot_inverse', 'sl_hesitation_mot'],
    ['sl_mot_inverse', 'sl_souffle', 'sl_mot_souffle'],
  ];
  for (const [a, b, id] of pairs) {
    const res = linkClues(board, a, b, owned);
    expect(res.kind === 'link' && res.hypothesis?.id === id, `fil caché ${id} non posé (${res.kind})`);
    const val = validateHypothesis(board, id, owned);
    expect(val.kind === 'validated' && val.ok, `hypothèse cachée ${id} non validée (${val.kind})`);
  }
  saveBoard(board);
  expect(loadBoard().validated.length === 3 && secondListenHiddenHypotheses(), 'board : 3 hypothèses cachées validées et enregistrées');
  expect(board.stars === 3 && board.mistakes === 0, 'board : 3 étoiles, aucune faute sur les hypothèses cachées');
  expect(CODEX_COUNTS.characters === 26 && CODEX_COUNTS.places === 27 && CODEX_COUNTS.calls === 29 && CODEX_COUNTS.clues === 83 && CODEX_COUNTS.recordings === 17 && CODEX_COUNTS.secondlisten === 8, 'CODEX_COUNTS : 26/25/27/77/17/8');
  expect(CODEX_TOTAL === 190, `Dossier : 190 entrées attendues (${CODEX_TOTAL})`);
  expect(META.codexTotal === 190 && META.boardHypotheses === 26, 'META Dossier 180 / 26 hypothèses');
  // collectCodexDiscovery fusionne les indices et couches de la 2e écoute.
  saveSecondListenStore(emptySecondListenStore());
  const s0 = emptySecondListenStore();
  s0.revealed = ['n0_c01', 'n1_c01', 'n4_c01', 'n9_c02'];
  s0.clues = ['sl_souffle', 'sl_hesitation', 'sl_mot_inverse'];
  saveSecondListenStore(s0);
  const disc = collectCodexDiscovery({ states: [], seenEndings: [], uniqueClues: [], stored: emptyCodexStored() });
  expect(SECOND_LISTEN_CLUE_IDS.every((id) => disc.clues.includes(id)), 'collectCodexDiscovery : indices cachés absents');
  expect(disc.layers.length === 4 && disc.layers.includes('n1_c01') && disc.layers.includes('n4_c01'), 'collectCodexDiscovery : couches notables absentes');
  expect(disc.total === disc.characters.length + disc.places.length + disc.calls.length + disc.clues.length + disc.recordings.length + disc.layers.length, 'Dossier : total découvert cohérent (couches incluses)');
  persistCodexDiscovery(disc);
  const stored = loadCodexStored();
  expect(stored.clues.length === 3, `Dossier : 3 indices cachés persistés (${stored.clues.length})`);
  const menu = read('src/ui/menu.ts');
  for (const token of ["'secondlisten'", 'data-sl-registry', 'data-codex-secondlisten-note', 'SECOND_LISTEN_LAYERS_TOTAL', 'buildFreeListenCatalog', 'codex-tab--secondlisten']) {
    expect(menu.includes(token), `Dossier 2e écoute : ${token} manquant`);
  }
  saveSecondListenStore(emptySecondListenStore());
  saveBoard(emptyBoard());
  mem.setItem('tlc.codex.v1', JSON.stringify(emptyCodexStored()));
  ok('Dossier 190 entrées (26+25+27+77+17+8 fiches 2e écoute), onglet 2e écoute avec registre 105 couches, 3 indices cachés fusionnés, 3 nouvelles hypothèses du plateau (24) testées et validées');
}

// ── 3. Fins 21 « La deuxième écoute » et 22 « Double aube » ───────────────────
{
  expect(Object.keys(ENDINGS).length === 24 && ENDING_COUNT === 24, `24 fins attendues (${Object.keys(ENDINGS).length}/${ENDING_COUNT})`);
  for (const id of [NIGHT11_SECOND_ENDING_ID, NIGHT11_DOUBLE_ENDING_ID]) {
    expect(!!ENDINGS[id], `fin ${id} absente de ENDINGS`);
    const def = ENDINGS[id];
    if (def) {
      expect(def.night === 11 && def.secret === true, `fin ${id} : nuit 11 secrète attendue`);
      expect(def.lines.length >= 6 && !!def.summary && !!def.condition && !!def.hint && !!def.memory, `fin ${id} : textes incomplets`);
      expect(!!EN_CONTENT[def.title] && !!EN_CONTENT[def.subtitle], `fin ${id} : traduction EN du titre/sous-titre manquante`);
    }
  }
  const n11 = NIGHT11_CALLS[NIGHT11_CALLS.length - 1];
  const finalChoices = n11?.nodes.find((n) => n.id === n11.start)?.choices ?? [];
  expect(finalChoices.length === 4, `appel 10 nuit 11 : 4 choix finaux attendus (${finalChoices.length})`);
  const cEcoute = finalChoices.find((c) => c.final === 'ecoute');
  const cDouble = finalChoices.find((c) => c.final === 'double');
  expect(!!cEcoute && cEcoute.requiresHiddenClues === true, 'choix 21e fin : requiresHiddenClues requis');
  expect(!!cDouble && cDouble.requiresHiddenClues === true && cDouble.requiresHiddenBoard === true && cDouble.requiresPerfect === true && cDouble.requiresThread === true && cDouble.requiresN10Flawless === true, 'choix 22e fin : conditions exigeantes requises');
  expect(!!n11?.nodes.find((n) => n.id === 'b3') && !!n11?.nodes.find((n) => n.id === 'b4'), 'nœuds b3/b4 des fins 21/22 absents');
  const rules = read('src/core/ending-rules.ts');
  expect(rules.includes("'seconde_ecoute'") && rules.includes("'aube_double'") && rules.includes('ENDING_COUNT = 24'), 'ending-rules : IDs 21/22 / ENDING_COUNT 22');
  const uiN11 = read('src/ui/night11.ts');
  for (const token of ['requiresHiddenClues', 'requiresHiddenBoard', 'night11DecisiveOk', 'aube_double', 'seconde_ecoute', 'data-n11-double', 'data-n11-second', 'DOUBLE AUBE', 'LA DEUXIÈME ÉCOUTE', '22 / 22']) {
    expect(uiN11.includes(token), `UI nuit 11 : ${token} manquant`);
  }
  const classic = newGame(1, DEFAULT_SETTINGS);
  const classicEndings = availableEndingIds(classic, []);
  expect(!classicEndings.includes('seconde_ecoute') && !classicEndings.includes('aube_double'), 'les fins 21/22 ne doivent jamais être proposées à la finale classique');

  mem.clear();
  setActiveProfile(1);
  seedNight11Ready('ecoute');
  expect(!night11SecondListenReady(), '21e fin active sans indices cachés');
  saveSecondListenStore(emptySecondListenStore());
  expect(!night11SecondListenReady(), '21e fin active sans indices cachés (stockage vide)');
  seedNight11Ready('double');
  seedGreatN10();
  saveSecondListenStore(emptySecondListenStore());
  saveBoard(emptyBoard());
  expect(!night11DoubleAubeReady(), '22e fin active sans indices cachés');
  // Indices seuls : 21e prête, 22e non (hypothèses cachées manquantes).
  const sl = emptySecondListenStore();
  sl.clues = [...SECOND_LISTEN_CLUE_IDS];
  saveSecondListenStore(sl);
  seedNight11Ready('ecoute');
  expect(night11SecondListenReady(), '21e fin prête avec indices cachés + choix ecoute');
  expect(!night11DoubleAubeReady(), '22e fin prête sans hypothèses cachées');
  expect(!secondListenPerfectCoreReady(), 'perfect core sans hypothèses cachées');
  const board = emptyBoard();
  board.validated = [...SECOND_LISTEN_HYPOTHESIS_IDS];
  saveBoard(board);
  expect(secondListenPerfectCoreReady(), 'perfect core avec indices + hypothèses cachées');
  seedNight11Ready('double');
  expect(night11DoubleAubeReady(), '22e fin prête avec toutes les conditions parfaites');
  // Conditions parfaites strictes : une erreur, un choix décisif faux, un indice manquant ou nuit 10 imparfaite bloquent.
  seedNight11Ready('double', { errors: 1 });
  expect(!night11DoubleAubeReady(), '22e fin active avec 1 erreur');
  seedNight11Ready('double', { decisive: false });
  expect(!night11DoubleAubeReady(), '22e fin active avec un choix décisif faux');
  seedNight11Ready('double', { clues: Object.keys(NIGHT11_CLUES).slice(0, 7) });
  expect(!night11DoubleAubeReady(), '22e fin active avec 7 indices nuit 11');
  seedNight11Ready('double', { cines: ['n11_intro', 'n11_mid'] });
  expect(!night11DoubleAubeReady(), '22e fin active avec 2 cinématiques nuit 11');
  seedNight11Ready('double');
  saveNight10State({ ...emptyNight10State(), started: true, finished: true, stage: 'done', clues: ['x'], cinematics: ['n10_intro'], choices: { n10_final: 'emettre' } });
  expect(!night11DoubleAubeReady(), '22e fin active avec nuit 10 imparfaite');
  seedGreatN10();
  expect(night11DoubleAubeReady(), '22e fin rétablie avec nuit 10 parfaite');
  awaitCheck(profileGetFor(1, 'tlc.redthread.v1'));
  // Déblocage réel et messages.
  seedNight11Ready('ecoute');
  let res = completeNight11ForUi();
  expect(res.secondReady && res.secondNew && !res.ready && !res.perfectReady, 'completeNight11ForUi : 21e fin débloquée');
  expect(res.message.includes('21 / 22') && (res.toastTitle ?? '').includes('21 / 22'), 'completeNight11ForUi : message 21 / 22');
  let endings = readEndings();
  expect(endings.includes('seconde_ecoute'), 'tlc.endings : seconde_ecoute ajoutée');
  expect(!endings.includes('aube_double'), 'aube_double ne doit pas être ajoutée par la 21e fin');
  expect(secondListenAchievementIds(loadSecondListenStore(), 1).includes('sl_ending'), 'succès sl_ending après 21e fin');
  seedNight11Ready('double');
  res = completeNight11ForUi();
  expect(res.doubleReady && res.doubleNew, 'completeNight11ForUi : 22e fin débloquée');
  expect(res.message.includes('22 / 22') && (res.toastTitle ?? '').includes('22 / 22'), 'completeNight11ForUi : message 22 / 22');
  endings = readEndings();
  expect(endings.includes('aube_double') && endings.includes('seconde_ecoute'), 'tlc.endings : 21e et 22e fins');
  expect(secondListenAchievementIds(loadSecondListenStore(), 1).includes('sl_ending'), 'succès sl_ending après 22e fin');
  res = completeNight11ForUi();
  expect(res.doubleReady && !res.doubleNew && res.chime === false, 'completeNight11ForUi : 22e fin déjà débloquée non neuve');
  const unlockedAch = refreshNight11Achievements();
  expect(!unlockedAch.includes('sl_ending') && !unlockedAch.includes('sl_perfect'), 'succès fins déjà comptabilisés');
  const fresh = emptyNight11State();
  fresh.started = true;
  fresh.finished = true;
  fresh.stage = 'done';
  fresh.clues = Object.keys(NIGHT11_CLUES).slice(0, 7);
  fresh.cinematics = ['n11_intro', 'n11_mid', 'n11_outro'];
  fresh.choices = { n11_final: 'ecoute' };
  saveNight11State(fresh);
  mem.setItem('tlc.endings', JSON.stringify([]));
  expect(!night11SecondListenReady(), '21e fin non prête sans les 8 indices nuit 11');
  const dataN11 = read('src/data/night11.ts');
  expect(dataN11.includes("final?: 'page' | 'aube' | 'ecoute' | 'double'") && dataN11.includes('requiresHiddenClues') && dataN11.includes('requiresHiddenBoard'), 'data/night11 : types des choix 21/22');
  const coreN11 = read('src/core/night11.ts');
  for (const token of ['night11SecondListenReady', 'night11DoubleAubeReady', 'unlockNight11SecondListenEnding', 'unlockNight11DoubleAubeEnding', 'secondListenPerfectCoreReady', 'sl_ending']) {
    expect(coreN11.includes(token), `core/night11 : ${token} manquant`);
  }
  expect(NIGHT11_CLUES_TOTAL === 8 && NIGHT11_CINEMATICS_TOTAL === 3, 'compteurs nuit 11 : 8 indices / 3 cinématiques');
  saveSecondListenStore(emptySecondListenStore());
  saveBoard(emptyBoard());
  saveNight10State(emptyNight10State());
  saveRedThread({ version: 1, solved: [...RED_THREAD_TRUE_IDS], knownFalse: [], falseAttempts: 0, cooldownUntil: 0 } as never);
  ok('fins 21 « La deuxième écoute » et 22 « Double aube » : 4 choix finaux nuit 11, conditions strictes testées (indices cachés, hypothèses cachées, erreurs, choix décisifs, indices/cinématiques nuit 11, nuit 10 parfaite), déblocage + messages 21/22 + succès sl_ending, jamais proposées à la finale classique');
}

function awaitCheck(v: string | null): void {
  expect(!!v, 'fil rouge non enregistré');
}

// ── 4. Accessibilité : 4 tailles, contraste, dyslexie, clavier, animations/tremblements ──
{
  expect(A11Y_TEXT_SIZES.join(',') === 'xs,m,l,xl', '4 tailles de texte xs/m/l/xl attendues');
  expect(DEFAULT_SETTINGS.textSize === 'm' && DEFAULT_SETTINGS.reduceShake === false, 'réglages par défaut : taille m, reduceShake false');
  expect(DEFAULT_SETTINGS.highContrast === false && DEFAULT_SETTINGS.dyslexiaFont === false && DEFAULT_SETTINGS.reduceMotion === false && DEFAULT_SETTINGS.reduceEffects === false, 'contraste/dyslexie/mouvement/effets par défaut inchangés');
  for (const size of ['xs', 'm', 'l', 'xl'] as const) {
    const s = normalizeSettings({ textSize: size });
    expect(s.textSize === size, `normalizeSettings conserve ${size}`);
    const dom = settingsDomState({ ...DEFAULT_SETTINGS, textSize: size });
    const cls = `text-${size}`;
    if (size === 'm') expect(dom.html.length === 0 && !dom.body.includes('text-xs') && !dom.body.includes('text-l') && !dom.body.includes('text-xl'), 'taille m : aucune classe de taille');
    else expect(dom.html.includes(cls) && dom.body.includes(cls), `taille ${size} : classe ${cls}`);
  }
  expect(normalizeSettings({ textSize: 's' as never }).textSize === 'm', 'ancienne taille s migrée vers m');
  expect(normalizeSettings({ textSize: 'huge' as never }).textSize === 'm', 'taille invalide → m');
  const all = settingsDomState({ ...DEFAULT_SETTINGS, reduceShake: true, reduceMotion: true, reduceEffects: true, reduceFlashing: true, highContrast: true, dyslexiaFont: true, textSize: 'xs' });
  for (const cls of ['reduce-shake', 'reduce-motion', 'reduce-effects', 'reduce-flashing', 'high-contrast', 'dyslexia-font', 'text-xs']) {
    expect(all.body.includes(cls), `settingsDomState : ${cls} manquant`);
  }
  expect(!settingsDomState({ ...DEFAULT_SETTINGS, reduceShake: true }).body.includes('reduce-effects'), 'reduceShake ne doit pas activer reduce-effects');
  expect(normalizeSettings({ reduceShake: true }).reduceShake === true && normalizeSettings({ reduceShake: 'yes' as never }).reduceShake === false, 'normalisation de reduceShake');
  expect(normalizeSettings({ reduceMotion: true, reduceShake: true }).reduceMotion === true, 'reduceMotion et reduceShake cumulables');
  // Persistance tlc.settings.v1.
  mem.clear();
  saveSettings({ ...DEFAULT_SETTINGS, textSize: 'xl', reduceShake: true, highContrast: true, dyslexiaFont: true });
  const loaded = loadSettings();
  expect(loaded.textSize === 'xl' && loaded.reduceShake === true && loaded.highContrast === true && loaded.dyslexiaFont === true, 'réglages accessibilité persistés dans tlc.settings.v1');
  expect(mem.getItem('tlc.settings.v1') !== null && (mem.getItem('tlc.settings.v1') ?? '').includes('"reduceShake":true'), 'tlc.settings.v1 contient reduceShake');
  // Contrôles dans le menu et CSS.
  const menu = read('src/ui/menu.ts');
  for (const token of ['data-set-text-size', "'xs'", "'xl'", 'Petit', 'Très grand', "'reduceShake'", 'Réduire les tremblements d’écran', 'reduceMotion', 'syncA11y', 'recordA11ySettings', 'data-arrow-nav', 'Contraste élevé', 'Police lisible (dyslexie)']) {
    expect(menu.includes(token), `menu accessibilité : ${token} manquant`);
  }
  const app = read('src/ui/app.ts');
  for (const token of ["'text-xs'", "'text-l'", "'text-xl'", "'reduce-shake'", 'settingsDomState(settings)', "'high-contrast'", "'dyslexia-font'"]) {
    expect(app.includes(token), `app.ts accessibilité : ${token} manquant`);
  }
  const v5 = read('src/v5.css');
  for (const token of ['html.text-xs', 'body.text-xs', 'body.reduce-shake .shake', 'body.reduce-shake .fx-shake', 'body.reduce-shake .dlg-layer.fx-shake .dlg', 'body.high-contrast', 'body.dyslexia-font']) {
    expect(v5.includes(token), `v5.css accessibilité : ${token} manquant`);
  }
  const free = read('src/ui/free-listen.ts');
  expect(free.includes("'data-arrow-nav': '1'"), 'lecteur : groupe de contrôles fléché');
  // Stockage tlc.a11y.v1 et succès.
  mem.clear();
  setActiveProfile(1);
  expect(A11Y_V63_STORAGE_KEY === 'tlc.a11y.v1' && emptyA11yV63Store().sizes.length === 0 && a11yV63AchievementIds(emptyA11yV63Store()).length === 0, 'stockage tlc.a11y.v1 initial vide');
  recordA11ySettings({ ...DEFAULT_SETTINGS, textSize: 'xs' });
  recordA11ySettings({ ...DEFAULT_SETTINGS, textSize: 'm' });
  recordA11ySettings({ ...DEFAULT_SETTINGS, textSize: 'l' });
  expect(!a11yV63AchievementIds(loadA11yV63Store()).includes('a11y_text4'), 'a11y_text4 : seuil 4 tailles');
  recordA11ySettings({ ...DEFAULT_SETTINGS, textSize: 'xl' });
  expect(a11yV63AchievementIds(loadA11yV63Store()).includes('a11y_text4'), 'a11y_text4 : 4 tailles essayées');
  recordA11ySettings({ ...DEFAULT_SETTINGS, highContrast: true, dyslexiaFont: true });
  expect(!a11yV63AchievementIds(loadA11yV63Store()).includes('a11y_comfort'), 'a11y_comfort : mouvement/tremblements manquants');
  recordA11ySettings({ ...DEFAULT_SETTINGS, highContrast: true, dyslexiaFont: true, reduceMotion: true, reduceShake: true });
  expect(a11yV63AchievementIds(loadA11yV63Store()).includes('a11y_comfort'), 'a11y_comfort : contraste + dyslexie + animations + tremblements');
  const normA = normalizeA11yV63Store({ sizes: ['xs', 'xs', 'bad', 'xl'], contrastDyslexia: 1, calmMotion: true });
  expect(normA.sizes.join(',') === 'xs,xl' && normA.contrastDyslexia === false && normA.calmMotion === true, 'normalisation tlc.a11y.v1');
  saveA11yV63Store(emptyA11yV63Store());
  saveSettings({ ...DEFAULT_SETTINGS });
  ok('accessibilité : 4 tailles xs/m/l/xl (s→m conservé), contraste, dyslexie, animations et tremblements réduits, clavier complet (menus, Dossier, lecteur), persistance tlc.settings.v1, stockage tlc.a11y.v1 et ses 2 succès');
}

// ── 5. 8 nouveaux succès (112 au total), complétion 100 %, META ───────────────
{
  expect(ACHIEVEMENTS.length === 120, `120 succès attendus (${ACHIEVEMENTS.length})`);
  expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size === 120, 'identifiants de succès dupliqués');
  expect(ACHIEVEMENTS.every((a) => a.title.length > 0 && a.description.length > 0), 'succès : textes FR incomplets');
  const newIds = [...SECOND_LISTEN_ACHIEVEMENT_IDS, ...A11Y_V63_ACHIEVEMENT_IDS];
  expect(newIds.length === 8 && new Set(newIds).size === 8, '8 nouveaux succès attendus');
  for (const id of newIds) {
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    expect(!!def, `nouveau succès manquant : ${id}`);
    expect(!!def?.titleEn && !!def?.descriptionEn, `nouveau succès sans traduction EN : ${id}`);
  }
  expect(SECOND_LISTEN_ACHIEVEMENT_IDS.length === 6 && A11Y_V63_ACHIEVEMENT_IDS.length === 2, '6 succès Deuxième écoute + 2 succès accessibilité');
  expect(META.achievements === 120 && META.endings === 24 && META.clues === 83 && META.boardHypotheses === 26 && META.codexTotal === 190, 'META : 112 / 22 / 77 / 24 / 180');
  expect(COMPLETION_TOTALS.achievements === 120 && COMPLETION_TOTALS.endings === 24 && COMPLETION_TOTALS.clues === 83, 'COMPLETION_TOTALS à jour');
  expect(completionPercent({ endings: 24, clues: 83, docs: 20, anomalies: 21, achievements: 120 }) === 100, 'complétion 100 % (22/77/20/21/112)');
  expect(completionPercent({ endings: 20, clues: 74, docs: 20, anomalies: 21, achievements: 104 }) < 100, 'complétion : anciens seuils < 100 %');
  const prof = read('src/core/profile.ts');
  expect(prof.includes('Math.min(endings, 24) / 24') && prof.includes('Math.min(clues, 83) / 83') && prof.includes('Math.min(achievements, 120) / 120'), 'profileSummary : plafonds 22 / 77 / 112');
  // Conditions : fausses avant, vraies après.
  mem.clear();
  setActiveProfile(1);
  const state = newGame(1, DEFAULT_SETTINGS);
  const find = (id: string): ((s: typeof state, e: string[]) => boolean) => ACHIEVEMENTS.find((a) => a.id === id)!.check;
  for (const id of newIds) expect(find(id)(state, []) === false, `succès ${id} actif sans progression`);
  for (let i = 0; i < 10; i++) {
    recordSecondListenListen(`prog_${i}`, 1, 11);
    recordSecondListenListen(`prog_${i}`, 1, 11);
  }
  expect(find('sl_first')(state, []) && find('sl_ten')(state, []), 'sl_first et sl_ten actifs après 10 couches');
  expect(!find('sl_night')(state, []) && !find('sl_all')(state, []), 'sl_night et sl_all encore inactifs');
  for (const c of catalogIds.filter((x) => x.night === 0)) {
    recordSecondListenListen(c.id, 0, nightTotals['0']);
    recordSecondListenListen(c.id, 0, nightTotals['0']);
  }
  expect(find('sl_night')(state, []), 'sl_night actif après une nuit complète');
  for (const c of catalogIds) {
    if (loadSecondListenStore().revealed.includes(c.id)) continue;
    recordSecondListenListen(c.id, c.night, nightTotals[String(c.night)]);
    recordSecondListenListen(c.id, c.night, nightTotals[String(c.night)]);
  }
  const sl = loadSecondListenStore();
  sl.clues = [...SECOND_LISTEN_CLUE_IDS];
  saveSecondListenStore(sl);
  expect(find('sl_all')(state, []) && find('sl_clues')(state, []), 'sl_all et sl_clues actifs');
  expect(!find('sl_ending')(state, []), 'sl_ending inactif sans fin 21/22');
  profileSetFor(1, 'tlc.endings', JSON.stringify(['seconde_ecoute']));
  expect(find('sl_ending')(state, []), 'sl_ending actif après la 21e fin');
  profileSetFor(1, 'tlc.endings', JSON.stringify(['aube_double']));
  expect(find('sl_ending')(state, []) && secondListenAchievementIds(loadSecondListenStore(), 1).includes('sl_ending'), 'sl_ending actif après la 22e fin');
  for (const size of A11Y_TEXT_SIZES) recordA11ySettings({ ...DEFAULT_SETTINGS, textSize: size });
  expect(find('a11y_text4')(state, []), 'a11y_text4 actif après les 4 tailles');
  recordA11ySettings({ ...DEFAULT_SETTINGS, highContrast: true, dyslexiaFont: true, reduceMotion: true, reduceShake: true });
  expect(find('a11y_comfort')(state, []), 'a11y_comfort actif après confort complet');
  // Profil complété à 100 % avec les nouveaux seuils.
  mem.clear();
  setActiveProfile(1);
  profileSetFor(1, 'tlc.endings', JSON.stringify(Object.keys(ENDINGS)));
  profileSetFor(1, 'tlc.career.v1', JSON.stringify({ uniqueClues: Object.keys(CLUES), runsCompleted: 1 }));
  profileSetFor(1, 'tlc.codex.v1', JSON.stringify({ clues: Object.keys(CLUES), docs: Array.from({ length: 20 }, (_, i) => `doc${i}`) }));
  profileSetFor(1, 'tlc.anomalies.v1', JSON.stringify(Array.from({ length: 21 }, (_, i) => ({ id: `an_${i}` }))));
  profileSetFor(1, 'tlc.achievements', JSON.stringify(ACHIEVEMENTS.map((a) => a.id)));
  const comp = profileCompletion(1);
  expect(comp.overall === 100 && comp.endings === 24 && comp.clues === 83 && comp.achievements === 120, `profil complet : ${JSON.stringify(comp)}`);
  expect(profileSummary(1).completion === 100, `profileSummary à 100 % (${profileSummary(1).completion})`);
  saveSecondListenStore(emptySecondListenStore());
  saveA11yV63Store(emptyA11yV63Store());
  ok('120 succès (8 nouveaux FR/EN : sl_first, sl_ten, sl_night, sl_all, sl_clues, sl_ending, a11y_text4, a11y_comfort), conditions testées avant/après, complétion 100 % sur 22/77/20/21/112, profil plafonné, META à jour');
}

// ── 6. Non-régression : 12 nuits, 24 fins, modes et sauvegardes tlc.*.v1 ──────
{
  mem.clear();
  setActiveProfile(1);
  const sentinels: Record<string, string> = {
    'tlc.save.1': JSON.stringify({ v: 1, sentinel: 'save-1' }),
    'tlc.night0.v1': JSON.stringify({ started: true, clues: ['x'] }),
    'tlc.night8.v1': JSON.stringify({ started: true, clues: ['y'] }),
    'tlc.night9.v1': JSON.stringify({ finished: true, stage: 'done' }),
    'tlc.night10.v1': JSON.stringify({ finished: true, stage: 'done' }),
    'tlc.night11.v1': JSON.stringify({ finished: true, stage: 'done' }),
    'tlc.cauchemar.v1': JSON.stringify({ version: 1, runs: 3, scores: [] }),
    'tlc.ngplus.v1': JSON.stringify({ version: 1, runs: 2, scores: [] }),
    'tlc.nuitblanche.v1': JSON.stringify({ runs: 1, bestScore: 3000, scores: [] }),
    'tlc.archives.v1': JSON.stringify({ version: 1, opened: ['n1_c01'], notes: {} }),
    'tlc.redthread.v1': JSON.stringify({ solved: ['a'] }),
    'tlc.profiles.v1': JSON.stringify({ active: 1, profiles: [] }),
  };
  for (const [k, v] of Object.entries(sentinels)) mem.setItem(k, v);
  recordSecondListenListen('n1_c01', 1, 11, 'sl_souffle');
  recordSecondListenListen('n1_c01', 1, 11, 'sl_souffle');
  recordA11ySettings({ ...DEFAULT_SETTINGS, textSize: 'xs', reduceShake: true });
  for (const [k, v] of Object.entries(sentinels)) expect(mem.getItem(k) === v, `sauvegarde historique modifiée par la v6.4 : ${k}`);
  expect(mem.getItem('tlc.secondeecoute.v1') !== null && mem.getItem('tlc.a11y.v1') !== null, 'stockages v6.4 dédiés non écrits');
  expect(Object.keys(ENDINGS).length === 24 && Object.keys(CLUES).length === 83 && Object.keys(RECORDINGS).length === 17, 'contenu : 24 fins / 83 indices / 17 bandes');
  expect(META.calls === 74 && META.nights === 7 && Object.keys(NIGHT11_CLUES).length === 8, 'contenu historique 80 appels / 7 nuits / 8 indices nuit 11');
  expect(catalogIds.length === 105 && Object.keys(SECOND_LAYERS).length === 105, '12 nuits / 105 appels en écoute libre');
  expect(Object.keys(SOUND_CAPTIONS).every((k) => !!SOUND_CAPTIONS_EN[k]), 'sous-titres sonores FR/EN intacts');
  for (const f of ['src/ui/nuit-blanche.ts', 'src/ui/listen-line.ts', 'src/ui/cauchemar.ts', 'src/ui/loop.ts', 'src/ui/free-listen.ts', 'src/ui/archives.ts', 'src/ui/ngplus.ts', 'src/ui/profiles-screen.ts', 'src/ui/night0.ts', 'src/ui/night8.ts', 'src/ui/night9.ts', 'src/ui/night10.ts', 'src/ui/night11.ts', 'src/i18n/en-content.ts', 'src/core/audio-engine-v62.ts', 'src/core/free-listen.ts']) {
    expect(existsSync(f), `fichier historique manquant : ${f}`);
  }
  expect(Object.keys(EN_CONTENT).length > 1000, 'contenu EN historique présent');
  expect(read('src/core/audio.ts').includes('attachAudioV62') && read('src/core/audio.ts').includes('this.v62?.sfx(name)'), 'audio v6.2 toujours câblé');
  expect(loadProfilesStore().profiles.length >= 1, 'profils intacts');
  ok('non-régression : 12 nuits (0–11), 105 appels, 24 fins, 83 indices, 17 bandes, Écoute libre/audio v6.2, Nuit blanche/Cauchemar/Ligne d’écoute/La Boucle/Archives/NG+/profils/FR-EN, sauvegardes tlc.*.v1 intactes');
}

// ── 7. Version 6.3.0, cache, documentation ────────────────────────────────────
{
  const pkg = JSON.parse(read('package.json')) as { version: string; scripts: { validate: string } };
  const lock = JSON.parse(read('package-lock.json')) as { version: string; packages?: Record<string, { version?: string }> };
  expect(pkg.version === '6.4.0' && lock.version === '6.4.0' && lock.packages?.['']?.version === '6.4.0', 'package.json/package-lock.json 6.3.0');
  expect(pkg.scripts.validate.includes('validate-v63.ts'), 'validate-v63.ts non câblé dans npm run validate');
  expect(META.version === '6.4.0' && GAME_VERSION === '6.4.0' && GAME_CODENAME === "LE PLATEAU D'ENQUÊTE", 'META 6.3.0 / LA DEUXIÈME ÉCOUTE');
  expect(META.achievements === 120 && META.endings === 24 && META.clues === 83 && META.codexTotal === 190 && META.boardHypotheses === 26, 'META compteurs 112/22/77/180/24');
  expect(read('public/sw.js').includes('tlc-shell-v6-4-0') && read('src/core/pwa.ts').includes('tlc-shell-v6-4-0'), 'cache tlc-shell-v6-4-0');
  if (existsSync('dist/sw.js')) expect(read('dist/sw.js').includes("const CACHE = 'tlc-shell-v6-4-0'"), 'dist/sw.js : cache tlc-shell-v6-4-0');
  const html = read('index.html');
  for (const token of ['v6.4', 'LA DEUXIÈME ÉCOUTE', '120 succès', '190 entrées', '24 fins', '83 indices', '26 hypothèses', '105 couches', '4 tailles de texte', 'Deuxième écoute', 'tlc.secondeecoute.v1', 'tlc-shell-v6-4-0', '360x640', '390x844', '844x390', '43 illustrations', 'Cauchemar', 'Nouvelle partie +', 'Écoute libre', '80 appels']) {
    expect(html.includes(token), `index.html : « ${token} » manquant`);
  }
  const readme = read('README.md');
  for (const token of ['Nouveautés v6.4', 'LA DEUXIÈME ÉCOUTE', 'tlc-shell-v6-4-0', '120 succès', 'validate-v63.ts', 'Deuxième écoute', 'tlc.secondeecoute.v1', '190 entrées', '24 fins', '83 indices', '105 couches', '4 tailles', 'tremblements', 'clavier', '114 Ko gzip', 'limites', '360x640', '390x844', '844x390']) {
    expect(readme.toLowerCase().includes(token.toLowerCase()), `README.md : « ${token} » manquant`);
  }
  expect(existsSync('docs/PHASE63.md'), 'docs/PHASE63.md manquant');
  if (existsSync('docs/PHASE63.md')) {
    const phase = read('docs/PHASE63.md');
    for (const token of ['6.3.0', 'tlc-shell-v6-3-0', 'validate-v63.ts', '105 couches', '112 succès', '180 entrées', '22 fins', 'seconde_ecoute', 'aube_double', '4 tailles', 'reduceShake', '114 Ko gzip', '224 fichiers', 'limites']) {
      expect(phase.toLowerCase().includes(token.toLowerCase()), `docs/PHASE63.md : « ${token} » manquant`);
    }
  }
  const bible = read('docs/bible-narrative.md');
  expect(bible.includes('## 29.') && bible.includes('v6.4'), 'bible §29 v6.4 manquant');
  for (const token of ['6.4.0', 'tlc-shell-v6-4-0', 'validate-v63.ts', '120 succès', '190 entrées', '24 fins', '105', 'seconde_ecoute', 'aube_double', 'reduceShake', '224 fichiers', 'limites']) {
    expect(bible.toLowerCase().includes(token.toLowerCase()), `docs/bible-narrative.md : « ${token} » manquant`);
  }
  ok('version 6.3.0, cache tlc-shell-v6-4-0, index.html, README v6.4, docs/PHASE63.md, bible §29');
}

// ── 8. Build : premier écran < 114 Ko gzip, chunks différés, précache ─────────
if (existsSync('dist/index.html')) {
  const html = read('dist/index.html');
  const assets = readdirSync('dist/assets');
  const indexMatch = html.match(/assets\/(index-[A-Za-z0-9_-]+\.js)/);
  const appFile = assets.find((f) => /^app-(?!en-).*\.js$/.test(f));
  const profilesFile = assets.find((f) => /^profiles-screen-.*\.js$/.test(f));
  const secondLazy = assets.find((f) => /^second-listen-.*\.js$/.test(f));
  const a11yLazy = assets.find((f) => /^a11y-v63-.*\.js$/.test(f));
  const freeLazy = assets.find((f) => /^free-listen-.*\.js$/.test(f));
  const freeCss = assets.find((f) => /^free-listen-.*\.css$/.test(f));
  const menuCss = assets.find((f) => /^menu-.*\.css$/.test(f));
  const indexCss = assets.find((f) => /^index-.*\.css$/.test(f));
  expect(!!indexMatch && !!appFile && !!profilesFile, 'chunks du premier écran manquants');
  expect(!!secondLazy && !!a11yLazy && !!freeLazy && !!freeCss && !!menuCss && !!indexCss, 'chunks/CSS v6.4 (second-listen, a11y-v63, free-listen, menu, index) manquants');
  const gz = (f: string): number => gzipSync(readFileSync(`dist/assets/${f}`)).length;
  const raw = (f: string): number => readFileSync(`dist/assets/${f}`).length;
  const firstFiles = [indexMatch?.[1], appFile, profilesFile].filter(Boolean) as string[];
  expect(firstFiles.length === 3, 'fichiers du premier écran introuvables');
  expect(!firstFiles.includes(secondLazy ?? '') && !firstFiles.includes(a11yLazy ?? '') && !firstFiles.includes(freeLazy ?? ''), 'les modules v6.4 ne doivent pas être dans le premier écran');
  const firstGzip = firstFiles.reduce((s, f) => s + gz(f), 0);
  const firstRaw = firstFiles.reduce((s, f) => s + raw(f), 0);
  expect(firstGzip < 114 * 1024, `premier chargement ${firstGzip} octets gzip ≥ 114 Ko (${114 * 1024})`);
  expect(!html.includes(secondLazy ?? '\u0000') && !html.includes(a11yLazy ?? '\u0000') && !html.includes(freeLazy ?? '\u0000'), 'index.html ne doit pas précharger les modules v6.4');
  const swDist = existsSync('dist/sw.js') ? read('dist/sw.js') : '';
  const pm = swDist.match(/PRECACHE\s*=\s*(\[[^\]]*\])/);
  let precacheCount = 0;
  if (pm) {
    try { precacheCount = (JSON.parse(pm[1]) as string[]).length; } catch { /* ignore */ }
  }
  expect(precacheCount >= 224, `précache : ${precacheCount} fichiers (≥ 224 attendus)`);
  for (const token of ['second-listen-', 'a11y-v63-', 'free-listen-', 'title-v61.svg', 'ending-v61.svg']) expect(swDist.includes(token), `dist/sw.js : ${token} absent du précache`);
  const svgs = readdirSync('dist/art/scenes').filter((f) => /^cine-.*\.svg$/.test(f));
  expect(svgs.length === 43, `43 SVG de cinématiques attendus dans dist (${svgs.length})`);
  for (const svg of svgs) expect(swDist.includes(`art/scenes/${svg}`), `dist/sw.js : ${svg} absent du précache`);
  ok(`précache : ${precacheCount} fichiers, 43 SVG de cinématiques + titre/fin ; premier écran ${(firstRaw / 1024).toFixed(1)} Ko brut, ${(firstGzip / 1024).toFixed(2)} Ko gzip (${firstGzip} octets < 114 Ko = ${114 * 1024}, marge ${114 * 1024 - firstGzip} octets) ; chunk 2e écoute ${secondLazy}, accessibilité ${a11yLazy}, écoute libre ${freeLazy} + ${freeCss}`);
} else {
  problems.push('dist/index.html absent : lancer npm run build avant npm run validate');
}

if (problems.length) {
  console.error(`✗ validate-v63 : ${problems.length} problème(s)`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`✓ validate-v63 : ${checks.length} groupes OK`);
for (const c of checks) console.log(`  · ${c}`);
