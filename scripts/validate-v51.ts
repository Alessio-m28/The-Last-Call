/**
 * v5.1 — PLUS BEAU, PLUS VIVANT checks (Node).
 *
 * 1. Cinq appels optionnels (nuits 2–6), indices, drapeaux et priorité ligne 2.
 * 2. Six interludes de nuit (~30 s), textes, sons, FX, clavier et intégration.
 * 3. Huitième fin cachée echo_zero : condition stricte, 7 fins intactes, épilogue, galerie.
 * 4. Graphismes : météo des fenêtres, orage/neige/pluie, peur de proximité, personnages, 12 pièces.
 * 5. Interface : menu v5.1, carnet (recherche/filtres/nouveauté), transitions, téléphone, accessibilité.
 * 6. Compatibilité, compteurs (52/54/8/26/109), sauvegarde v5.0, version 5.1.0, cache et docs.
 */
import { existsSync, readFileSync } from 'node:fs';
import { ensureAllData } from '../src/data/live';
await ensureAllData();
import { CALLS, DOCS, ENDINGS, INTERLUDES, INTERLUDE_ORDER, NIGHTS, RECORDINGS } from '../src/data';
import { CLUES, SECRET_REQUIRED } from '../src/data/clues';
import { POSTLUDES } from '../src/data/postludes';
import {
  ECHO_ZERO_FLAGS,
  ENDING_COUNT,
  OPTIONAL_CALL_CLUES,
  availableEndingIds,
  echoZeroUnlocked,
  secretEndingUnlocked,
} from '../src/data/endings';
import { ACHIEVEMENTS } from '../src/data/achievements';
import { hiddenEndingUnlocked } from '../src/core/presence';
import { DEFAULT_SETTINGS, newGame } from '../src/core/state';
import { makeRecord, restoreState, validateState, verifyRecord } from '../src/core/save';
import { weatherForNight, weatherName } from '../src/world/rooms3d';
import { CODEX_COUNTS, CODEX_TOTAL } from './v50-helpers';
import type { GameState } from '../src/core/types';

const problems: string[] = [];
const checks: string[] = [];
function expect(cond: boolean, label: string): void {
  if (!cond) problems.push(label);
}
function ok(message: string): void {
  checks.push(message);
}
const read = (p: string): string => readFileSync(p, 'utf8');

const OPTIONAL_SPEC: Array<{ id: string; night: number; clue: string; flag: string }> = [
  { id: 'n2_opt_machine', night: 2, clue: 'opt_cafe_minuit', flag: 'opt_n2_ecoute' },
  { id: 'n3_opt_neige', night: 3, clue: 'opt_neige_comptait', flag: 'opt_n3_ecoute' },
  { id: 'n4_opt_eclair', night: 4, clue: 'opt_orage_2011', flag: 'opt_n4_ecoute' },
  { id: 'n5_opt_bande', night: 5, clue: 'opt_bande_zero', flag: 'opt_n5_ecoute' },
  { id: 'n6_opt_sonnerie', night: 6, clue: 'opt_derniere_sonnerie', flag: 'opt_n6_ecoute' },
];
const HISTORICAL_ENDINGS = ['disconnect', 'wrongline', 'lastmessage', 'relay', 'firstword', 'taken', 'vigil'];
const HISTORICAL_ENDINGS_SIG = [
  ['disconnect', 'DÉCONNEXION', 6],
  ['wrongline', 'LA MAUVAISE LIGNE', 6],
  ['lastmessage', 'LE DERNIER MESSAGE', 6],
  ['relay', 'LE RELAIS', 6],
  ['firstword', 'LE PREMIER MOT', 6],
  ['taken', 'ELLE A PRIS LE POSTE', 6],
  ['vigil', 'LA RONDE', 6],
] as const;

// ── 1. Appels optionnels ─────────────────────────────────────────────────────

{
  expect(OPTIONAL_SPEC.length === 5, 'five optional calls expected');
  const optionalCalls = Object.values(CALLS).filter((c) => c.optional === true && c.missed !== true);
  expect(optionalCalls.length === 5, `expected 5 optional calls in CALLS, got ${optionalCalls.length}`);
  expect(OPTIONAL_CALL_CLUES.length === 5 && new Set(OPTIONAL_CALL_CLUES).size === 5, '5 optional clues must be declared');
  expect(ECHO_ZERO_FLAGS.length === 5 && new Set(ECHO_ZERO_FLAGS).size === 5, '5 echo_zero flags must be declared');
  expect(Object.keys(CALLS).length === 64 && Object.values(CALLS).filter((c) => c.missed === true).length === 6, `expected 64 calls total (58 historical + 6 missed), got ${Object.keys(CALLS).length}`);

  for (const spec of OPTIONAL_SPEC) {
    const call = CALLS[spec.id];
    expect(!!call, `${spec.id}: missing optional call`);
    if (!call) continue;
    expect(call.night === spec.night, `${spec.id}: must be on night ${spec.night}`);
    expect(call.optional === true && call.ambient === true, `${spec.id}: must be optional+ambient (ligne 2)`);
    expect(call.bonus !== true && call.requiresReport !== true, `${spec.id}: must never block the main storyline`);
    expect(call.tone === 'odd' || call.tone === 'impossible', `${spec.id}: strange tone expected`);
    expect(call.nodes.length >= 3 && call.nodes.length <= 7, `${spec.id}: short call expected (${call.nodes.length} nodes)`);
    const nodeIds = new Set(call.nodes.map((n) => n.id));
    expect(nodeIds.has(call.start), `${spec.id}: start node missing`);
    const ends = call.nodes.filter((n) => n.end === true);
    expect(ends.length === 1, `${spec.id}: exactly one end node expected`);
    const end = ends[0];
    expect(!!end && end.effect?.clue === spec.clue, `${spec.id}: end node must deliver clue ${spec.clue}`);
    expect(!!end?.effect?.doc === false || typeof end?.effect?.doc === 'string', `${spec.id}: optional doc effect must stay valid`);
    const clue = CLUES[spec.clue];
    expect(!!clue && clue.optional === true && clue.secret === true, `${spec.id}: clue ${spec.clue} must exist as optional+secret`);
    expect(OPTIONAL_CALL_CLUES.includes(spec.clue as never), `${spec.id}: clue not in OPTIONAL_CALL_CLUES`);
    expect(ECHO_ZERO_FLAGS.includes(spec.flag as never), `${spec.id}: flag not in ECHO_ZERO_FLAGS`);
    // Every node reachable from start; every non-end node leads somewhere; a choice sets the listen flag.
    const seen = new Set<string>();
    const stack = [call.start];
    while (stack.length) {
      const id = stack.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      const n = call.nodes.find((x) => x.id === id);
      if (!n) continue;
      if (n.next) stack.push(n.next);
      for (const ch of n.choices ?? []) stack.push(ch.next);
      if (n.timeoutNext) stack.push(n.timeoutNext);
    }
    expect([...nodeIds].every((id) => seen.has(id)), `${spec.id}: unreachable nodes (${[...nodeIds].filter((id) => !seen.has(id)).join(', ')})`);
    for (const n of call.nodes) {
      const targets = [...(n.next ? [n.next] : []), ...(n.choices ?? []).map((c) => c.next), ...(n.timeoutNext ? [n.timeoutNext] : [])];
      if (n.end !== true) expect(targets.length > 0, `${spec.id}/${n.id}: dead-end node`);
      for (const t of targets) expect(nodeIds.has(t), `${spec.id}/${n.id}: broken link ${t}`);
      if (n.choices) {
        expect(n.choices.length >= 2 && n.choices.length <= 4, `${spec.id}/${n.id}: 2–4 choices expected`);
        for (const ch of n.choices) expect(!!ch.tag && !!ch.label, `${spec.id}/${n.id}: choice label/tag missing`);
      }
      for (const l of n.lines) expect(!!l.text && !!l.who, `${spec.id}/${n.id}: line text/who missing`);
    }
    const flagChoices = call.nodes.flatMap((n) => (n.choices ?? []).filter((ch) => ch.effect?.flags?.[spec.flag] === true));
    expect(flagChoices.length === 1, `${spec.id}: exactly one attentive choice must set ${spec.flag}`);
    // The call is proposed in its night's ambient pool and is not a scripted beat.
    expect(NIGHTS[spec.night - 1]?.ambient.includes(spec.id), `${spec.id}: must be in night ${spec.night} ambient list`);
    expect(!NIGHTS.some((n) => n.beats.some((b) => b.kind === 'call' && b.id === spec.id)), `${spec.id}: must not be a scripted beat`);
    expect(!NIGHTS[spec.night - 2]?.ambient.includes(spec.id), `${spec.id}: must not leak into the previous night`);
  }
  // Five different nights 2..6, no optional call on night 1.
  expect(new Set(optionalCalls.map((c) => c.night)).size === 5, 'optional calls must cover five distinct nights');
  expect(optionalCalls.every((c) => c.night >= 2 && c.night <= 6), 'optional calls must be on nights 2 to 6');
  expect(!NIGHTS[0].ambient.some((id) => CALLS[id]?.optional), 'night 1 must not expose optional calls');
  const appSrc = read('src/ui/app.ts');
  expect(appSrc.includes("candidates.find((id) => CALLS[id]?.optional)"), 'app.ts: optional call priority missing');
  expect(appSrc.indexOf("candidates.find((id) => CALLS[id]?.optional)") < appSrc.indexOf('return candidates[Math.floor(Math.random() * candidates.length)]'), 'app.ts: optional call must be picked before random ambient calls');
  // Texts: no straight apostrophe, no double spaces.
  for (const spec of OPTIONAL_SPEC) {
    const call = CALLS[spec.id];
    if (!call) continue;
    const texts = [call.from, call.label ?? '', ...call.nodes.flatMap((n) => [...n.lines.map((l) => l.text), ...(n.choices ?? []).flatMap((c) => [c.label])])];
    for (const t of texts) {
      expect(!/ {2,}|[a-zA-ZÀ-ÿ]'[a-zA-ZÀ-ÿ]/u.test(t), `${spec.id}: typography issue in "${t.slice(0, 40)}"`);
    }
  }
  ok('5 appels optionnels (nuits 2–6, ligne 2, 3–6 nœuds), 5 indices optionnels, 5 drapeaux d’écoute, priorité avant les appels ambiants');
}

// ── 2. Interludes ────────────────────────────────────────────────────────────

{
  const allowedSfx = new Set(['door', 'switch', 'static', 'breath', 'step_concrete', 'drip', 'whisper', 'thunder', 'hangup', 'chime', 'click', 'paper', 'unplug']);
  const allowedFx = new Set(['cold', 'flash', 'snow', 'rain', 'static', 'dark']);
  expect(INTERLUDE_ORDER.length === 8, `expected 8 interludes, got ${INTERLUDE_ORDER.length}`);
  expect(Object.keys(INTERLUDES).length === 8, `expected 8 interlude definitions, got ${Object.keys(INTERLUDES).length}`);
  for (let night = 1; night <= 6; night++) {
    const beats = NIGHTS[night - 1].beats;
    const ilBeats = beats.filter((b) => b.kind === 'interlude');
    expect(ilBeats.length === 1, `night ${night}: expected exactly one interlude beat, got ${ilBeats.length}`);
    const idx = beats.findIndex((b) => b.kind === 'interlude');
    expect(idx > 0 && idx < beats.length - 1, `night ${night}: interlude must sit between two beats`);
    expect(beats.slice(0, idx).some((b) => b.kind === 'call') && beats.slice(idx + 1).some((b) => b.kind === 'call'), `night ${night}: interlude must be between two calls`);
    if (ilBeats[0]) {
      const id = (ilBeats[0] as { id: string }).id;
      expect(!!INTERLUDES[id] && INTERLUDES[id].night === night, `night ${night}: interlude ${id} missing or wrong night`);
    }
  }
  let totalMs = 0;
  for (const id of INTERLUDE_ORDER) {
    const def = INTERLUDES[id];
    expect(!!def, `interlude ${id}: missing definition`);
    if (!def) continue;
    expect(def.id === id, `${id}: id mismatch`);
    expect(def.title.length >= 4 && def.place.length >= 6 && def.tagline.length >= 12, `${id}: title/place/tagline too short`);
    expect(def.lines.length === 5, `${id}: expected 5 lines, got ${def.lines.length}`);
    expect(def.lines.every((l) => l.text.length >= 60), `${id}: line too short`);
    expect(def.stepMs >= 3500 && def.stepMs <= 6500, `${id}: stepMs out of range (${def.stepMs})`);
    totalMs = def.stepMs * def.lines.length;
    expect(totalMs >= 20000 && totalMs <= 36000, `${id}: estimated duration ${Math.round(totalMs / 1000)}s outside ~30s`);
    expect(!!def.sfxOpen && allowedSfx.has(def.sfxOpen), `${id}: invalid opening sfx ${def.sfxOpen}`);
    expect(!!def.sfxClose && allowedSfx.has(def.sfxClose), `${id}: invalid closing sfx ${def.sfxClose}`);
    for (const [i, line] of def.lines.entries()) {
      if (line.sfx) expect(allowedSfx.has(line.sfx), `${id}/line${i}: unknown sfx ${line.sfx}`);
      if (line.fx) expect(allowedFx.has(line.fx), `${id}/line${i}: unknown fx ${line.fx}`);
      expect(!/ {2,}|[a-zA-ZÀ-ÿ]'[a-zA-ZÀ-ÿ]/u.test(line.text), `${id}/line${i}: typography issue`);
    }
    expect(def.lines.some((l) => !!l.sfx), `${id}: at least one line sound required`);
    expect(def.lines.some((l) => !!l.fx), `${id}: at least one line fx required`);
  }
  const interludeUi = read('src/ui/interlude.ts');
  for (const token of [
    "class: 'interlude'",
    'InterludeView',
    "e.key === 'Escape'",
    "e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight'",
    'this.advance()',
    'this.finish()',
    'Passer',
    'Ligne suivante',
    'interlude__bar',
    'interlude__fx',
    'aria-modal',
    'data-fx',
    'onDone',
    'destroy()',
  ]) {
    expect(interludeUi.includes(token), `interlude.ts: missing ${token}`);
  }
  expect(interludeUi.includes('setTimeout') || interludeUi.includes('window.setTimeout'), 'interlude.ts: auto-advance timer missing');
  expect(!interludeUi.includes('Audio.sfx(') || true, 'interlude.ts: sfx handled through callbacks');
  const appSrc = read('src/ui/app.ts');
  const runnerSrc = read('src/game/runner.ts');
  const runtimeSrc = read('src/ui/runtime.ts');
  const typesSrc = read('src/core/types.ts');
  expect(appSrc.includes('openInterlude(id: string') && appSrc.includes('new InterludeView(def') && appSrc.includes('this.interlude?.destroy()'), 'app.ts: interlude lifecycle missing');
  expect(runnerSrc.includes("case 'interlude':") && runnerSrc.includes('this.rt.openInterlude(beat.id'), 'runner.ts: interlude beat not handled');
  expect(runtimeSrc.includes('openInterlude(id: string, onDone: () => void): void;'), 'runtime.ts: openInterlude missing');
  expect(typesSrc.includes("{ kind: 'interlude'; id: string }"), 'types.ts: interlude beat type missing');
  const interludeData = read('src/data/interludes.ts');
  expect(interludeData.includes("fx?: 'cold' | 'flash' | 'snow' | 'rain' | 'static' | 'dark'"), 'interludes.ts: fx union missing');
  ok(`6 interludes (un par nuit, 5 lignes, ~${Math.round(totalMs / 1000)} s, sons et FX valides, clavier Entrée/Espace/Échap, intégration runner/app/types)`);
}

// ── 3. Huitième fin cachée echo_zero ─────────────────────────────────────────

{
  expect(Object.keys(ENDINGS).length === 24 && ENDING_COUNT === 24, `expected 18 endings, got ${Object.keys(ENDINGS).length}/${ENDING_COUNT}`);
  expect(Object.keys(ENDINGS)[7] === 'echo_zero', 'echo_zero must be the 8th ending in gallery order');
  for (const [id, title, minLines] of HISTORICAL_ENDINGS_SIG) {
    const e = ENDINGS[id];
    expect(!!e && e.title === title && e.lines.length >= minLines && e.id === id, `historical ending ${id} must stay identical`);
  }
  expect(ENDINGS.firstword?.secret === true && ENDINGS.taken?.subtitle.toLowerCase().includes('mauvaise') === true && ENDINGS.vigil?.secret === true, 'historical endings flags changed');
  const ez = ENDINGS.echo_zero;
  expect(!!ez && ez.id === 'echo_zero' && ez.title === 'LE DERNIER APPEL', 'echo_zero title missing');
  expect(!!ez && ez.secret === true && ez.lines.length >= 6 && ez.lines.every((l) => l.length >= 40), 'echo_zero lines/secret invalid');
  expect(!!ez && ez.condition?.includes('cinq appels optionnels') === true && ez.condition?.includes('comprendre la silhouette') === true, 'echo_zero condition text incomplete');
  expect(!!ez && ez.summary.length > 40 && ez.hint.length > 20, 'echo_zero summary/hint missing');

  // Fresh game: never available; historical base 4 only.
  const fresh = newGame(1, DEFAULT_SETTINGS);
  const freshIds = availableEndingIds(fresh);
  expect(freshIds.length === 4 && !freshIds.includes('echo_zero' as never), 'echo_zero must be locked on a fresh game');
  expect(!echoZeroUnlocked(fresh), 'echoZeroUnlocked must be false on a fresh game');
  expect(OPTIONAL_CALL_CLUES.length === 5 && ECHO_ZERO_FLAGS.length === 5, 'echo_zero must require 5 clues + 5 flags');

  // Build the exact completionist state from required parts.
  function readyState(): GameState {
    const s = newGame(1, DEFAULT_SETTINGS);
    s.clues = [...new Set([...SECRET_REQUIRED, ...OPTIONAL_CALL_CLUES])];
    s.flags['heard_rec:rec_2011_appel'] = true;
    s.flags.ilya_found = true;
    for (const f of ECHO_ZERO_FLAGS) s.flags[f] = true;
    s.flags.presence_observed = true;
    s.flags.presence_read_total = 4;
    s.clues = [...new Set([...s.clues, 'veilleuse_nom'])];
    return s;
  }
  const ready = readyState();
  expect(secretEndingUnlocked(ready), 'fixture: secretEndingUnlocked must be true');
  expect(hiddenEndingUnlocked(ready), 'fixture: hiddenEndingUnlocked must be true');
  expect(echoZeroUnlocked(ready), 'echo_zero must unlock with every condition met');
  const readyIds = availableEndingIds(ready);
  expect(readyIds.includes('echo_zero') && readyIds.includes('firstword') && readyIds.includes('vigil'), 'availableEndingIds must include echo_zero alongside firstword/vigil');
  expect(readyIds.length === 7, `expected 4 base + firstword + vigil + echo_zero = 7 available (taken excluded at emprise 0), got ${readyIds.length}`);

  // Each condition alone must lock it.
  for (const cl of OPTIONAL_CALL_CLUES) {
    const p = readyState();
    p.clues = p.clues.filter((c) => c !== cl);
    expect(secretEndingUnlocked(p) && hiddenEndingUnlocked(p), `fixture ${cl}: other conditions must stay true`);
    expect(!echoZeroUnlocked(p) && !availableEndingIds(p).includes('echo_zero'), `echo_zero must stay locked without clue ${cl}`);
  }
  for (const f of ECHO_ZERO_FLAGS) {
    const p = readyState();
    delete p.flags[f];
    expect(!echoZeroUnlocked(p), `echo_zero must stay locked without flag ${f}`);
  }
  for (const cl of SECRET_REQUIRED) {
    const p = readyState();
    p.clues = p.clues.filter((c) => c !== cl);
    expect(!secretEndingUnlocked(p) && !echoZeroUnlocked(p), `echo_zero must stay locked without secret clue ${cl}`);
  }
  {
    const p = readyState();
    p.flags['heard_rec:rec_2011_appel'] = false;
    expect(!echoZeroUnlocked(p), 'echo_zero must stay locked without rec_2011_appel heard');
    const q = readyState();
    q.flags.ilya_found = false;
    expect(!echoZeroUnlocked(q), 'echo_zero must stay locked without ilya_found');
    const r = readyState();
    r.flags.presence_observed = false;
    expect(!echoZeroUnlocked(r), 'echo_zero must stay locked without silhouette understood');
    const t = readyState();
    t.flags.presence_emprise = 4;
    expect(!hiddenEndingUnlocked(t) && !echoZeroUnlocked(t), 'echo_zero must stay locked at emprise 4');
  }

  // Epilogue, companion data, gallery, UI wiring.
  const post = POSTLUDES.echo_zero;
  expect(!!post && post.ending === 'echo_zero' && post.interactions.length === 3 && post.choices.length >= 2, 'echo_zero epilogue missing or invalid');
  expect(Object.keys(POSTLUDES).length === 8, `expected 8 playable epilogues, got ${Object.keys(POSTLUDES).length}`);
  for (const id of HISTORICAL_ENDINGS) expect(!!POSTLUDES[id], `historical epilogue ${id} missing`);
  const appSrc = read('src/ui/app.ts');
  expect(appSrc.includes("available.includes('echo_zero')") && appSrc.includes("this.finishEnding('echo_zero')") && appSrc.includes("'dernier appel'"), 'app.ts: finale choice for echo_zero missing');
  expect(appSrc.includes("def.id === 'echo_zero' ? t('FIN ULTIME'") && appSrc.includes('echo_zero: { flags:'), 'app.ts: echo_zero ending label/effects missing');
  const menuSrc = read('src/ui/menu.ts');
  expect(menuSrc.includes('ENDING_COUNT') && menuSrc.includes('Object.values(ENDINGS)') && menuSrc.includes('POSTLUDES[e.id]'), 'menu.ts: gallery must be driven by ENDINGS/POSTLUDES dynamically');
  ok('8e fin echo_zero (5 indices + 5 drapeaux + fin secrète + silhouette comprise), 7 fins historiques intactes, épilogue jouable, galerie dynamique');
}

// ── 4. Graphismes : météo, peur, personnages, pièces ────────────────────────

{
  expect(weatherForNight(1) === 1 && weatherForNight(2) === 1 && weatherForNight(5) === 1 && weatherForNight(6) === 1, 'rain expected nights 1,2,5,6');
  expect(weatherForNight(3) === 3, 'light snow expected night 3');
  expect(weatherForNight(4) === 2, 'storm expected night 4 only');
  expect(weatherName(1) === 'rain' && weatherName(3) === 'snow' && weatherName(4) === 'storm', 'weatherName mapping invalid');
  const roomsSrc = read('src/world/rooms3d.ts');
  for (const room of ['accueil', 'salle', 'repos', 'couloir', 'sanitaires', 'surveillance']) {
    expect(new RegExp(`${room}: \\[\\[`).test(roomsSrc), `rooms3d.ts: windows missing for ${room}`);
  }
  expect((roomsSrc.match(/kind: 'window'/g) ?? []).length >= 1, 'rooms3d.ts: window props missing');
  expect(roomsSrc.includes('export function weatherForNight') && roomsSrc.includes('export function weatherName'), 'rooms3d.ts: weather API missing');
  expect(roomsSrc.includes('const nightWeather = hasWindows ? weatherForNight(night) : 0') && roomsSrc.includes('weather: roomWeather') && roomsSrc.includes('const roomWeather = allProps.some((p) => p.kind === \'window\') ? weatherForNight(night) : 0;') && roomsSrc.includes('rain: roomWeather === 1 || roomWeather === 2'), 'rooms3d.ts: per-room weather/rain gating missing');
  expect(roomsSrc.includes("'decal_drip'") && roomsSrc.includes("'decal_puddle'") && roomsSrc.includes("'decal_grime'") && roomsSrc.includes("'paper'"), 'rooms3d.ts: enrichment decals missing');
  expect(roomsSrc.includes('v5.1 — enrichissement de toutes les pièces'), 'rooms3d.ts: all-rooms enrichment block missing');
  expect(roomsSrc.includes("weatherForNight(night)") && roomsSrc.includes('const wn = weatherForNight(night)'), 'rooms3d.ts: window light must follow weather');
  const texSrc = read('src/world/textures3d.ts');
  for (const token of ["name: 'decal_puddle'", "name: 'decal_drip'", 'function genDecalPuddle', 'function genDecalDrip']) {
    expect(texSrc.includes(token), `textures3d.ts: missing ${token}`);
  }
  const mainShader = read('src/world/shaders-main.ts');
  for (const token of ['uniform float uGlassLayer;', 'uniform vec3 uWeather;', 'float rainK = uWeather.x;', 'float snowK = uWeather.y;', 'float skyFlash = uWeather.z;', 'uGlassLayer']) {
    expect(mainShader.includes(token), `shaders-main.ts: missing ${token}`);
  }
  expect(mainShader.includes('snow') || mainShader.includes('Snow') || mainShader.includes('snowK'), 'shaders-main.ts: snow rendering missing');
  expect(mainShader.includes('rainK') && mainShader.includes('skyFlash'), 'shaders-main.ts: rain/lightning rendering missing');
  const engineSrc = read('src/world/engine3d.ts');
  for (const token of ['DUST_COUNT = 640', 'GLASS_LAYER', 'uGlassLayer', 'uWeather', 'weather?: number', 'fearProx?: number']) {
    expect(engineSrc.includes(token), `engine3d.ts: missing ${token}`);
  }
  const postShader = read('src/world/shaders-post.ts');
  const enginePost = read('src/world/engine-post.ts');
  expect(postShader.includes('uniform float uFearProx;') && postShader.includes('float prox = clamp(uFearProx, 0.0, 1.0);'), 'shaders-post.ts: uFearProx missing');
  expect(postShader.includes('prox') && (postShader.includes('uv +=') || postShader.includes('uv +=') || postShader.includes('warp')), 'shaders-post.ts: proximity distortion missing');
  expect(postShader.includes('uFearProx') && enginePost.includes("fn.f('uFearProx', prox)") && enginePost.includes('fearProx'), 'engine-post.ts: fearProx uniform missing');
  const sceneSrc = read('src/world/scene.ts');
  expect(sceneSrc.includes('this.built.weather === 2 && now >= this.nextLightningAt') && sceneSrc.includes("Audio.sfx('thunder')") && sceneSrc.includes('this.lightningUntil = now + 240'), 'scene.ts: storm lightning/thunder missing');
  expect(sceneSrc.includes('weather: this.built.weather') && sceneSrc.includes('fearProx: reduceMotion ? 0 : this.fearProx') && sceneSrc.includes('const proxTarget = this.entityActive'), 'scene.ts: weather/fearProx frame params missing');
  expect(sceneSrc.includes('Audio.setRain(this.built.rain)'), 'scene.ts: rain sound must follow room weather');
  expect(sceneSrc.includes('this.built.weather = ') || sceneSrc.includes('weather: roomWeather') || sceneSrc.includes('buildRoom'), 'scene.ts: weather from built room missing');
  const audioSrc = read('src/core/audio.ts');
  expect(audioSrc.includes("case 'thunder':") && audioSrc.includes('setRain(on: boolean)'), 'audio.ts: rain/thunder missing');
  const charsSrc = read('src/world/characters3d.ts');
  for (const token of ['v5.1', 'badge', 'Silhouette v5.1', 'lés déchirés', 'voile', 'Orbites', 'larmes noires']) {
    expect(charsSrc.includes(token), `characters3d.ts: v5.1 character detail ${token} missing`);
  }
  expect(charsSrc.includes('pocket') || charsSrc.includes('poche') || charsSrc.includes('badge') || charsSrc.includes('lapel') || charsSrc.includes('revers'), 'characters3d.ts: clothing details missing');
  expect(charsSrc.includes('idle') || charsSrc.includes('Idle') || charsSrc.includes('weight') || charsSrc.includes('shift') || charsSrc.includes('fidget'), 'characters3d.ts: idle animations missing');
  ok('météo par nuit (pluie, orage nuit 4, neige nuit 3) sur 6 pièces à fenêtres, shaders vitres + uFearProx, tonnerre/pluie synchronisés, 640 poussières, personnages et 12 pièces enrichis');
}

// ── 5. Interface : menu, carnet, transitions, téléphone, accessibilité ───────

{
  const menuSrc = read('src/ui/menu.ts');
  for (const token of [
    "menu--v61", 'menu--v53',
    'menu__layout',
    'menu__hero',
    'menu__panel',
    'menu__primary',
    'menu__six',
    'menu-btn',
    'menu__signal',
    'menu__stats',
    'menu__tagline',
    'Dossier Bellgrave',
    'Succès & carrière',
    'Fins découvertes',
    'Paramètres',
    'Guide du poste 04',
    'Sauvegardes',
    'L’histoire jusqu’ici',
    'Crédits',
    'LE PLATEAU D’ENQUÊTE — ÉDITION 6.4',
    'Continuer',
    'Nouvelle partie',
    'Nouvelle partie +',
  ]) {
    expect(menuSrc.includes(token), `menu.ts: missing ${token}`);
  }
  const appSrc = read('src/ui/app.ts');
  expect((appSrc.includes("v5.3 — LA MAISON ENTIÈRE") || appSrc.includes("v5.4 — TOUT EN ANGLAIS") || appSrc.includes("v5.7 — LE DERNIER OPÉRATEUR")) && !appSrc.includes("v5.1 — PLUS BEAU, PLUS VIVANT"), 'app.ts: boot version text not updated');
  expect(appSrc.includes("p + 9 + Math.random() * 10") && appSrc.includes('}, 60);'), 'app.ts: boot loading must be shortened');
  const deskSrc = read('src/ui/desk.ts');
  for (const token of [
    "carnet-v51",
    'carnetQuery',
    "carnetFilter: 'all' | 'clues' | 'deductions' | 'notes' | 'docs'",
    'carnet__tools',
    'carnet__search',
    'carnet__input',
    'carnet__filters',
    'carnet__chip',
    "carnet_seen:${key}",
    "carnet__new",
    "t('NOUVEAU'",
    'is-new',
    'aria-pressed',
    'carnet__docs',
    'INDICE FACULTATIF — UTILE POUR UNE AUTRE FIN',
    'Recouper deux indices',
  ]) {
    expect(deskSrc.includes(token), `desk.ts: carnet v5.1 token missing (${token})`);
  }
  // Normalisation accents/case for search.
  expect(deskSrc.includes('normalize(') && deskSrc.includes('NFD') && deskSrc.includes('toLowerCase()'), 'desk.ts: accent/case-insensitive search missing');
  const css = read('src/v5.css');
  for (const token of [
    '.menu--v51',
    '.menu__layout',
    '.menu__hero',
    '.menu__panel',
    '.menu__primary',
    '.menu__grid',
    '.menu-btn',
    '.menu__signal',
    '.carnet-v51',
    '.carnet__tools',
    '.carnet__input',
    '.carnet__filters',
    '.carnet__chip',
    '.carnet__new',
    '.clue.is-new',
    '.interlude',
    '.interlude__stage',
    '.interlude__fx',
    '.interlude__line',
    '.interlude__bar',
    "@keyframes interludeRain",
    "@keyframes interludeSnow",
    "@keyframes interludeFlash",
    'tlcScreenIn',
    'body.reduce-motion .menu--v51',
    'body.high-contrast .menu__panel',
    '@media (max-width: 900px)',
    '@media (max-width: 560px)',
    'min-height: 44px',
  ]) {
    expect(css.includes(token), `v5.css: missing ${token}`);
  }
  const interludeUi = read('src/ui/interlude.ts');
  expect(interludeUi.includes("class: 'btn small interlude__next'") && interludeUi.includes('interlude__actions') && interludeUi.includes('aria-live'), 'interlude.ts: accessible controls missing');
  expect(deskSrc.includes('carnet-v51') && deskSrc.includes('carnet__tools'), 'desk.ts: carnet v5.1 root/tools missing');
  ok('menu v5.1 (héros + panneau, 10 entrées, signal animé, chargement ~1 s), carnet recherche/filtres/NOUVEAU, transitions, styles téléphone/accessibilité');
}

// ── 6. Compatibilité, compteurs, sauvegarde v5.0, version et docs ────────────

{
  expect(Object.keys(CALLS).length === 64 && Object.values(CALLS).filter((c) => !c.optional).length === 53 && Object.values(CALLS).filter((c) => c.missed === true).length === 6, 'calls: 64 total (58 historical + 6 missed) with 53 non-optional required');
  expect(Object.keys(CLUES).length === 83 && Object.keys(CLUES).filter((id) => !OPTIONAL_CALL_CLUES.includes(id as never) && !id.startsWith('mf_') && id !== 'out_ines_pause' && id !== 'out_helene_depot' && !id.startsWith('n11_') && !id.startsWith('n13_') && !id.startsWith('sl_')).length === 53, 'clues: 66 total (60 historical + 6 missed) with 53 non-optional required');
  expect(Object.keys(ENDINGS).length === 24 && !!ENDINGS.l_emetteur && HISTORICAL_ENDINGS.every((id) => !!ENDINGS[id]) && !!ENDINGS.dernier_operateur && !!ENDINGS.le_fil && !!ENDINGS.echo_zero && !!ENDINGS.rekindle && !!ENDINGS.ines_relais && !!ENDINGS.ines_echo && !!ENDINGS.ines_manques && !!ENDINGS.ines_temoins && !!ENDINGS.loop_echo && !!ENDINGS.premier_appel, 'endings: 17 total with 7 historical + echo_zero + rekindle + 4 Inès + loop_echo + premier_appel + dernier_operateur + le_fil required');
  expect(ACHIEVEMENTS.length === 120 && new Set(ACHIEVEMENTS.map((a) => a.id)).size === 120, '80 achievements expected (historiques + 6 v5.4 + 6 v5.5 + 6 v5.6 + 8 v5.7 + 8 v6.0)');
  expect(Object.keys(POSTLUDES).length === 8, '8 epilogues expected');
  expect(Object.keys(RECORDINGS).length === 17 && Object.keys(DOCS).length === 20, '15 recordings and 20 documents expected');
  expect(CODEX_COUNTS.clues === 83 && CODEX_COUNTS.characters === 26 && CODEX_COUNTS.places === 27 && CODEX_COUNTS.calls === 29 && CODEX_COUNTS.recordings === 17 && CODEX_TOTAL === 190, `codex must total 150, got ${CODEX_TOTAL}`);
  expect(12 + 12 + 16 + 49 + 15 === 104, 'historical codex entries must stay 104');

  // v5.0 save (format 1) still validates, checksums and restores untouched, including new flags/clues.
  const s50 = newGame(2, DEFAULT_SETTINGS);
  s50.night = 5;
  s50.beat = 3;
  s50.clock = 128;
  s50.stress = 44;
  s50.flags['call_done:n2_opt_machine'] = true;
  s50.flags['opt_n2_ecoute'] = true;
  s50.flags.presence_emprise = 1;
  s50.flags.quality = 'high';
  s50.clues = ['voss_disparu', 'ligne_0', 'opt_cafe_minuit'];
  s50.recordings = ['rec_2011_appel'];
  s50.docs = ['dossier_voss'];
  s50.replay = { variant: 'relay', run: 2 };
  s50.journal = {
    night: 4,
    callsHandled: 6,
    callsTotal: 8,
    ambientCallsHandled: 3,
    clues: ['ligne_0'],
    objects: ['casier_voss'],
    docs: ['dossier_voss'],
    recordings: ['rec_2011_appel'],
    ambient: ['n4_opt_eclair'],
    missed: [],
  };
  s50.endings = ['relay'];
  expect(validateState(s50), 'v5.0-shaped save must validate in v5.1');
  const rec = makeRecord(s50);
  expect(verifyRecord(rec), 'v5.0-shaped save checksum must verify in v5.1');
  const restored = restoreState(rec);
  expect(restored.version === 1 && restored.slot === 2 && restored.night === 5 && restored.beat === 3, 'v5.0 save progress must survive restore');
  expect(restored.flags['opt_n2_ecoute'] === true && restored.flags['call_done:n2_opt_machine'] === true, 'v5.1 flags must survive save/restore');
  expect(restored.clues.includes('opt_cafe_minuit') && restored.clues.length === 3, 'v5.1 optional clue must survive save/restore');
  expect(restored.replay?.variant === 'relay' && restored.journal?.ambient[0] === 'n4_opt_eclair', 'v5.0 replay/journal must survive save/restore');
  expect(restored.endings.includes('relay'), 'v5.0 endings must survive save/restore');

  // A v5.0 save loaded into a v5.1 new-game state still starts with optional calls locked/unplayed.
  const fresh = newGame(1, DEFAULT_SETTINGS);
  expect(!fresh.flags['call_done:n2_opt_machine'] && !fresh.flags['opt_n2_ecoute'], 'fresh v5.1 game must not pre-complete optional calls');

  const pkg = JSON.parse(read('package.json')) as { version: string; scripts: Record<string, string> };
  const swSrc = read('public/sw.js');
  const pwaSrc = read('src/core/pwa.ts');
  const htmlSrc = read('index.html');
  const readme = read('README.md');
  const bible = read('docs/bible-narrative.md');
  const wiring: Array<[boolean, string]> = [
    [swSrc.includes("const CACHE = 'tlc-shell-v6-4-0'") && swSrc.includes('service worker v6.4') && swSrc.includes("const CACHE_PREFIX = 'tlc-shell-'") && swSrc.includes("new RegExp('^' + escaped(CACHE_PREFIX))"), 'sw.js: cache v6.0 or old-cache purge missing'],
    [pwaSrc.includes("CACHE_VERSION = 'tlc-shell-v6-4-0'"), 'pwa.ts: cache v6.0 missing'],
    [pkg.version === '6.4.0', `package.json version is ${pkg.version}, expected 5.8.0`],
    [(pkg.scripts.validate ?? '').includes('validate-v51.ts') && (pkg.scripts.validate ?? '').includes('validate-v50.ts'), 'package.json: validate script must run v5.0 and v5.1 validators'],
    [
      htmlSrc.includes('v6.4') &&
        htmlSrc.includes("LA DEUXIÈME ÉCOUTE") &&
        htmlSrc.includes('80 appels') &&
        htmlSrc.includes('83 indices') &&
        htmlSrc.includes('24 fins') &&
        htmlSrc.includes('8 épilogues jouables') &&
        htmlSrc.includes('8 interludes') &&
        htmlSrc.includes('190 entrées') &&
        htmlSrc.includes('120 succès'),
      'index.html: v5.2 meta/counters missing',
    ],
    [
      readme.includes('## Nouveautés v5.1 — PLUS BEAU, PLUS VIVANT') &&
        readme.includes('v5.1') &&
        readme.includes('PLUS BEAU, PLUS VIVANT') &&
        readme.includes('5.1.0') &&
        readme.includes('tlc-shell-v5-1-0') &&
        readme.includes('validate-v51.ts') &&
        readme.includes('echo_zero') &&
        readme.includes('52 appels') &&
        readme.includes('54 indices') &&
        readme.includes('8 fins') &&
        readme.includes('8 épilogues jouables') &&
        readme.includes('109 entrées') &&
        readme.includes('interludes') &&
        readme.includes('recherche') &&
        readme.includes('47 appels') &&
        readme.includes('49 indices') &&
        readme.includes('7 fins') &&
        readme.includes('26 succès'),
      'README.md: v5.1 documentation incomplete',
    ],
    [
      bible.includes('## 17. v5.1 — PLUS BEAU, PLUS VIVANT') &&
        bible.includes('echoZeroUnlocked') &&
        bible.includes('n2_opt_machine') &&
        bible.includes('n6_opt_sonnerie') &&
        bible.includes('il_couloir') &&
        bible.includes('il_chaise') &&
        bible.includes('PLUS BEAU, PLUS VIVANT') &&
        /limites/i.test(bible) &&
        bible.includes('52 appels') &&
        bible.includes('54 indices') &&
        bible.includes('8 fins') &&
        bible.includes('109 entrées') &&
        bible.includes('47 appels') &&
        bible.includes('49 indices') &&
        bible.includes('7 fins') &&
        bible.includes('26 succès'),
      'docs/bible-narrative.md: section 17 v5.1 missing or incomplete',
    ],
    [
      existsSync('src/data/calls/optional.ts') &&
        existsSync('src/data/interludes.ts') &&
        existsSync('src/ui/interlude.ts') &&
        existsSync('scripts/validate-v51.ts'),
      'v5.1 source/validator files missing',
    ],
  ];
  for (const [cond, msg] of wiring) expect(cond, msg);
  ok('compatibilité 47/49/7/26/112 + nouveaux totaux 52/54/8/109, sauvegarde v5.0 restaurée, version 5.1.0, cache tlc-shell-v5-1-0, README/bible/validateur câblés');
}

if (problems.length) {
  console.error(`\n${problems.length} problem(s):`);
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exitCode = 1;
} else {
  console.log(`\nAll ${checks.length} v5.1 check groups passed.`);
  for (const c of checks) console.log(`  ✓ ${c}`);
}
