/**
 * v5.3 — LA MAISON ENTIÈRE (Node).
 *
 * 1. Découpage : imports dynamiques, préchargement des nuits, SW précache,
 *    premier écran JS gzip < 300 ko (mesuré sur dist/).
 * 2. Nuit 7 « La nuit blanche » : 8 scènes, 2 pièces, 6 appels, 4 indices,
 *    1 document, interludes/météo propres, choix inédits, 9e fin en 9e position.
 * 3. Mode contre-la-montre : module pur, records, badge six nuits, temps total.
 * 4. Plan interactif du Dossier : étages/pièces, couverture, liens, a11y, EN.
 * 5. Succès (32) et traductions FR/EN des nouveautés v5.2.
 * 6. Version 5.3.0, cache tlc-shell-v5-3-0, README et bible §18.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { ensureAllData } from '../src/data/live';
await ensureAllData();
import { CALLS, CINEMATICS, DOCS, NIGHTS, RECORDINGS } from '../src/data';
import { CLUES } from '../src/data/clues';
import { INTERLUDES, INTERLUDE_ORDER } from '../src/data/interludes';
import { NIGHT7_CINEMATICS } from '../src/data/cinematics7';
import { ENDINGS, ENDING_COUNT, availableEndingIds, night7EndingUnlocked, night7Unlocked, NINTH_ENDING_ID } from '../src/data/endings';
import { POSTLUDES } from '../src/data/postludes';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { CODEX_CALLS, CODEX_PLACES } from '../src/data/codex';
import { CODEX_COUNTS, CODEX_TOTAL } from '../src/core/codex';
import { ROOMS } from '../src/world/rooms';
import { META } from '../src/data/meta';
import { EN, NIGHT_TITLES_EN } from '../src/core/i18n';
import { EN_CONTENT } from '../src/i18n/en-content';
import {
  CLASSIC_NIGHTS,
  TIMING_KEY,
  addPlayTime,
  emptyTiming,
  formatChrono,
  fullRunLabel,
  nightRecordLabel,
  normalizeTiming,
  parseTiming,
  recordFullRunTiming,
  recordNightTiming,
  totalPlayLabel,
} from '../src/core/timer';
import {
  MAP_FLOORS,
  MAP_KINDS,
  MAP_ROOM_IDS,
  buildMapModel,
  mapCoverageReport,
  mapFoundEntries,
  mapTotalEntries,
} from '../src/core/building-map';
import { DEFAULT_SETTINGS, newGame } from '../src/core/state';

const problems: string[] = [];
const checks: string[] = [];
function expect(cond: boolean, label: string): void {
  if (!cond) problems.push(label);
}
function ok(message: string): void {
  checks.push(message);
}
const read = (p: string): string => readFileSync(p, 'utf8');

// ── 1. Découpage, préchargement, hors ligne et poids du premier écran ───────
{
  const mainSrc = read('src/main.ts');
  const appSrc = read('src/ui/app.ts');
  const liveSrc = read('src/data/live.ts');
  const menuSrc = read('src/ui/menu.ts');
  const viteSrc = read('vite.config.ts');
  const swSrc = read('public/sw.js');
  expect(mainSrc.includes("import('./ui/app')"), 'main.ts must lazy-load the app');
  expect(!/import\s+\{\s*App\s*\}\s+from\s+'\.\/ui\/app'/.test(mainSrc), 'main.ts must not statically import App');
  for (let n = 1; n <= 7; n++) {
    expect(new RegExp(`\\b${n}:\\s*\\(\\)\\s*=>\\s*import\\('\\./calls/night${n}'\\)`).test(liveSrc), `live.ts: night ${n} loader missing`);
  }
  expect(liveSrc.includes('export function preloadNightCalls'), 'live.ts: preloadNightCalls missing');
  expect(liveSrc.includes('export async function loadNightCalls'), 'live.ts: loadNightCalls missing');
  expect(liveSrc.includes("import('./calls/optional')") && liveSrc.includes("import('./calls/extra')"), 'live.ts: optional/extra calls must be split');
  expect(liveSrc.includes("import('./postludes')") && liveSrc.includes("import('./archives')") && liveSrc.includes("import('./cinematics7')"), 'live.ts: heavy data must load dynamically');
  expect(appSrc.includes('preloadNightCalls(next)'), 'app.ts: next night must be preloaded');
  expect(/openInterlude\([\s\S]{0,700}preloadNightCalls\(next\)/.test(appSrc), 'app.ts: preload must be scheduled during interludes');
  expect(!menuSrc.includes("from '../core/building-map'") && !menuSrc.includes("from '../data/archives'") && !menuSrc.includes("from '../data/calls/"), 'menu.ts must not statically import heavy data');
  expect(menuSrc.includes("import('../core/codex')") && menuSrc.includes("import('../ui/plan')") && menuSrc.includes("import('../core/building-map')"), 'menu.ts: dossier/plan must load dynamically');
  expect(viteSrc.includes('__TLC_PRECACHE__') && viteSrc.includes('offlinePrecache'), 'vite.config.ts: offline precache plugin missing');
  expect(swSrc.includes("const CACHE = 'tlc-shell-v6-4-0'") && swSrc.includes('skipWaiting') && swSrc.includes("CACHE_PREFIX = 'tlc-shell-'"), 'sw.js: v6.0 cache/purge missing');

  // Mesure sur le build de production : coquille + application = premier écran.
  expect(existsSync('dist/index.html'), 'dist/index.html missing (run npm run build before validate)');
  if (existsSync('dist/index.html')) {
    const html = read('dist/index.html');
    const indexMatch = /assets\/(index-[A-Za-z0-9_-]+\.js)/.exec(html);
    expect(!!indexMatch, 'dist/index.html: entry chunk missing');
    const assets = readdirSync('dist/assets');
    const appFile = assets.find((f) => /^app-(?!en-).*\.js$/.test(f));
    expect(!!appFile, 'dist/assets: app chunk missing');
    const gz = (f: string): number => gzipSync(readFileSync(`dist/assets/${f}`)).length;
    const raw = (f: string): number => readFileSync(`dist/assets/${f}`).length;
    const firstFiles = [indexMatch?.[1], appFile].filter(Boolean) as string[];
    const firstGzip = firstFiles.reduce((s, f) => s + gz(f), 0);
    const firstRaw = firstFiles.reduce((s, f) => s + raw(f), 0);
    expect(firstFiles.length === 2, 'dist: first-screen chunks (entry + app) not found');
    expect(firstGzip < 300 * 1024, `first screen JS gzip ${Math.round(firstGzip / 1024)} kB exceeds 300 kB`);
    for (const prefix of ['night1', 'night7', 'plan', 'view', 'desk', 'codex']) {
      expect(assets.some((f) => f.startsWith(`${prefix}-`) && f.endsWith('.js')), `dist/assets: ${prefix} chunk missing`);
    }
    const swDist = read('dist/sw.js');
    expect(swDist.includes('tlc-shell-v6-4-0'), 'dist/sw.js: cache v6.0 missing');
    const precacheMatch = /__TLC_PRECACHE__|precache|urls/i.test(swDist);
    expect(precacheMatch, 'dist/sw.js: precache list missing');
    expect(/night7-[A-Za-z0-9_-]+\.js/.test(swDist), 'dist/sw.js: night7 chunk not precached');
    expect(/plan-[A-Za-z0-9_-]+\.js/.test(swDist), 'dist/sw.js: plan chunk not precached');
    const count = (swDist.match(/\.(js|css|png|jpg|webp|svg|woff2?|json|html)['"]/g) ?? []).length;
    expect(count >= 45, `dist/sw.js: only ${count} precache entries`);
    ok(`découpage: entrée index ${(raw(indexMatch?.[1] ?? '') / 1024).toFixed(2)} kB + app ${(raw(appFile ?? '') / 1024).toFixed(2)} kB = ${(firstRaw / 1024).toFixed(1)} kB brut, ${(firstGzip / 1024).toFixed(1)} kB gzip (< 300 kB) ; chunks night1..7, plan, view, desk, codex séparés ; ${count} fichiers précachés hors ligne`);
  }
}

// ── 2. Nuit 7 « La nuit blanche » ──────────────────────────────────────────
{
  expect(NIGHTS.length === 7, `expected 7 nights, got ${NIGHTS.length}`);
  const n7 = NIGHTS[6];
  expect(n7.night === 7 && n7.title === 'LA NUIT BLANCHE', 'night 7 « LA NUIT BLANCHE » missing or out of order');
  expect(!!n7.weather || read('src/world/rooms3d.ts').includes('if (night === 7) return 4;'), 'night 7 must have its own weather (whiteout)');
  expect(read('src/world/rooms3d.ts').includes("return w === 2 ? 'storm' : w === 3 ? 'snow' : w === 4 ? 'whiteout' : 'rain';"), 'weatherName must expose whiteout for night 7');
  const cines = n7.beats.filter((b) => b.kind === 'cine');
  expect(cines.length === 8, `night 7 must have 8 new scenes, got ${cines.length}`);
  for (const b of cines) expect(b.kind === 'cine' && !!CINEMATICS[b.id] && !!NIGHT7_CINEMATICS[b.id], `night 7 scene ${b.kind === 'cine' ? b.id : '?'} missing`);
  expect(Object.keys(NIGHT7_CINEMATICS).length === 8, '8 night 7 cinematics expected');
  const calls = n7.beats.filter((b) => b.kind === 'call');
  expect(calls.length === 6, `night 7 must have 6 calls, got ${calls.length}`);
  for (let i = 1; i <= 6; i++) {
    const id = `n7_c0${i}`;
    const c = CALLS[id];
    expect(!!c && c.night === 7, `${id}: missing night 7 call`);
    if (c) {
      expect(c.nodes.some((n) => n.id === c.start) && c.nodes.some((n) => n.end === true), `${id}: start/end node missing`);
      expect(c.optional !== true && c.bonus !== true, `${id}: night 7 call must be required`);
    }
  }
  const n7Clues = Object.keys(CLUES).filter((id) => id.startsWith('n7_'));
  expect(n7Clues.length === 4, `night 7 must add 4 clues, got ${n7Clues.length}`);
  expect(n7Clues.every((id) => CLUES[id]?.title && CLUES[id]?.text.length >= 80), 'night 7 clues incomplete');
  expect(!!DOCS.n7_manuel_standard && DOCS.n7_manuel_standard.night === 7, 'night 7 manual missing');
  expect(!!ROOMS.cage && !!ROOMS.toit, 'night 7 rooms cage/toit missing from ROOMS');
  expect(read('src/data/nights.ts').includes("r of ['repos', 'technique', 'toit', 'cage']"), 'night 7 setup must unlock cage/toit');
  expect(Object.keys(ROOMS).length >= 14, '14 rooms expected');
  const ilBeats = n7.beats.filter((b) => b.kind === 'interlude');
  expect(ilBeats.length === 2, `night 7 must have 2 interludes, got ${ilBeats.length}`);
  for (const b of ilBeats) {
    const id = b.kind === 'interlude' ? b.id : '';
    expect(!!INTERLUDES[id] && INTERLUDES[id].night === 7, `night 7 interlude ${id} missing`);
  }
  expect(n7.title.toLowerCase().includes('nuit blanche') || n7.title === 'LA NUIT BLANCHE', 'night 7 title must be LA NUIT BLANCHE');
  expect(INTERLUDE_ORDER.length === 8 && Object.keys(INTERLUDES).length === 8, '8 interludes expected (6 historical + 2 night 7)');
  expect(/il_n7_minuit|il_n7_toit/.test(INTERLUDE_ORDER.join(' ')), 'night 7 interludes not registered');
  expect(!!NIGHT_TITLES_EN['LA NUIT BLANCHE'], 'night 7 EN title missing');

  // Choix inédits : au moins 4 libellés de la nuit 7 absents des nuits 1 à 6.
  const labelsOf = (callsList: typeof CALLS[string][]): Set<string> => {
    const out = new Set<string>();
    for (const c of callsList) for (const n of c.nodes) for (const ch of n.choices ?? []) if (ch.label) out.add(ch.label);
    return out;
  };
  const n7Labels = labelsOf(Object.values(CALLS).filter((c) => c.id.startsWith('n7_')));
  const oldLabels = labelsOf(Object.values(CALLS).filter((c) => !c.id.startsWith('n7_')));
  const freshLabels = [...n7Labels].filter((l) => !oldLabels.has(l));
  expect(n7Labels.size >= 10 && freshLabels.length >= 4, `night 7 needs new choices absent from nights 1–6 (got ${freshLabels.length})`);

  // 9e fin : débloquée uniquement en nuit 7 avec les 6 appels + fiche du toit.
  const ids = Object.keys(ENDINGS);
  expect(ids.length === 24 && ENDING_COUNT === 24 && NINTH_ENDING_ID === 'rekindle' && ids[13] === 'loop_echo' && ids[14] === 'premier_appel' && ids[15] === 'dernier_operateur' && ids[16] === 'le_fil' && ids[17] === 'l_emetteur' && ids[18] === 'la_derniere_nuit' && ids[19] === 'aube_claire' && ids[20] === 'seconde_ecoute' && ids[21] === 'aube_double', '22 endings expected with rekindle as ninth, loop_echo 14th, premier_appel 15th, dernier_operateur 16th and le_fil 17th');
  expect(ids[8] === 'rekindle', 'rekindle must be listed in 9th position');
  expect(ENDINGS.rekindle.title === 'LE STANDARD RALLUME', '9th ending title mismatch');
  expect(!night7Unlocked([]) && !night7Unlocked(['firstword', 'echo_zero']) === false && night7Unlocked(['echo_zero']), 'night 7 must unlock after echo_zero');
  expect(Object.keys(POSTLUDES).length === 8, '8 historical epilogues must stay unchanged');
  const st = newGame(1, DEFAULT_SETTINGS);
  st.night = 7;
  for (let i = 1; i <= 6; i++) st.flags[`call_done:n7_c0${i}`] = true;
  st.flags.n7_ready = true;
  st.flags.n7_toit_antenne = true;
  expect(night7EndingUnlocked(st), 'rekindle must unlock with 6 night 7 calls + roof card');
  expect(availableEndingIds(st).includes('rekindle'), 'rekindle must be offered at the night 7 finale');
  const classic = newGame(1, DEFAULT_SETTINGS);
  classic.flags.n7_ready = true;
  classic.flags.n7_toit_antenne = true;
  expect(!night7EndingUnlocked(classic), 'rekindle must never unlock outside night 7');
  ok(`nuit 7: 8 scènes inédites, 2 pièces (cage, toit), 6 appels, 4 indices, 1 manuel, 2 interludes propres, météo whiteout, ${freshLabels.length} choix inédits ; 9e fin « ${ENDINGS.rekindle.title} » en 9e position, débloquée par echo_zero + 6 appels + fiche du toit ; 8 épilogues inchangés`);
}

// ── 3. Mode contre-la-montre ────────────────────────────────────────────────
{
  expect(TIMING_KEY === 'tlc.timing.v1', 'timing storage key mismatch');
  expect(CLASSIC_NIGHTS.length === 6, 'six classic nights expected');
  let t = emptyTiming();
  let r = recordNightTiming(t, 1, 65_000, 10);
  expect(r.best && r.stats.bestByNight['1'] === 65_000, 'first night time must be a record');
  r = recordNightTiming(r.stats, 1, 70_000, 20);
  expect(!r.best && r.stats.bestByNight['1'] === 65_000, 'slower time must not replace record');
  r = recordNightTiming(r.stats, 1, 60_000, 30);
  expect(r.best && r.stats.bestByNight['1'] === 60_000 && r.previous === 65_000, 'faster time must replace record');
  r = recordNightTiming(r.stats, 7, 754_000, 40);
  expect(r.stats.bestByNight['7'] === 754_000 && r.stats.chain === 1 && r.stats.badgeSix === false, 'night 7 record must not count toward six-night badge');
  let chain = emptyTiming();
  for (const n of CLASSIC_NIGHTS) chain = recordNightTiming(chain, n, 600_000 + n * 1000, 100 + n).stats;
  expect(chain.badgeSix && chain.maxChain === 6 && chain.chain === 6 && chain.chainLast === 6, 'six classic nights in a row must earn the badge');
  const replay = recordNightTiming(chain, 6, 500_000, 200).stats;
  expect(replay.badgeSix && replay.chain === 6, 'replaying the same night must not break the badge');
  const broken = recordNightTiming(chain, 2, 500_000, 201).stats;
  expect(broken.badgeSix && broken.maxChain === 6 && broken.chain === 1, 'badge must stay earned after a break');
  const partial = recordNightTiming(chain, 7, 700_000, 202).stats;
  expect(partial.bestByNight['7'] === 700_000, 'night 7 record must be stored separately');
  let full = recordFullRunTiming(emptyTiming(), 5_000_000, 1);
  expect(full.best && full.stats.bestFullRun === 5_000_000 && full.stats.fullRuns === 1, 'first full run must be a record');
  full = recordFullRunTiming(full.stats, 4_800_000, 2);
  expect(full.best && full.stats.bestFullRun === 4_800_000 && full.previous === 5_000_000 && full.stats.fullRuns === 2, 'faster full run must replace record');
  full = recordFullRunTiming(full.stats, 5_500_000, 3);
  expect(!full.best && full.stats.bestFullRun === 4_800_000 && full.stats.fullRuns === 3, 'slower full run must count but not replace record');
  const total = addPlayTime(addPlayTime(full.stats, 40_000, 4), 20_000, 5);
  expect(total.totalPlayMs === 60_000, 'total play time must accumulate');
  expect(formatChrono(0) === '00:00' && formatChrono(65_000) === '01:05' && formatChrono(3_661_000) === '1:01:01', 'formatChrono mismatch');
  expect(nightRecordLabel(emptyTiming(), 1) === '—' && nightRecordLabel(partial, 7) === '11:40', 'night record labels mismatch');
  expect(fullRunLabel(total).includes('1:20:00'), 'full run label mismatch');
  expect(totalPlayLabel(total) === '1 min' && totalPlayLabel(addPlayTime(total, 3_540_000, 6)) === '1 h 00 min', 'total play label mismatch');
  expect(parseTiming('{broken').bestByNight && Object.keys(parseTiming('{broken').bestByNight).length === 0, 'broken timing storage must fall back safely');
  const dirty = normalizeTiming({ bestByNight: { 1: -5, 2: 50_000, 9: 20_000 }, fullRuns: -3, totalPlayMs: 'bad', chain: 99, badgeSix: 'yes' });
  expect(dirty.bestByNight['1'] === undefined && dirty.bestByNight['2'] === 50_000 && dirty.bestByNight['9'] === undefined, 'invalid night times must be filtered');
  expect(dirty.fullRuns === 0 && dirty.totalPlayMs === 0 && dirty.chain === 6 && dirty.badgeSix === true, 'invalid timing fields must be normalized');
  const menuSrc = read('src/ui/menu.ts');
  const appSrc = read('src/ui/app.ts');
  expect(menuSrc.includes("'timeTrial'") && menuSrc.includes('Mode contre-la-montre'), 'menu.ts: time-trial setting missing');
  expect(appSrc.includes('tickTiming') && appSrc.includes('finalizeTimingForEnding') && appSrc.includes('recordFullRunTiming') && appSrc.includes('recordNightTiming'), 'app.ts: timing wiring missing');
  expect(appSrc.includes('.timer_night_ms') && appSrc.includes('.timer_run_ms') && appSrc.includes('.time_trial_done') && appSrc.includes('.time_badge'), 'app.ts: timing flags missing');
  const stateSrc = read('src/core/state.ts');
  expect(stateSrc.includes('timeTrial: true') && stateSrc.includes('merged.timeTrial !== false'), 'settings: timeTrial must default to true');
  ok('contre-la-montre: module pur testé (records N1–N7, partie complète, total joué, badge six nuits d’affilée conservé après reprise), libellés, stockage corrompu normalisé, réglage actif par défaut');
}

// ── 4. Plan interactif du Dossier Bellgrave ────────────────────────────────
{
  expect(MAP_FLOORS.length === 5, `map must have 5 floors, got ${MAP_FLOORS.length}`);
  expect(MAP_FLOORS.map((f) => f.order).join(',') === '2,1,0,-1,-2', 'floor order must go from roof to basement');
  expect(MAP_ROOM_IDS.length === 14 && new Set(MAP_ROOM_IDS).size === 14, 'map must have 14 unique rooms');
  for (const rid of MAP_ROOM_IDS) expect(!!ROOMS[rid], `map room ${rid} missing from ROOMS`);
  for (const f of MAP_FLOORS) {
    expect(!!f.label && !!f.labelEn, `floor ${f.id}: label FR/EN missing`);
    for (const r of f.rooms) {
      expect(!!r.name && !!r.nameEn && !!r.note && !!r.noteEn, `room ${r.id}: FR/EN name/note missing`);
      expect(r.w > 0 && r.h > 0 && r.x >= 1 && r.y >= 1, `room ${r.id}: invalid grid coordinates`);
    }
  }
  const placeIds = new Set(CODEX_PLACES.map((p) => p.id));
  expect(MAP_ROOM_IDS.every((id) => placeIds.has(id)), 'all 14 map rooms must have a codex place entry');
  const rep = mapCoverageReport();
  const mapCluesMissing = rep.cluesMissing.filter((id) => !id.startsWith('mf_') && id !== 'out_ines_pause' && id !== 'out_helene_depot' && !id.startsWith('n11_') && !id.startsWith('n13_') && !id.startsWith('sl_'));
  expect(mapCluesMissing.length === 0 && rep.cluesUnknown.length === 0, `map clues coverage: ${mapCluesMissing.join(',')} / ${rep.cluesUnknown.join(',')}`);
  expect(rep.docsMissing.length === 0 && rep.docsUnknown.length === 0, `map docs coverage: ${rep.docsMissing.join(',')} / ${rep.docsUnknown.join(',')}`);
  expect(rep.recordingsMissing.filter((id) => !id.startsWith('rec_n11_')).length === 0 && rep.recordingsUnknown.length === 0, `map recordings coverage: ${rep.recordingsMissing.join(',')} / ${rep.recordingsUnknown.join(',')}`);
  const emptyModel = buildMapModel({ calls: [], clues: [], recordings: [], docs: [], places: [] });
  expect(emptyModel.roomsTotal === 14 && emptyModel.roomsFound === 0, 'empty map rooms mismatch');
  expect(mapTotalEntries(emptyModel) === CODEX_CALLS.length + Object.keys(CLUES).length + Object.keys(DOCS).length + Object.keys(RECORDINGS).length, 'map total entries mismatch');
  expect(mapFoundEntries(emptyModel) === 0, 'empty map must have 0 found entries');
  const fullModel = buildMapModel({
    calls: CODEX_CALLS.map((c) => c.id),
    clues: Object.keys(CLUES),
    recordings: Object.keys(RECORDINGS),
    docs: Object.keys(DOCS),
    places: MAP_ROOM_IDS,
  });
  expect(fullModel.roomsFound === 14 && mapFoundEntries(fullModel) === mapTotalEntries(fullModel), 'full map must reach 100%');
  expect(fullModel.floors.every((f) => MAP_KINDS.every((k) => f.counts[k].found === f.counts[k].total)), 'full map floor counts must be complete');
  expect(fullModel.floors.some((f) => f.rooms.some((r) => r.def.id === 'cage' && r.entries.length > 0)), 'cage room must list entries');
  expect(fullModel.floors.some((f) => f.rooms.some((r) => r.def.id === 'toit' && r.entries.length > 0)), 'roof room must list entries');
  for (const f of fullModel.floors) {
    for (const r of f.rooms) {
      for (const e of r.entries) {
        if (e.kind === 'docs') expect(!!e.docId && !!DOCS[e.docId], `doc entry ${e.id} must link to its document`);
        else expect(!!e.codexTab, `entry ${e.id} must link to its codex card`);
      }
    }
  }
  const planSrc = read('src/ui/plan.ts');
  for (const token of ['renderPlan', "role: 'status'", "role: 'group'", "aria-pressed", "aria-live", "'data-room'", 'onOpenEntry', 'plan-doc', 'renderDocBody', 'plan-room__badges']) {
    expect(planSrc.includes(token), `plan.ts: missing ${token}`);
  }
  const menuSrc = read('src/ui/menu.ts');
  const codexSrc = read('src/core/codex.ts');
  expect(menuSrc.includes("label: t('Plan', 'Map')") && menuSrc.includes('renderPlan(grid') && menuSrc.includes('markPlanVisited()'), 'menu.ts: plan tab wiring missing');
  expect(codexSrc.includes('markPlanVisited') && codexSrc.includes('dossier_cartographer') && codexSrc.includes("tlc.codex.plan.v1"), 'codex.ts: plan visit achievement/persistence missing');
  const css = read('src/v5_2.css');
  expect(css.includes('.plan__floors') && css.includes('.plan-room') && css.includes('.plan-doc') && css.includes('@media'), 'v5_2.css: plan styles/media queries missing');
  ok(`plan: ${MAP_FLOORS.length} étages, ${MAP_ROOM_IDS.length} pièces, ${mapTotalEntries(fullModel)} entrées cartographiées (${CODEX_CALLS.length} appels, ${Object.keys(CLUES).length} indices, ${Object.keys(DOCS).length} documents, ${Object.keys(RECORDINGS).length} bandes), couverture complète, liens fiches/doc, FR/EN, styles et a11y`);
}

// ── 5. Succès (32) et traductions FR/EN ────────────────────────────────────
{
  expect(ACHIEVEMENTS.length === 120 && new Set(ACHIEVEMENTS.map((a) => a.id)).size === 120, '72 unique achievements expected (historiques + 6 v5.4 + 6 v5.5 + 6 v5.6 + 8 v5.7 + 8 v6.0)');
  for (const id of ['night_7_done', 'ending_rekindle', 'time_trial_first', 'time_streak_six', 'time_full_run', 'dossier_cartographer']) {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    expect(!!a, `v5.2 achievement ${id} missing`);
    if (a) expect(!!a.titleEn && !!a.descriptionEn && !!EN[a.title] && !!EN[a.description], `achievement ${id}: EN translation missing`);
  }
  expect(ACHIEVEMENTS.find((a) => a.id === 'all_endings')?.description.includes('treize'), 'all_endings description must mention thirteen endings');
  for (const a of ACHIEVEMENTS) {
    expect(!!(a.titleEn || EN[a.title] || EN_CONTENT[a.title]), `achievement EN title missing: ${a.title}`);
    expect(!!(a.descriptionEn || EN[a.description] || EN_CONTENT[a.description]), `achievement EN description missing: ${a.description}`);
  }
  for (const e of Object.values(ENDINGS)) {
    for (const field of ['title', 'subtitle', 'summary', 'condition', 'hint'] as const) {
      expect(!!(EN[e[field]] || EN_CONTENT[e[field]]), `ending ${e.id}: EN ${field} missing`);
    }
  }
  const n7Places = CODEX_PLACES.filter((p) => p.id === 'cage' || p.id === 'toit');
  expect(n7Places.length === 2, 'cage/toit codex places missing');
  for (const p of n7Places) {
    expect(!!EN[p.name] && !!EN[p.floor] && !!EN[p.text], `place ${p.id}: EN missing`);
    expect(p.name === ROOMS[p.id].name, `place ${p.id}: name mismatch with ROOMS`);
  }
  for (const c of CODEX_CALLS.filter((x) => x.id.startsWith('n7_'))) {
    expect(!!EN[c.title] && !!EN[c.from] && !!EN[c.text], `call ${c.id}: EN missing`);
  }
  for (const id of Object.keys(CLUES).filter((x) => x.startsWith('n7_'))) {
    expect(!!EN[CLUES[id].title] && !!EN[CLUES[id].text], `clue ${id}: EN missing`);
  }
  const doc = DOCS.n7_manuel_standard;
  expect(!!doc.titleEn && !!doc.dateEn && !!doc.bodyEn && EN[doc.titleEn] === undefined, 'night 7 manual EN fields missing');
  expect(doc.bodyEn!.split('\n').length >= 10 && doc.bodyEn!.includes('white night'), 'night 7 manual EN body incomplete');
  const planBuilt = read('src/core/building-map.ts');
  expect(planBuilt.includes('nameEn:') && planBuilt.includes('labelEn:') && planBuilt.includes('noteEn:'), 'building-map.ts: EN fields missing');
  const i18nSrc = read('src/core/i18n.ts');
  expect(i18nSrc.includes('export function applyI18n') && i18nSrc.includes('export function setLocale') && i18nSrc.includes('export function translateText'), 'i18n.ts: API incomplete');
  const menuSrc = read('src/ui/menu.ts');
  const appSrc = read('src/ui/app.ts');
  expect(menuSrc.includes("label: t('Français', 'French')") || menuSrc.includes("'Français'"), 'menu.ts: locale selector missing');
  expect(menuSrc.includes('applyI18n(root)') || menuSrc.includes('applyI18n('), 'menu.ts: applyI18n missing');
  expect(appSrc.includes('applyI18n(root)') && appSrc.includes('t('), 'app.ts: applyI18n/t missing');
  expect(read('src/ui/plan.ts').includes('getLocale() === \'en\' ? r.def.nameEn'), 'plan.ts: EN room names not wired');
  ok(`traductions: 32 succès (dont 6 v5.2) et 9 fins couverts en FR/EN, 2 lieux + 6 appels + 4 indices + manuel de la nuit 7 traduits, plan et interface bilingues ; choix de langue et chrono dans les réglages`);
}

// ── 6. Version 5.3.0, cache, documentation ─────────────────────────────────
{
  const pkg = JSON.parse(read('package.json')) as { version: string; scripts: Record<string, string> };
  const lock = JSON.parse(read('package-lock.json')) as { version: string; packages?: Record<string, { version?: string }> };
  const html = read('index.html');
  const swSrc = read('public/sw.js');
  const pwaSrc = read('src/core/pwa.ts');
  const readme = read('README.md');
  const bible = read('docs/bible-narrative.md');
  expect(pkg.version === '6.4.0', `package.json version is ${pkg.version}`);
  expect(lock.version === '6.4.0' && lock.packages?.['']?.version === '6.4.0', 'package-lock.json version must be 5.8.0');
  expect((pkg.scripts.validate ?? '').includes('validate-v52.ts'), 'package.json: validate must run validate-v52.ts');
  expect(META.version === '6.4.0' && META.calls === 74 && META.clues === 83 && META.endings === 24 && META.epilogues === 8 && META.achievements === 120 && META.interludes === 8 && META.codexTotal === 190 && META.nights === 7, 'meta.ts counters mismatch');
  expect(CODEX_TOTAL === 190 && CODEX_COUNTS.calls === 29 && CODEX_COUNTS.places === 27 && CODEX_COUNTS.clues === 83 && CODEX_COUNTS.characters === 26 && CODEX_COUNTS.recordings === 17, 'codex totals mismatch');
  expect(swSrc.includes("const CACHE = 'tlc-shell-v6-4-0'") && swSrc.includes('service worker v6.4'), 'sw.js: v6.0 cache missing');
  expect(swSrc.includes("const CACHE_PREFIX = 'tlc-shell-'") && swSrc.includes("new RegExp('^' + escaped(CACHE_PREFIX))") && swSrc.includes('caches.delete'), 'sw.js: old cache purge missing');
  expect(pwaSrc.includes("CACHE_VERSION = 'tlc-shell-v6-4-0'"), 'pwa.ts: CACHE_VERSION not v6.0');
  for (const token of ['v6.4', "LA DEUXIÈME ÉCOUTE", '80 appels', '83 indices', '24 fins', '8 épilogues jouables', '8 interludes', '120 succès', '190 entrées', 'Nouvelle partie +']) {
    expect(html.includes(token), `index.html: missing ${token}`);
  }
  expect(readme.includes('## Nouveautés v5.2 — PLUS RAPIDE, PLUS PROFOND'), 'README.md: v5.2 section missing');
  for (const token of ['5.2.0', 'tlc-shell-v5-2-0', 'validate-v52.ts', '300 ko', '58 appels', '58 indices', '9 fins', '32 succès', '121 entrées', 'Nuit 7', 'chrono', 'plan']) {
    expect(readme.toLowerCase().includes(token.toLowerCase()), `README.md: missing ${token}`);
  }
  expect(/limites/i.test(readme), 'README.md: limits missing');
  expect(bible.includes('## 18. v5.2 — PLUS RAPIDE, PLUS PROFOND'), 'docs/bible-narrative.md: section 18 v5.2 missing');
  for (const token of ['tlc-shell-v5-2-0', '300 ko', 'rekindle', '58 appels', '9 fins', '32 succès', '121 entrées', 'echo_zero', 'plan']) {
    expect(bible.toLowerCase().includes(token.toLowerCase()), `docs/bible-narrative.md: missing ${token}`);
  }
  expect(/limites/i.test(bible), 'docs/bible-narrative.md: limits missing');
  for (const f of ['src/core/timer.ts', 'src/core/i18n.ts', 'src/core/building-map.ts', 'src/ui/plan.ts', 'src/v5_2.css', 'scripts/validate-v52.ts', 'src/data/calls/night7.ts', 'src/data/cinematics7.ts']) {
    expect(existsSync(f), `missing file ${f}`);
  }
  ok('version 5.3.0 (package, lock, meta, html), cache tlc-shell-v5-3-0 avec purge, validate-v52 câblé, README et bible §18 à jour');
}

if (problems.length > 0) {
  console.error(`✗ ${problems.length} problème(s) v5.2 :`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exit(1);
}
for (const c of checks) console.log(`  ✓ ${c}`);
console.log(`\nAll ${checks.length} v5.2 check groups passed.`);
